import crypto from 'node:crypto';
import net from 'node:net';
import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import {
  normalizeRunningHubApiKey,
  sanitizeRunningHubBaseUrl,
} from '@/lib/server/providers';
import {
  commit_credits,
  refund_credits,
  reserve_credits,
} from '@/lib/ai/billingGuard';

export const maxDuration = 45;

const MAX_DATA_URL_LENGTH = 7_000_000;
const DEFAULT_DAILY_LIMIT = Number(process.env.VISION_PROMPT_DAILY_LIMIT ?? 15) || 15;
const DEFAULT_CREDIT_COST = Math.max(0, Number(process.env.VISION_PROMPT_CREDIT_COST ?? 0) || 0);
const DEFAULT_VISION_MODEL =
  process.env.RUNNINGHUB_VISION_MODEL?.trim() || 'openai/gpt-6-luna-saver';

// In-memory fallback counter when Supabase usage table is not yet migrated
const memoryDailyUsage = new Map<string, number>();

const VISION_ARCHITECT_SYSTEM_PROMPT = `You are a world-class architectural visualization director and prompt engineer.
You will receive one or more numbered architectural reference images (labeled Image 1, Image 2, Image 3, etc.) along with a student's instruction (in Arabic or English).
Analyze each attached image carefully: study building massing, proportions, facade rhythm, openings, roof geometry, camera angle/perspective, materials, and lighting.
Combine your visual analysis with the student's instruction to write ONE cohesive, photorealistic architectural rendering prompt strictly in English.
Rules:
- Output ONLY the final English prompt text. No introductions, no explanations, no bullet points, no markdown, and no quotation marks.
- When multiple images are provided, explicitly reference them by their exact labels (Image 1, Image 2, etc.) according to the student's intent (for example: preserve the exact architectural massing, openings, and camera perspective of Image 1 while applying the facade materials, color palette, and lighting mood of Image 2).
- When a single image is provided, explicitly emphasize preserving the exact architectural massing, structural geometry, openings, and camera perspective from Image 1.
- Translate requested materials, landscaping, weather, and lighting into rich, physically accurate architectural visualization terminology (PBR materials, realistic reflections, natural daylight or warm 2700K architectural lighting).
- Keep the prompt concise, vivid, and ready for direct image-to-image generation (70 to 150 words).`;

function isPrivateOrLocalHost(hostname: string): boolean {
  const h = hostname.toLowerCase();
  if (
    h === 'localhost' ||
    h.endsWith('.localhost') ||
    h.endsWith('.local') ||
    h.endsWith('.internal')
  ) {
    return true;
  }
  if (net.isIP(h)) {
    if (
      h === '::1' ||
      h.startsWith('fe80:') ||
      h.startsWith('fc') ||
      h.startsWith('fd')
    ) {
      return true;
    }
    const parts = h.split('.').map(Number);
    if (parts.length === 4) {
      const [a, b] = parts;
      if (
        a === 0 ||
        a === 10 ||
        a === 127 ||
        (a === 169 && b === 254) ||
        (a === 172 && b >= 16 && b <= 31) ||
        (a === 192 && b === 168) ||
        (a === 100 && b >= 64 && b <= 127)
      ) {
        return true;
      }
    }
  }
  return false;
}

function validateImageUrl(raw: string | null | undefined): string {
  const val = raw?.trim();
  if (!val) {
    throw new Error('يرجى إرفاق صورة أو توصيلها بالعقدة أولاً');
  }
  if (val.startsWith('data:image/')) {
    if (!/^data:image\/(png|jpeg|jpg|webp);base64,/i.test(val)) {
      throw new Error('صيغة الصورة غير مدعومة (PNG/JPG/WebP فقط)');
    }
    if (val.length > MAX_DATA_URL_LENGTH) {
      throw new Error('حجم الصورة كبير جداً (الحد الأقصى 5MB)');
    }
    return val;
  }
  let parsed: URL;
  try {
    parsed = new URL(val);
  } catch {
    throw new Error('رابط الصورة غير صالح');
  }
  if (parsed.protocol !== 'https:') {
    throw new Error('يُسمح فقط بروابط HTTPS الآمنة للصور');
  }
  if (isPrivateOrLocalHost(parsed.hostname)) {
    throw new Error('عنوان محظور في رابط الصورة');
  }
  return parsed.toString();
}

async function getVisionSettings(): Promise<{
  dailyFreeLimit: number;
  creditCost: number;
  model: string;
}> {
  try {
    const admin = createAdminClient();
    const { data, error } = await admin
      .from('vision_prompt_settings')
      .select('*')
      .eq('id', 1)
      .maybeSingle();

    if (!error && data) {
      const row = data as Record<string, unknown>;
      return {
        dailyFreeLimit: Math.max(0, Number(row.daily_free_limit ?? DEFAULT_DAILY_LIMIT)),
        creditCost: Math.max(0, Number(row.credit_cost ?? DEFAULT_CREDIT_COST)),
        model:
          typeof row.model === 'string' && row.model.trim()
            ? row.model.trim()
            : DEFAULT_VISION_MODEL,
      };
    }
  } catch {
    // fallback to defaults
  }
  return {
    dailyFreeLimit: DEFAULT_DAILY_LIMIT,
    creditCost: DEFAULT_CREDIT_COST,
    model: DEFAULT_VISION_MODEL,
  };
}

async function checkAndIncrementDailyUsage(
  userId: string,
  dailyLimit: number
): Promise<{ allowed: boolean; used: number; remaining: number }> {
  const today = new Date().toISOString().slice(0, 10);

  try {
    const admin = createAdminClient();
    const { data, error } = await admin
      .from('vision_prompt_usage')
      .select('request_count')
      .eq('user_id', userId)
      .eq('usage_date', today)
      .maybeSingle();

    if (!error) {
      const current = Number(data?.request_count ?? 0);
      if (dailyLimit > 0 && current >= dailyLimit) {
        return { allowed: false, used: current, remaining: 0 };
      }
      const next = current + 1;
      await admin.from('vision_prompt_usage').upsert(
        {
          user_id: userId,
          usage_date: today,
          request_count: next,
          updated_at: new Date().toISOString(),
        },
        { onConflict: 'user_id,usage_date' }
      );
      return {
        allowed: true,
        used: next,
        remaining: dailyLimit > 0 ? Math.max(0, dailyLimit - next) : 999,
      };
    }
  } catch {
    // fallback to in-memory counter
  }

  const key = `${userId}:${today}`;
  const current = memoryDailyUsage.get(key) ?? 0;
  if (dailyLimit > 0 && current >= dailyLimit) {
    return { allowed: false, used: current, remaining: 0 };
  }
  const next = current + 1;
  memoryDailyUsage.set(key, next);
  return {
    allowed: true,
    used: next,
    remaining: dailyLimit > 0 ? Math.max(0, dailyLimit - next) : 999,
  };
}

export async function POST(request: Request) {
  let jobId: string | null = null;

  try {
    const supabase = await createClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json(
        { ok: false, error: 'يجب تسجيل الدخول أولاً لاستخدام توليد البرومبت من الصورة' },
        { status: 401 }
      );
    }

    const body = (await request.json().catch(() => ({}))) as {
      imageUrl?: string;
      imageUrls?: string[];
      userInstruction?: string;
    };

    const validatedImages: string[] = [];
    try {
      if (Array.isArray(body.imageUrls)) {
        for (const rawImg of body.imageUrls.slice(0, 10)) {
          const valid = validateImageUrl(rawImg);
          if (!validatedImages.includes(valid)) {
            validatedImages.push(valid);
          }
        }
      }
      if (body.imageUrl?.trim()) {
        const valid = validateImageUrl(body.imageUrl);
        if (!validatedImages.includes(valid)) {
          validatedImages.unshift(valid);
        }
      }
      if (validatedImages.length === 0) {
        throw new Error('يرجى إرفاق صورة أو توصيلها بالعقدة أولاً');
      }
    } catch (err) {
      return NextResponse.json(
        {
          ok: false,
          error: err instanceof Error ? err.message : 'رابط الصورة غير صالح',
        },
        { status: 400 }
      );
    }

    const apiKey = normalizeRunningHubApiKey();
    if (!apiKey) {
      return NextResponse.json(
        {
          ok: false,
          error: 'مفتاح RUNNINGHUB_API_KEY غير مضبوط على الخادم',
        },
        { status: 503 }
      );
    }

    const baseUrl = sanitizeRunningHubBaseUrl();
    const { dailyFreeLimit, creditCost, model: visionModel } = await getVisionSettings();
    const usage = await checkAndIncrementDailyUsage(user.id, dailyFreeLimit);

    if (!usage.allowed) {
      return NextResponse.json(
        {
          ok: false,
          error: `وصلت للحد اليومي المسموح (${dailyFreeLimit} طلبات يومياً) لتوليد البرومبت من الصورة`,
        },
        { status: 429 }
      );
    }

    if (creditCost > 0) {
      try {
        jobId = await reserve_credits({
          userId: user.id,
          credits: creditCost,
          provider: 'runninghub',
          model: visionModel,
          idempotencyKey: `vision-prompt:${user.id}:${crypto.randomUUID()}`,
        });
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'تعذر حجز الرصيد';
        if (msg === 'INSUFFICIENT_CREDITS') {
          return NextResponse.json(
            {
              ok: false,
              error: `رصيدك غير كافٍ (توليد البرومبت يتطلب ${creditCost} نقاط)`,
            },
            { status: 402 }
          );
        }
        return NextResponse.json({ ok: false, error: msg }, { status: 500 });
      }
    }

    const instruction = body.userInstruction?.trim() ?? '';
    const imageListSummary = validatedImages
      .map((_, idx) => `Image ${idx + 1}`)
      .join(', ');
    const userText = instruction
      ? `Attached images: ${imageListSummary}.\nStudent request: ${instruction}\n\nAnalyze all attached architectural images and write the final English architectural prompt now.`
      : `Attached images: ${imageListSummary}.\nAnalyze all attached architectural images and write a photorealistic architectural rendering prompt in English referencing them clearly (${imageListSummary}).`;

    const userContentParts: Array<
      | { type: 'text'; text: string }
      | { type: 'image_url'; image_url: { url: string } }
    > = [{ type: 'text', text: userText }];

    validatedImages.forEach((url, idx) => {
      userContentParts.push({ type: 'text', text: `Image ${idx + 1}:` });
      userContentParts.push({ type: 'image_url', image_url: { url } });
    });

    const rhRes = await fetch(`${baseUrl}/openapi/v1/chat/completions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model: visionModel,
        messages: [
          { role: 'system', content: VISION_ARCHITECT_SYSTEM_PROMPT },
          {
            role: 'user',
            content: userContentParts,
          },
        ],
        max_tokens: 380,
        temperature: 0.5,
      }),
      signal: AbortSignal.timeout(30000),
    });

    if (!rhRes.ok) {
      const errText = await rhRes.text().catch(() => '');
      throw new Error(
        `Vision LLM error (${rhRes.status}): ${errText.slice(0, 180) || rhRes.statusText}`
      );
    }

    const rhJson = (await rhRes.json()) as {
      choices?: Array<{ message?: { content?: string } }>;
    };

    const rawContent = rhJson.choices?.[0]?.message?.content?.trim();
    if (!rawContent) {
      throw new Error('لم يُرجع النموذج نص برومبت صالح');
    }

    const cleanPrompt = rawContent
      .replace(/^["'`]+|["'`]+$/g, '')
      .replace(/^Prompt:\s*/i, '')
      .trim();

    if (jobId) {
      await commit_credits({ jobId, outputUrl: '' });
    }

    return NextResponse.json({
      ok: true,
      prompt: cleanPrompt,
      creditsUsed: creditCost,
      remainingToday: usage.remaining,
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'تعذر توليد البرومبت من الصورة';
    if (jobId) {
      await refund_credits({ jobId, error: msg }).catch(() => {});
    }
    return NextResponse.json(
      { ok: false, error: msg, refunded: Boolean(jobId) },
      { status: 500 }
    );
  }
}
