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
      return 'landscape_4_3';
    case '1:1':
      return 'square_hd';
    case '3:4':
      return 'portrait_4_3';
    case '9:16':
      return 'portrait_16_9';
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

export async function runRunningHubWorkflow(params: {
  workflowId: string;
  nodeInfoList: { nodeId: string; fieldName: string; fieldValue: string }[];
  apiKey?: string;
  baseUrl?: string;
}): Promise<{ taskId: string; imageUrl: string }> {
  const apiKey = params.apiKey?.trim() || process.env.RUNNINGHUB_API_KEY?.trim();
  const baseUrl = (
    params.baseUrl?.trim() ||
    process.env.RUNNINGHUB_BASE_URL?.trim() ||
    'https://www.runninghub.ai'
  ).replace(/\/+$/, '');

  if (!apiKey) {
    throw new Error('RUNNINGHUB_API_KEY is not configured');
  }

  const createRes = await fetch(`${baseUrl}/task/openapi/create`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      apiKey,
      workflowId: params.workflowId,
      nodeInfoList: params.nodeInfoList,
    }),
  });

  if (!createRes.ok) {
    throw new Error(`RunningHub create failed (${createRes.status})`);
  }

  const createJson = (await createRes.json()) as {
    code?: number;
    msg?: string;
    data?: { taskId?: string };
  };

  const taskId = createJson.data?.taskId;
  if (!taskId) {
    throw new Error(createJson.msg || 'RunningHub did not return a taskId');
  }

  // Poll RunningHub task status up to ~40s
  const maxAttempts = 20;
  for (let i = 0; i < maxAttempts; i++) {
    await new Promise((r) => setTimeout(r, 2000));

    const statusRes = await fetch(`${baseUrl}/task/openapi/status`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ apiKey, taskId }),
    });

    if (!statusRes.ok) continue;
    const statusJson = (await statusRes.json()) as {
      data?: string;
      msg?: string;
    };

    const state = statusJson.data;
    if (state === 'FAILED') {
      throw new Error(statusJson.msg || 'RunningHub workflow execution failed');
    }

    if (state === 'SUCCESS') {
      const outRes = await fetch(`${baseUrl}/task/openapi/outputs`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ apiKey, taskId }),
      });

      if (!outRes.ok) {
        throw new Error(`RunningHub outputs fetch failed (${outRes.status})`);
      }

      const outJson = (await outRes.json()) as {
        data?: Array<{ fileUrl?: string }>;
      };

      const fileUrl = outJson.data?.[0]?.fileUrl;
      if (!fileUrl) {
        throw new Error('RunningHub completed without output fileUrl');
      }

      return { taskId, imageUrl: fileUrl };
    }
  }

  throw new Error('RunningHub workflow timed out after 40 seconds');
}

export async function testRunningHubConnection(params: {
  apiKey?: string;
  baseUrl?: string;
}): Promise<{ ok: boolean; message: string }> {
  const apiKey = params.apiKey?.trim() || process.env.RUNNINGHUB_API_KEY?.trim();
  const baseUrl = (
    params.baseUrl?.trim() ||
    process.env.RUNNINGHUB_BASE_URL?.trim() ||
    'https://www.runninghub.ai'
  ).replace(/\/+$/, '');

  if (!apiKey) {
    return { ok: false, message: 'مفتاح RunningHub غير مُدخل' };
  }

  try {
    const res = await fetch(`${baseUrl}/task/openapi/status`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ apiKey, taskId: 'archflow-ping-check' }),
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
