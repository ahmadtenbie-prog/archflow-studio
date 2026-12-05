import crypto from 'node:crypto';
import net from 'node:net';
import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import {
  enhanceArchitecturalPrompt,
  resolveAllowedPromptModel,
} from '@/lib/ai/providers';
import {
  commit_credits,
  refund_credits,
  reserve_credits,
} from '@/lib/ai/billingGuard';

export const maxDuration = 60;

const MAX_DATA_URL_LENGTH = 7_000_000; // ~5MB base64 image limit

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
    if (h === '::1' || h.startsWith('fe80:') || h.startsWith('fc') || h.startsWith('fd')) {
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

function validateImageInput(
  raw: string | null | undefined,
  fieldName: string
): string | undefined {
  const val = raw?.trim();
  if (!val) return undefined;

  if (val.startsWith('data:image/')) {
    if (!/^data:image\/(png|jpeg|jpg|webp);base64,/i.test(val)) {
      throw new Error(`صيغة الصورة في ${fieldName} غير مدعومة (PNG/JPG/WebP فقط)`);
    }
    if (val.length > MAX_DATA_URL_LENGTH) {
      throw new Error(`حجم الصورة في ${fieldName} كبير جداً (الحد الأقصى 5MB)`);
    }
    return val;
  }

  let parsed: URL;
  try {
    parsed = new URL(val);
  } catch {
    throw new Error(`رابط الصورة في ${fieldName} غير صالح`);
  }

  if (parsed.protocol !== 'https:') {
    throw new Error(`يُسمح فقط بروابط HTTPS الآمنة في ${fieldName}`);
  }

  if (isPrivateOrLocalHost(parsed.hostname)) {
    throw new Error(`عنوان محظور في ${fieldName}`);
  }

  return parsed.toString();
}

interface PromptRequestBody {
  textPrompt?: string;
  prompt?: string;
  baseImageUrl?: string | null;
  referenceImageUrl?: string | null;
  model?: string;
  idempotencyKey?: string;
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
        { ok: false, error: 'يجب تسجيل الدخول أولاً لاستخدام تحسين البرومبت' },
        { status: 401 }
      );
    }

    const body = (await request.json().catch(() => ({}))) as PromptRequestBody;
    const textPrompt = (body.textPrompt ?? body.prompt ?? '').trim();

    let baseImageUrl: string | undefined;
    let referenceImageUrl: string | undefined;
    try {
      baseImageUrl = validateImageInput(body.baseImageUrl, 'صورة المشروع');
      referenceImageUrl = validateImageInput(
        body.referenceImageUrl,
        'صورة المرجع'
      );
    } catch (err) {
      return NextResponse.json(
        {
          ok: false,
          error: err instanceof Error ? err.message : 'مدخل صورة غير صالح',
        },
        { status: 400 }
      );
    }

    if (!textPrompt && !baseImageUrl && !referenceImageUrl) {
      return NextResponse.json(
        {
          ok: false,
          error: 'يرجى إدخال نص أو إرفاق صورة مشروع أو صورة مرجع واحدة على الأقل',
        },
        { status: 400 }
      );
    }

    const modelInfo = resolveAllowedPromptModel(body.model);
    const idempotencyKey =
      body.idempotencyKey?.trim() || `prompt:${user.id}:${crypto.randomUUID()}`;

    try {
      jobId = await reserve_credits({
        userId: user.id,
        credits: modelInfo.credits,
        provider: 'openrouter',
        model: modelInfo.openRouterModel,
        idempotencyKey,
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'تعذر حجز الرصيد';
      if (msg === 'INSUFFICIENT_CREDITS') {
        return NextResponse.json(
          {
            ok: false,
            error: `رصيدك غير كافٍ (تحتاج ${modelInfo.credits} نقطة)`,
          },
          { status: 402 }
        );
      }
      return NextResponse.json({ ok: false, error: msg }, { status: 500 });
    }

    const result = await enhanceArchitecturalPrompt({
      textPrompt,
      baseImageUrl,
      referenceImageUrl,
      model: modelInfo.key,
    });

    await commit_credits({ jobId });

    return NextResponse.json({
      ok: true,
      mode: 'live',
      provider: 'openrouter',
      model: result.openRouterModel,
      creditsUsed: result.credits,
      enhancedText: result.enhancedText,
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Unexpected server error';
    if (jobId) {
      await refund_credits({ jobId, error: msg }).catch(() => {});
    }
    return NextResponse.json(
      { ok: false, provider: 'openrouter', error: msg },
      { status: 500 }
    );
  }
}
