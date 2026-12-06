import type { AspectRatio } from '@/types/workflow';

export function getServerProviderStatus() {
  return {
    fal: Boolean(process.env.FAL_KEY?.trim()),
    runninghub: Boolean(process.env.RUNNINGHUB_API_KEY?.trim()),
    openrouter: Boolean(process.env.OPENROUTER_API_KEY?.trim()),
  };
}

export function mapAspectRatioToFalSize(aspectRatio: AspectRatio): string {
  switch (aspectRatio) {
    case '16:9':
      return 'landscape_16_9';
    case '4:3':
    case '3:2':
      return 'landscape_4_3';
    case '1:1':
      return 'square_hd';
    case '3:4':
      return 'portrait_4_3';
    case '9:16':
      return 'portrait_16_9';
    default:
      return 'landscape_16_9';
  }
}

export function mapModelToFalEndpoint(model: string, hasReferenceImage: boolean): string {
  if (hasReferenceImage) {
    return 'fal-ai/flux/dev/image-to-image';
  }
  switch (model) {
    case 'Flux Pro':
      return 'fal-ai/flux-pro/v1.1';
    case 'Nano Banana':
      return 'fal-ai/flux/schnell';
    case 'Flux Dev':
    default:
      return 'fal-ai/flux/dev';
  }
}

export function getMockPromptEnhancement(prompt: string): string {
  return `${prompt.trim()} — enhanced with volumetric golden-hour rim lighting, 24mm tilt-shift architectural lens, f/8, V-Ray physical sun & sky, 8K PBR material fidelity.`;
}

export function getMockGeneratedImage(prompt: string): string {
  const lower = prompt.toLowerCase();
  const isInterior =
    lower.includes('interior') ||
    lower.includes('living') ||
    lower.includes('travertine') ||
    lower.includes('oak');
  return isInterior ? '/renders/daylight-interior.jpg' : '/renders/villa-base.jpg';
}

export function getMockUpscaledImage(inputUrl: string): string {
  return inputUrl === '/renders/daylight-interior.jpg'
    ? '/renders/daylight-interior.jpg'
    : '/renders/villa-upscaled.jpg';
}

const ALLOWED_RUNNINGHUB_HOSTS = new Set([
  'www.runninghub.ai',
  'runninghub.ai',
  'api.runninghub.ai',
  'www.runninghub.cn',
  'runninghub.cn',
]);

export function sanitizeRunningHubBaseUrl(raw?: string): string {
  const candidate =
    raw?.trim() ||
    process.env.RUNNINGHUB_BASE_URL?.trim() ||
    'https://www.runninghub.ai';
  let parsed: URL;
  try {
    parsed = new URL(candidate);
  } catch {
    throw new Error('Invalid RunningHub Base URL');
  }
  if (parsed.protocol !== 'https:' || !ALLOWED_RUNNINGHUB_HOSTS.has(parsed.hostname)) {
    throw new Error(
      `Blocked RunningHub Base URL (${parsed.hostname}): only official runninghub.ai / runninghub.cn domains are allowed`
    );
  }
  return `${parsed.origin}${parsed.pathname}`.replace(/\/+$/, '');
}

export function extractRunningHubErrorMessage(
  payload: unknown,
  fallback: string
): string {
  if (!payload || typeof payload !== 'object') return fallback;
  const root = payload as Record<string, unknown>;
  const nested =
    root.data && typeof root.data === 'object' && !Array.isArray(root.data)
      ? (root.data as Record<string, unknown>)
      : null;

  const pickStr = (...vals: unknown[]): string | null => {
    for (const v of vals) {
      if (typeof v === 'string' && v.trim()) return v.trim();
    }
    return null;
  };

  const failedReasonRaw = root.failedReason ?? nested?.failedReason;
  let reasonMsg: string | null = null;
  let reasonNodeId: string | null = null;

  if (typeof failedReasonRaw === 'string' && failedReasonRaw.trim()) {
    reasonMsg = failedReasonRaw.trim();
  } else if (failedReasonRaw && typeof failedReasonRaw === 'object') {
    const fr = failedReasonRaw as Record<string, unknown>;
    reasonMsg = pickStr(fr.exception_message, fr.message, fr.errorMessage, fr.msg);
    const frNode = fr.nodeId ?? fr.node_id;
    if (frNode !== undefined && frNode !== null && String(frNode).trim()) {
      reasonNodeId = String(frNode).trim();
    }
  }

  const nodeIdVal =
    reasonNodeId ??
    (() => {
      const n = root.nodeId ?? root.node_id ?? nested?.nodeId ?? nested?.node_id;
      return n !== undefined && n !== null && String(n).trim()
        ? String(n).trim()
        : null;
    })();

  const primaryMsg = pickStr(
    root.errorMessage,
    nested?.errorMessage,
    reasonMsg,
    root.msg,
    nested?.msg,
    root.message,
    nested?.message
  );

  const parts: string[] = [];
  if (primaryMsg) parts.push(primaryMsg);
  if (reasonMsg && reasonMsg !== primaryMsg) parts.push(reasonMsg);

  const combined = parts.join(' — ') || fallback;
  return nodeIdVal ? `${combined} (nodeId: ${nodeIdVal})` : combined;
}

export function normalizeRunningHubApiKey(raw?: string): string {
  const candidate = raw ?? process.env.RUNNINGHUB_API_KEY ?? '';
  return candidate.trim().replace(/^["']|["']$/g, '').trim();
}

async function uploadToSupabaseTempFallback(
  buffer: Buffer,
  mimeType: string,
  ext: string
): Promise<string> {
  const { randomUUID } = await import('node:crypto');
  const { createAdminClient } = await import('@/lib/supabase/admin');
  const admin = createAdminClient();
  const bucket = 'temp-uploads';

  const { data: buckets } = await admin.storage.listBuckets();
  const exists = buckets?.some((b) => b.name === bucket);
  if (!exists) {
    const { error: createErr } = await admin.storage.createBucket(bucket, {
      public: true,
    });
    if (createErr && !createErr.message.toLowerCase().includes('already exists')) {
      throw new Error(`Supabase temp bucket creation failed: ${createErr.message}`);
    }
  }

  const filePath = `${randomUUID()}.${ext}`;
  const { error: uploadErr } = await admin.storage
    .from(bucket)
    .upload(filePath, buffer, { contentType: mimeType, upsert: false });

  if (uploadErr) {
    throw new Error(`Supabase temp upload failed: ${uploadErr.message}`);
  }

  const { data: publicData } = admin.storage.from(bucket).getPublicUrl(filePath);
  if (!publicData?.publicUrl) {
    throw new Error('Supabase temp upload did not return a publicUrl');
  }
  return publicData.publicUrl;
}

export async function uploadImageToRunningHub(params: {
  dataUrl: string;
  apiKey?: string;
  baseUrl: string;
}): Promise<string> {
  const envKey = (process.env.RUNNINGHUB_API_KEY || '').trim().replace(/^["']|["']$/g, '').trim();
  const apiKey = envKey || normalizeRunningHubApiKey(params.apiKey);
  if (!apiKey) {
    console.error('[RunningHub Upload v2] RUNNINGHUB_API_KEY is empty or undefined');
    throw new Error('MISSING_RUNNINGHUB_CONFIG');
  }

  const match = params.dataUrl.match(/^data:(image\/[a-zA-Z0-9+.-]+);base64,(.+)$/);
  if (!match) {
    throw new Error('Invalid base64 image data URL');
  }
  const mimeType = match[1];
  const buffer = Buffer.from(match[2], 'base64');
  const ext = mimeType.includes('png') ? 'png' : 'jpg';
  const form = new FormData();
  form.append('file', new Blob([buffer], { type: mimeType }), `upload.${ext}`);

  const uploadUrl = `${params.baseUrl}/openapi/v2/media/upload/binary`;

  try {
    const res = await fetch(uploadUrl, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
      },
      body: form,
      signal: AbortSignal.timeout(20000),
    });

    if (res.ok) {
      const json = (await res.json().catch(() => ({}))) as {
        code?: number;
        msg?: string;
        fileName?: string;
        download_url?: string;
        url?: string;
        data?: {
          fileName?: string;
          download_url?: string;
          url?: string;
        };
      };

      const uploaded =
        json.data?.fileName ||
        json.data?.download_url ||
        json.data?.url ||
        json.fileName ||
        json.download_url ||
        json.url;

      if (uploaded) {
        return uploaded;
      }

      console.error('[RunningHub Upload v2] Missing fileName/url in response, using fallback:', {
        uploadUrl,
        keyLength: apiKey.length,
        json,
      });
    } else {
      const errText = await res.text().catch(() => '');
      console.error('[RunningHub Upload v2] Upload failed, using Supabase Storage fallback:', {
        status: res.status,
        uploadUrl,
        keyLength: apiKey.length,
        response: errText.slice(0, 300),
      });
    }
  } catch (err) {
    console.error('[RunningHub Upload v2] Network/fetch error, using Supabase Storage fallback:', err);
  }

  return uploadToSupabaseTempFallback(buffer, mimeType, ext);
}

export async function runRunningHubWorkflow(params: {
  workflowId: string;
  nodeInfoList: { nodeId: string; fieldName: string; fieldValue: string }[];
  apiKey?: string;
  baseUrl?: string;
}): Promise<{ taskId: string; imageUrl: string }> {
  const apiKey = normalizeRunningHubApiKey(params.apiKey);
  const baseUrl = sanitizeRunningHubBaseUrl(params.baseUrl);

  if (!apiKey) {
    console.error('[RunningHub Workflow] RUNNINGHUB_API_KEY is empty or undefined');
    throw new Error('RUNNINGHUB_API_KEY is not configured');
  }

  // Upload any data:image/... fields to RunningHub first
  const resolvedNodes = await Promise.all(
    params.nodeInfoList.map(async (item) => {
      if (item.fieldValue.startsWith('data:image/')) {
        const fileName = await uploadImageToRunningHub({
          dataUrl: item.fieldValue,
          apiKey,
          baseUrl,
        });
        return { ...item, fieldValue: fileName };
      }
      return item;
    })
  );

  const createRes = await fetch(`${baseUrl}/task/openapi/create`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      apiKey,
      workflowId: params.workflowId,
      nodeInfoList: resolvedNodes,
    }),
    signal: AbortSignal.timeout(15000),
  });

  if (!createRes.ok) {
    const errText = await createRes.text().catch(() => '');
    throw new Error(
      `RunningHub create failed (${createRes.status}): ${errText.slice(0, 180) || createRes.statusText}`
    );
  }

  const createJson = (await createRes.json()) as {
    code?: number;
    msg?: string;
    errorMessage?: string;
    data?: { taskId?: string };
  };

  const taskId = createJson.data?.taskId;
  if (!taskId) {
    throw new Error(
      extractRunningHubErrorMessage(createJson, 'RunningHub did not return a taskId')
    );
  }

  // Poll RunningHub task status up to ~120s
  const maxAttempts = 40;
  for (let i = 0; i < maxAttempts; i++) {
    await new Promise((r) => setTimeout(r, 3000));

    const statusRes = await fetch(`${baseUrl}/task/openapi/status`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ apiKey, taskId }),
      signal: AbortSignal.timeout(15000),
    });

    if (!statusRes.ok) continue;
    const statusJson = (await statusRes.json()) as {
      data?: string;
      msg?: string;
      errorMessage?: string;
      failedReason?: unknown;
      nodeId?: string | number;
    };

    const state = statusJson.data;
    if (state === 'FAILED') {
      throw new Error(
        extractRunningHubErrorMessage(statusJson, 'RunningHub workflow execution failed')
      );
    }

    if (state === 'SUCCESS') {
      const outRes = await fetch(`${baseUrl}/task/openapi/outputs`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ apiKey, taskId }),
        signal: AbortSignal.timeout(15000),
      });

      if (!outRes.ok) {
        throw new Error(`RunningHub outputs fetch failed (${outRes.status})`);
      }

      const outJson = (await outRes.json()) as {
        data?: Array<{ fileUrl?: string }>;
      };

      const fileUrl = outJson.data?.[0]?.fileUrl;
      if (!fileUrl) {
        throw new Error(
          extractRunningHubErrorMessage(outJson, 'RunningHub completed without output fileUrl')
        );
      }

      return { taskId, imageUrl: fileUrl };
    }
  }

  throw new Error('RunningHub workflow timed out after 120 seconds');
}

export async function testRunningHubConnection(params: {
  apiKey?: string;
  baseUrl?: string;
}): Promise<{ ok: boolean; message: string }> {
  const apiKey = params.apiKey?.trim() || process.env.RUNNINGHUB_API_KEY?.trim();

  if (!apiKey) {
    return { ok: false, message: 'مفتاح RunningHub غير مُدخل' };
  }

  try {
    const baseUrl = sanitizeRunningHubBaseUrl(params.baseUrl);
    const res = await fetch(`${baseUrl}/task/openapi/status`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ apiKey, taskId: 'archflow-ping-check' }),
      signal: AbortSignal.timeout(10000),
    });

    if (res.status === 401 || res.status === 403) {
      return { ok: false, message: `مفتاح غير صالح (${res.status})` };
    }

    const json = (await res.json().catch(() => ({}))) as {
      code?: number;
      msg?: string;
    };

    const msgLower = (json.msg || '').toLowerCase();
    if (
      json.code === 401 ||
      json.code === 403 ||
      msgLower.includes('apikey') ||
      msgLower.includes('api key') ||
      msgLower.includes('unauthorized')
    ) {
      return {
        ok: false,
        message: json.msg || 'فشل التحقق من مفتاح RunningHub',
      };
    }

    return {
      ok: true,
      message: `متصل بنجاح بـ ${baseUrl}`,
    };
  } catch (err) {
    return {
      ok: false,
      message: err instanceof Error ? err.message : 'تعذر الوصول إلى خادم RunningHub',
    };
  }
}
