import crypto from 'node:crypto';
import net from 'node:net';
import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { normalizeRunningHubApiKey } from '@/lib/server/providers';
import {
  commit_credits,
  refund_credits,
  reserve_credits,
} from '@/lib/ai/billingGuard';

export const maxDuration = 60;

const MAX_DATA_URL_LENGTH = 7_000_000;
const DEFAULT_DAILY_LIMIT = Number(process.env.VISION_PROMPT_DAILY_LIMIT ?? 15) || 15;
const DEFAULT_CREDIT_COST = Math.max(0, Number(process.env.VISION_PROMPT_CREDIT_COST ?? 0) || 0);
const RUNNINGHUB_LLM_ENDPOINT = 'https://llm.runninghub.ai/v1/chat/completions';
const DEFAULT_VISION_MODEL =
  process.env.RUNNINGHUB_VISION_MODEL?.trim() || 'openai/gpt-6-luna-saver';
const FALLBACK_VISION_MODEL = 'google/gemini-3.7-flash';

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
    const { data: profile, error: profErr } = await admin
      .from('profiles')
      .select('daily_prompt_uses, last_prompt_reset')
      .eq('id', userId)
      .maybeSingle();

    if (!profErr && profile && typeof profile.daily_prompt_uses === 'number') {
      const lastReset = String(profile.last_prompt_reset ?? '');
      const current = lastReset && lastReset < today ? 0 : profile.daily_prompt_uses;
      if (dailyLimit > 0 && current >= dailyLimit) {
        return { allowed: false, used: current, remaining: 0 };
      }
      const next = current + 1;
      await admin
        .from('profiles')
        .update({
          daily_prompt_uses: next,
          last_prompt_reset: today,
        })
        .eq('id', userId);
      return {
        allowed: true,
        used: next,
        remaining: dailyLimit > 0 ? Math.max(0, dailyLimit - next) : 999,
      };
    }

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

type VisionMessageContentPart =
  | { type: 'text'; text: string }
  | { type: 'image_url'; image_url: { url: string } };

type VisionChatMessage =
  | { role: 'system'; content: string }
  | { role: 'user'; content: VisionMessageContentPart[] };

function extractMessageText(content: unknown): string {
  if (typeof content === 'string') {
    return content.trim();
  }
  if (Array.isArray(content)) {
    const parts: string[] = [];
    for (const part of content) {
      if (typeof part === 'string') {
        if (part.trim()) parts.push(part.trim());
      } else if (part && typeof part === 'object') {
        const record = part as Record<string, unknown>;
        if (typeof record.text === 'string' && record.text.trim()) {
          parts.push(record.text.trim());
        } else if (typeof record.content === 'string' && record.content.trim()) {
          parts.push(record.content.trim());
        }
      }
    }
    return parts.join('\n').trim();
  }
  return '';
}

function extractChatCompletionText(payload: unknown): string {
  if (!payload || typeof payload !== 'object') return '';
  const root = payload as Record<string, unknown>;
  const nestedData =
    root.data && typeof root.data === 'object'
      ? (root.data as Record<string, unknown>)
      : null;

  const choiceLists = [root.choices, nestedData?.choices];
  for (const list of choiceLists) {
    if (!Array.isArray(list) || list.length === 0) continue;
    const first = list[0] as Record<string, unknown> | undefined;
    if (!first || typeof first !== 'object') continue;
    const message =
      first.message && typeof first.message === 'object'
        ? (first.message as Record<string, unknown>)
        : null;

    const fromMessage = extractMessageText(message?.content);
    if (fromMessage) return fromMessage;

    const fromChoiceText = extractMessageText(first.text);
    if (fromChoiceText) return fromChoiceText;
  }

  return '';
}

function extractRunningHubError(payload: unknown, rawText: string): string {
  if (payload && typeof payload === 'object') {
    const root = payload as Record<string, unknown>;
    const errObj =
      root.error && typeof root.error === 'object'
        ? (root.error as Record<string, unknown>)
        : null;
    const nestedData =
      root.data && typeof root.data === 'object'
        ? (root.data as Record<string, unknown>)
        : null;

    const candidates = [
      errObj?.message,
      typeof root.error === 'string' ? root.error : null,
      root.msg,
      root.message,
      nestedData?.msg,
      nestedData?.message,
    ];
    for (const c of candidates) {
      if (typeof c === 'string' && c.trim()) {
        return c.trim();
      }
    }
  }
  return rawText.trim().slice(0, 400);
}

async function callRunningHubVision(params: {
  apiKey: string;
  model: string;
  messages: VisionChatMessage[];
}): Promise<
  | { ok: true; status: number; text: string; model: string; endpoint: string }
  | { ok: false; status: number; error: string; model: string; endpoint: string }
> {
  const endpoint = RUNNINGHUB_LLM_ENDPOINT;

  let res: Response;
  try {
    res = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${params.apiKey}`,
      },
      body: JSON.stringify({
        model: params.model,
        messages: params.messages,
        max_tokens: 2048,
        temperature: 0.5,
      }),
      signal: AbortSignal.timeout(35000),
    });
  } catch (err) {
    const detail =
      err instanceof Error ? err.message : 'Network error calling RunningHub LLM';
    return {
      ok: false,
      status: 504,
      error: `RunningHub LLM (${params.model}) HTTP 504: ${detail}`,
      model: params.model,
      endpoint,
    };
  }

  const rawText = await res.text().catch(() => '');
  let parsed: unknown = null;
  try {
    parsed = rawText ? JSON.parse(rawText) : null;
  } catch {
    parsed = null;
  }

  if (!res.ok) {
    const detail = extractRunningHubError(parsed, rawText) || res.statusText;
    return {
      ok: false,
      status: res.status,
      error: `RunningHub LLM (${params.model}) HTTP ${res.status}: ${detail}`,
      model: params.model,
      endpoint,
    };
  }

  const content = extractChatCompletionText(parsed);
  if (content) {
    return {
      ok: true,
      status: res.status,
      text: content,
      model: params.model,
      endpoint,
    };
  }

  const detail =
    extractRunningHubError(parsed, rawText) ||
    `Empty content in response (${rawText.slice(0, 300) || 'no body'})`;
  return {
    ok: false,
    status: res.status,
    error: `RunningHub LLM (${params.model}) HTTP ${res.status}: ${detail}`,
    model: params.model,
    endpoint,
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

    const messages: VisionChatMessage[] = [
      { role: 'system', content: VISION_ARCHITECT_SYSTEM_PROMPT },
      {
        role: 'user',
        content: userContentParts,
      },
    ];

    const modelsToTry =
      visionModel === FALLBACK_VISION_MODEL
        ? [visionModel]
        : [visionModel, FALLBACK_VISION_MODEL];

    let successResult: { text: string; model: string } | null = null;
    const failures: Array<{ model: string; status: number; error: string }> = [];

    for (const candidateModel of modelsToTry) {
      const attempt = await callRunningHubVision({
        apiKey,
        model: candidateModel,
        messages,
      });

      if (attempt.ok) {
        successResult = { text: attempt.text, model: attempt.model };
        break;
      }

      failures.push({
        model: attempt.model,
        status: attempt.status,
        error: attempt.error,
      });
    }

    if (!successResult) {
      const lastFailure = failures[failures.length - 1];
      const combinedError = failures.map((f) => f.error).join(' | ');
      if (jobId) {
        await refund_credits({ jobId, error: combinedError }).catch(() => {});
      }
      const upstreamStatus = lastFailure?.status ?? 502;
      const responseStatus =
        upstreamStatus >= 400 && upstreamStatus < 600 ? upstreamStatus : 502;
      return NextResponse.json(
        {
          ok: false,
          status: upstreamStatus,
          error: combinedError || 'RunningHub LLM request failed',
          refunded: Boolean(jobId),
        },
        { status: responseStatus }
      );
    }

    const cleanPrompt = successResult.text
      .replace(/^["'`]+|["'`]+$/g, '')
      .replace(/^Prompt:\s*/i, '')
      .trim();

    if (jobId) {
      await commit_credits({ jobId, outputUrl: '' });
    }

    return NextResponse.json({
      ok: true,
      prompt: cleanPrompt,
      model: successResult.model,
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
