import crypto from 'node:crypto';
import net from 'node:net';
import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { generateWithRunningHub } from '@/lib/ai/providers';
import {
  IMAGE_GENERATE_CREDITS,
  commit_credits,
  refund_credits,
  reserve_credits,
} from '@/lib/ai/billingGuard';

export const maxDuration = 120;

const MAX_DATA_URL_LENGTH = 7_000_000;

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

function validateRefImage(raw: string | null | undefined): string | undefined {
  const val = raw?.trim();
  if (!val) return undefined;

  if (val.startsWith('data:image/')) {
    if (!/^data:image\/(png|jpeg|jpg|webp);base64,/i.test(val)) {
      throw new Error('صيغة الصورة المرجعية غير مدعومة (PNG/JPG/WebP فقط)');
    }
    if (val.length > MAX_DATA_URL_LENGTH) {
      throw new Error('حجم الصورة المرجعية كبير جداً (الحد الأقصى 5MB)');
    }
    return val;
  }

  let parsed: URL;
  try {
    parsed = new URL(val);
  } catch {
    throw new Error('رابط الصورة المرجعية غير صالح');
  }
  if (parsed.protocol !== 'https:') {
    throw new Error('يُسمح فقط بروابط HTTPS الآمنة للصورة المرجعية');
  }
  if (isPrivateOrLocalHost(parsed.hostname)) {
    throw new Error('عنوان محظور في الصورة المرجعية');
  }
  return parsed.toString();
}

interface GenerateRequestBody {
  prompt?: string;
  aspectRatio?: string;
  model?: string;
  refImageUrl?: string | null;
  referenceImageUrl?: string | null;
  workflowId?: string;
  idempotencyKey?: string;
  resolution?: string;
  structureStrength?: number;
  styleAdherence?: number;
  seed?: number | null;
}

function clampPercent(value: unknown): number | undefined {
  if (typeof value !== 'number' || !Number.isFinite(value)) return undefined;
  return Math.max(0, Math.min(100, Math.round(value)));
}

function sanitizeSeed(value: unknown): number | undefined {
  if (typeof value !== 'number' || !Number.isFinite(value)) return undefined;
  return Math.max(0, Math.min(2_147_483_647, Math.floor(value)));
}

export async function GET() {
  return NextResponse.json({ ok: true, credits: IMAGE_GENERATE_CREDITS });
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
        { ok: false, error: 'يجب تسجيل الدخول أولاً لتوليد الصور' },
        { status: 401 }
      );
    }

    const body = (await request.json().catch(() => ({}))) as GenerateRequestBody;
    const prompt = body.prompt?.trim() ?? '';
    const aspectRatio = body.aspectRatio?.trim() || '16:9';
    const model = body.model?.trim() || 'Flux Pro';

    let refImageUrl: string | undefined;
    try {
      refImageUrl = validateRefImage(body.refImageUrl ?? body.referenceImageUrl);
    } catch (err) {
      return NextResponse.json(
        {
          ok: false,
          error: err instanceof Error ? err.message : 'رابط الصورة المرجعية غير صالح',
        },
        { status: 400 }
      );
    }

    if (!prompt && !refImageUrl) {
      return NextResponse.json(
        {
          ok: false,
          error: 'يرجى إدخال برومبت نصي أو توصيل صورة مرجعية أولاً',
        },
        { status: 400 }
      );
    }

    const rhKey =
      request.headers.get('x-runninghub-key')?.trim() ||
      process.env.RUNNINGHUB_API_KEY?.trim();
    const rhBaseUrl =
      request.headers.get('x-runninghub-base-url')?.trim() ||
      process.env.RUNNINGHUB_BASE_URL?.trim();
    const workflowId =
      body.workflowId?.trim() ||
      process.env.RUNNINGHUB_GENERATE_WORKFLOW_ID?.trim();

    if (!rhKey || !workflowId) {
      return NextResponse.json(
        {
          ok: false,
          provider: 'runninghub',
          error: 'يرجى إدخال Workflow ID وتفعيل مفتاح RunningHub على السيرفر',
        },
        { status: 503 }
      );
    }

    const idempotencyKey =
      body.idempotencyKey?.trim() ||
      `generate:${user.id}:${crypto.randomUUID()}`;

    try {
      jobId = await reserve_credits({
        userId: user.id,
        credits: IMAGE_GENERATE_CREDITS,
        provider: 'runninghub',
        model,
        idempotencyKey,
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'تعذر حجز الرصيد';
      if (msg === 'INSUFFICIENT_CREDITS') {
        return NextResponse.json(
          {
            ok: false,
            error: `رصيدك غير كافٍ (التوليد يتطلب ${IMAGE_GENERATE_CREDITS} نقاط)`,
          },
          { status: 402 }
        );
      }
      return NextResponse.json({ ok: false, error: msg }, { status: 500 });
    }

    const rhResult = await generateWithRunningHub({
      prompt,
      aspectRatio,
      model,
      refImageUrl,
      workflowId,
      advanced: {
        resolution: ['1K', '2K', '4K'].includes(body.resolution ?? '')
          ? body.resolution
          : undefined,
        structureStrength: clampPercent(body.structureStrength),
        styleAdherence: clampPercent(body.styleAdherence),
        seed: sanitizeSeed(body.seed),
      },
      apiKey: rhKey,
      baseUrl: rhBaseUrl,
    });

    await commit_credits({ jobId, outputUrl: rhResult.imageUrl });

    const admin = createAdminClient();
    const { data: wallet } = await admin
      .from('wallets')
      .select('available_credits')
      .eq('user_id', user.id)
      .single();

    return NextResponse.json({
      ok: true,
      mode: 'live',
      provider: 'runninghub',
      imageUrl: rhResult.imageUrl,
      remainingCredits: wallet?.available_credits ?? 0,
      creditsUsed: IMAGE_GENERATE_CREDITS,
      jobId,
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'فشل توليد الصورة';
    if (jobId) {
      await refund_credits({ jobId, error: msg }).catch(() => {});
    }
    return NextResponse.json(
      {
        ok: false,
        provider: 'runninghub',
        error: msg,
        refunded: Boolean(jobId),
      },
      { status: 500 }
    );
  }
}
