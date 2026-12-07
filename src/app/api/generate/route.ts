import crypto from 'node:crypto';
import net from 'node:net';
import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import {
  generateWithRunningHub,
  runFlux3V2,
  runNanoBananaProV2,
  runNanoBananaV2,
  runRunningHubAiAppV2,
  runRunningHubStandardV2,
} from '@/lib/ai/providers';
import {
  FALLBACK_SERVER_ENGINES,
  type ServerAiEngine,
} from '@/lib/ai/engines';
import {
  IMAGE_GENERATE_CREDITS,
  commit_credits,
  refund_credits,
  reserve_credits,
} from '@/lib/ai/billingGuard';
import { loadEconomyConfig } from '@/lib/server/creditEconomy';
import {
  calculateGenerationCredits,
  getResolutionMultiplier,
  resolveEngineSlug,
} from '@/lib/credits/economy';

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
  engineId?: string;
  refImageUrl?: string | null;
  referenceImageUrl?: string | null;
  imageUrls?: string[];
  styleImageUrl?: string | null;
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
  const { multipliers, engines } = await loadEconomyConfig();
  const flux3 = engines.find((e) => e.slug === 'flux-3');
  return NextResponse.json({
    ok: true,
    credits: flux3?.credit_cost ?? 4,
    multipliers,
    engines,
  });
}

export async function POST(request: Request) {
  let jobId: string | null = null;
  let deductedUserId: string | null = null;
  let deductedCredits = 0;
  let deductedEngineSlug = 'flux-3';
  let deductedModelName = 'Flux 3';
  let usedUnifiedRpc = false;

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
    const aspectRatio = body.aspectRatio?.trim() || 'auto';
    const model = body.model?.trim() || 'Flux 3';
    const engineId = body.engineId?.trim();

    let refImageUrl: string | undefined;
    let styleImageUrl: string | undefined;
    const validatedImageUrls: string[] = [];
    try {
      refImageUrl = validateRefImage(body.refImageUrl ?? body.referenceImageUrl);
      styleImageUrl = validateRefImage(body.styleImageUrl);
      if (Array.isArray(body.imageUrls)) {
        for (const rawImg of body.imageUrls.slice(0, 10)) {
          const valid = validateRefImage(rawImg);
          if (valid && !validatedImageUrls.includes(valid)) {
            validatedImageUrls.push(valid);
          }
        }
      }
      if (refImageUrl && !validatedImageUrls.includes(refImageUrl)) {
        validatedImageUrls.unshift(refImageUrl);
      }
    } catch (err) {
      return NextResponse.json(
        {
          ok: false,
          error: err instanceof Error ? err.message : 'رابط الصورة المرجعية غير صالح',
        },
        { status: 400 }
      );
    }

    if (!prompt && validatedImageUrls.length === 0) {
      return NextResponse.json(
        {
          ok: false,
          error: 'يرجى إدخال برومبت نصي أو توصيل صورة مرجعية أولاً',
        },
        { status: 400 }
      );
    }

    const rhKey =
      process.env.RUNNINGHUB_API_KEY?.trim() ||
      request.headers.get('x-runninghub-key')?.trim();
    const rhBaseUrl =
      request.headers.get('x-runninghub-base-url')?.trim() ||
      process.env.RUNNINGHUB_BASE_URL?.trim();

    const admin = createAdminClient();
    let activeEngine: ServerAiEngine | null = null;

    if (engineId) {
      const { data: dbEngine } = await admin
        .from('ai_engines')
        .select('*')
        .eq('id', engineId)
        .eq('is_active', true)
        .maybeSingle();

      if (dbEngine) {
        activeEngine = dbEngine as ServerAiEngine;
      } else {
        activeEngine =
          FALLBACK_SERVER_ENGINES.find((e) => e.id === engineId) ?? null;
      }
    }

    const isNanoBanana = !activeEngine && model === 'Nano Banana';
    const isNanoBananaPro = !activeEngine && model === 'Nano Banana Pro';
    const isFlux3 = !activeEngine && (model === 'Flux 3' || model === 'Flux');
    const isFlux3Klein = !activeEngine && model === 'Flux 3 Klein';

    if (activeEngine?.endpoint_url?.trim()) {
      const effectivePrompt = prompt || activeEngine.default_prompt?.trim() || '';
      const engineMode =
        activeEngine.mode === 'text-to-image' ? 'text-to-image' : 'image-to-image';
      if (!effectivePrompt) {
        return NextResponse.json(
          { ok: false, error: `يرجى كتابة برومبت نصي لتشغيل محرك ${activeEngine.name}` },
          { status: 400 }
        );
      }
      if (engineMode === 'image-to-image' && validatedImageUrls.length === 0) {
        return NextResponse.json(
          {
            ok: false,
            error: `محرك ${activeEngine.name} يتطلب إرفاق أو توصيل صورة مرجعية واحدة على الأقل`,
          },
          { status: 400 }
        );
      }
    }

    if (isNanoBanana || isNanoBananaPro) {
      if (!prompt) {
        return NextResponse.json(
          { ok: false, error: `يرجى كتابة برومبت نصي لتشغيل محرك ${model}` },
          { status: 400 }
        );
      }
      if (validatedImageUrls.length === 0) {
        return NextResponse.json(
          {
            ok: false,
            error: `محرك ${model} يتطلب إرفاق أو توصيل صورة مرجعية واحدة على الأقل`,
          },
          { status: 400 }
        );
      }
    }

    if ((isFlux3 || isFlux3Klein) && !prompt) {
      return NextResponse.json(
        { ok: false, error: `يرجى كتابة برومبت نصي لتشغيل محرك ${model}` },
        { status: 400 }
      );
    }

    const workflowId =
      body.workflowId?.trim() ||
      process.env.RUNNINGHUB_GENERATE_WORKFLOW_ID?.trim();

    if (
      !rhKey ||
      (!activeEngine && !isNanoBanana && !isNanoBananaPro && !isFlux3 && !isFlux3Klein && !workflowId)
    ) {
      return NextResponse.json(
        {
          ok: false,
          error: 'يرجى تفعيل مفتاح الخادم السحابي وإعداد المسار المطلوب',
        },
        { status: 503 }
      );
    }

    const { engines: economyEngines, multipliers } = await loadEconomyConfig();
    const resolvedSlug = resolveEngineSlug(
      activeEngine ? activeEngine.name : model,
      engineId
    );
    const economyEngine = economyEngines.find((e) => e.slug === resolvedSlug);

    const baseCredits = activeEngine
      ? activeEngine.credit_cost
      : economyEngine
      ? economyEngine.credit_cost
      : isFlux3Klein
      ? 1
      : isNanoBananaPro || isNanoBanana
      ? 12
      : 4;

    const effectiveResolution = ['1K', '2K', '4K'].includes(
      (body.resolution ?? '').toUpperCase()
    )
      ? (body.resolution ?? '1K').toUpperCase()
      : '1K';
    const resMult = getResolutionMultiplier(effectiveResolution, multipliers);
    const creditCost = calculateGenerationCredits({
      baseCredits,
      batchCount: 1,
      resolution: effectiveResolution,
      multipliers,
    });
    const apiCostUsd = Number(
      ((economyEngine?.api_cost_usd ?? 0.037) * resMult).toFixed(4)
    );

    deductedUserId = user.id;
    deductedCredits = creditCost;
    deductedEngineSlug = resolvedSlug;
    deductedModelName = activeEngine ? activeEngine.name : model;

    let remainingCreditsAfterDeduct: number | null = null;
    const { data: newBalanceData, error: deductErr } = await admin.rpc(
      'deduct_credits_for_generation',
      {
        p_user_id: user.id,
        p_engine_slug: resolvedSlug,
        p_credits_cost: creditCost,
        p_api_cost_usd: apiCostUsd,
        p_desc: `توليد صورة (${deductedModelName} • ${effectiveResolution})`,
      }
    );

    if (!deductErr && typeof newBalanceData === 'number') {
      usedUnifiedRpc = true;
      remainingCreditsAfterDeduct = newBalanceData;
    } else if (deductErr?.message?.includes('INSUFFICIENT_CREDITS')) {
      return NextResponse.json(
        {
          ok: false,
          error: `رصيدك غير كافٍ (التوليد يتطلب ${creditCost} كريديت)`,
        },
        { status: 402 }
      );
    } else {
      // Fallback to legacy reserve_credits_atomic if credit_system.sql is not yet applied
      const idempotencyKey =
        body.idempotencyKey?.trim() ||
        `generate:${user.id}:${crypto.randomUUID()}`;
      try {
        jobId = await reserve_credits({
          userId: user.id,
          credits: creditCost || IMAGE_GENERATE_CREDITS,
          provider: 'runninghub',
          model: deductedModelName,
          idempotencyKey,
        });
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'تعذر حجز الرصيد';
        if (msg === 'INSUFFICIENT_CREDITS') {
          return NextResponse.json(
            {
              ok: false,
              error: `رصيدك غير كافٍ (التوليد يتطلب ${creditCost} كريديت)`,
            },
            { status: 402 }
          );
        }
        return NextResponse.json({ ok: false, error: msg }, { status: 500 });
      }
    }

    let rhResult: { taskId: string; imageUrl: string };

    if (activeEngine && activeEngine.endpoint_url?.trim()) {
      const effectivePrompt = prompt || activeEngine.default_prompt?.trim() || '';
      const engineMode =
        activeEngine.mode === 'text-to-image' ? 'text-to-image' : 'image-to-image';
      rhResult = await runRunningHubStandardV2({
        endpointUrl: activeEngine.endpoint_url.trim(),
        mode: engineMode,
        prompt: effectivePrompt,
        resolution: body.resolution,
        aspectRatio,
        imageUrls: validatedImageUrls,
        apiKey: rhKey,
        baseUrl: rhBaseUrl,
      });
    } else if (activeEngine) {
      const nodeInfoList: {
        nodeId: string;
        fieldName: string;
        fieldValue: string;
      }[] = [];

      const imageNodeId = activeEngine.image_node_id
        ? String(activeEngine.image_node_id).trim()
        : '';
      const promptNodeId = activeEngine.prompt_node_id
        ? String(activeEngine.prompt_node_id).trim()
        : '';
      const styleNodeId = activeEngine.style_node_id
        ? String(activeEngine.style_node_id).trim()
        : '';
      const effectivePrompt = prompt || activeEngine.default_prompt?.trim() || '';

      if (imageNodeId && refImageUrl) {
        nodeInfoList.push({
          nodeId: imageNodeId,
          fieldName: 'image',
          fieldValue: refImageUrl,
        });
      }
      if (promptNodeId && effectivePrompt) {
        nodeInfoList.push({
          nodeId: promptNodeId,
          fieldName: 'text',
          fieldValue: effectivePrompt,
        });
      }
      if (styleNodeId && (styleImageUrl || refImageUrl)) {
        nodeInfoList.push({
          nodeId: styleNodeId,
          fieldName: 'image',
          fieldValue: styleImageUrl || refImageUrl!,
        });
      }

      rhResult = await runRunningHubAiAppV2({
        appId: String(activeEngine.app_id || '').trim(),
        nodeInfoList,
        apiKey: rhKey,
        baseUrl: rhBaseUrl,
      });
    } else if (isNanoBanana) {
      rhResult = await runNanoBananaV2({
        prompt,
        aspectRatio,
        imageUrls: validatedImageUrls,
        apiKey: rhKey,
        baseUrl: rhBaseUrl,
      });
    } else if (isNanoBananaPro) {
      rhResult = await runNanoBananaProV2({
        prompt,
        resolution: body.resolution,
        aspectRatio,
        imageUrls: validatedImageUrls,
        apiKey: rhKey,
        baseUrl: rhBaseUrl,
      });
    } else if (isFlux3 || isFlux3Klein) {
      rhResult = await runFlux3V2({
        variant: isFlux3Klein ? 'flux3-klein' : 'flux3',
        prompt,
        resolution: body.resolution,
        aspectRatio,
        imageUrls: validatedImageUrls,
        apiKey: rhKey,
        baseUrl: rhBaseUrl,
      });
    } else {
      rhResult = await generateWithRunningHub({
        prompt,
        aspectRatio,
        model,
        refImageUrl: validatedImageUrls[0],
        imageNodeId: process.env.RUNNINGHUB_IMAGE_NODE_ID?.trim(),
        promptNodeId: process.env.RUNNINGHUB_PROMPT_NODE_ID?.trim(),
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
    }

    if (jobId) {
      await commit_credits({ jobId, outputUrl: rhResult.imageUrl });
    }

    let remainingCredits = remainingCreditsAfterDeduct ?? 0;
    if (remainingCreditsAfterDeduct == null) {
      const { data: wallet } = await admin
        .from('wallets')
        .select('available_credits')
        .eq('user_id', user.id)
        .maybeSingle();
      remainingCredits = wallet?.available_credits ?? 0;
    }

    return NextResponse.json({
      ok: true,
      mode: 'live',
      provider: 'runninghub',
      imageUrl: rhResult.imageUrl,
      remainingCredits,
      creditsUsed: creditCost,
      jobId,
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'فشل توليد الصورة';
    let refunded = false;
    if (usedUnifiedRpc && deductedUserId && deductedCredits > 0) {
      try {
        const admin = createAdminClient();
        await admin.rpc('refund_failed_generation', {
          p_user_id: deductedUserId,
          p_engine_slug: deductedEngineSlug,
          p_credits_cost: deductedCredits,
          p_desc: `استرداد تلقائي لفشل التوليد (${deductedModelName}): ${msg.slice(0, 120)}`,
        });
        refunded = true;
      } catch {
        // ignore refund error
      }
    } else if (jobId) {
      await refund_credits({ jobId, error: msg }).catch(() => {});
      refunded = true;
    }
    return NextResponse.json(
      {
        ok: false,
        provider: 'runninghub',
        error: msg,
        refunded,
      },
      { status: 500 }
    );
  }
}
