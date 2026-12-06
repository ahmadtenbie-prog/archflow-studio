export type AllowedPromptModelKey =
  | 'gpt-4o-mini'
  | 'gpt-4o'
  | 'claude-3.5-sonnet';

export const PROMPT_MODEL_ALLOWLIST: Record<AllowedPromptModelKey, string> = {
  'gpt-4o-mini': 'openai/gpt-4o-mini',
  'gpt-4o': 'openai/gpt-4o',
  'claude-3.5-sonnet': 'anthropic/claude-3.5-sonnet',
};

export function resolveAllowedPromptModel(raw?: string): {
  key: AllowedPromptModelKey;
  openRouterModel: string;
  credits: number;
} {
  const clean = (raw ?? '').trim().toLowerCase();
  if (clean === 'gpt-4o' || clean === 'openai/gpt-4o') {
    return {
      key: 'gpt-4o',
      openRouterModel: PROMPT_MODEL_ALLOWLIST['gpt-4o'],
      credits: 2,
    };
  }
  if (
    clean === 'claude-3.5-sonnet' ||
    clean === 'anthropic/claude-3.5-sonnet'
  ) {
    return {
      key: 'claude-3.5-sonnet',
      openRouterModel: PROMPT_MODEL_ALLOWLIST['claude-3.5-sonnet'],
      credits: 2,
    };
  }
  return {
    key: 'gpt-4o-mini',
    openRouterModel: PROMPT_MODEL_ALLOWLIST['gpt-4o-mini'],
    credits: 1,
  };
}

export interface EnhancePromptParams {
  textPrompt?: string;
  baseImageUrl?: string;
  referenceImageUrl?: string;
  model?: string;
}

type OpenRouterContentPart =
  | { type: 'text'; text: string }
  | { type: 'image_url'; image_url: { url: string } };

const ARCHITECTURAL_SYSTEM_PROMPT = `You are a senior architectural visualization director and prompt engineer.
Your task is to synthesize a single, cohesive, photorealistic English architectural rendering prompt from the provided inputs:
1. If a Base Image (student's project / sketch / 3D massing) is provided: strictly preserve its exact architectural massing, building geometry, camera perspective, proportions, openings, and structural layout.
2. If a Style Reference Image is provided: extract ONLY its lighting direction, time of day, material palette, textures, color grading, atmosphere, and photographic lens feel — NEVER copy the reference building's geometry or layout.
3. If Student Notes / Text Prompt are provided (in Arabic or English): integrate all requested materials, environment, and modifications accurately.

Output rules (STRICT):
- Output ONLY ONE clean, direct English prompt ready for photorealistic architectural image generation.
- Do NOT include introductions, explanations, labels, quotation marks, markdown, or bullet points.`;

export async function enhanceArchitecturalPrompt(
  params: EnhancePromptParams
): Promise<{ enhancedText: string; openRouterModel: string; credits: number }> {
  const apiKey = process.env.OPENROUTER_API_KEY?.trim();
  if (!apiKey) {
    throw new Error('OPENROUTER_API_KEY is not configured on the server');
  }

  const { openRouterModel, credits } = resolveAllowedPromptModel(params.model);
  const contentParts: OpenRouterContentPart[] = [];

  if (params.baseImageUrl) {
    contentParts.push({
      type: 'text',
      text: 'Base Image — Student Project (preserve exact geometry, massing, and camera perspective):',
    });
    contentParts.push({
      type: 'image_url',
      image_url: { url: params.baseImageUrl },
    });
  }

  if (params.referenceImageUrl) {
    contentParts.push({
      type: 'text',
      text: 'Style Reference Image — Visual Mood (extract lighting, materials, color palette, and atmosphere ONLY; do not copy building shape):',
    });
    contentParts.push({
      type: 'image_url',
      image_url: { url: params.referenceImageUrl },
    });
  }

  if (params.textPrompt?.trim()) {
    contentParts.push({
      type: 'text',
      text: `Student Notes & Modifications: ${params.textPrompt.trim()}`,
    });
  }

  if (contentParts.length === 0) {
    throw new Error('At least one input (text or image) is required');
  }

  const res = await fetch('https://openrouter.ai/api/v1/chat/completions', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
      'HTTP-Referer': 'https://archflow.studio',
      'X-Title': 'ArchFlow Studio',
    },
    body: JSON.stringify({
      model: openRouterModel,
      messages: [
        { role: 'system', content: ARCHITECTURAL_SYSTEM_PROMPT },
        { role: 'user', content: contentParts },
      ],
      max_tokens: 320,
      temperature: 0.6,
    }),
    signal: AbortSignal.timeout(30000),
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    throw new Error(
      `OpenRouter API error (${res.status}): ${errText.slice(0, 160) || res.statusText}`
    );
  }

  const json = (await res.json()) as {
    choices?: Array<{ message?: { content?: string } }>;
  };

  const rawText = json.choices?.[0]?.message?.content?.trim();
  if (!rawText) {
    throw new Error('OpenRouter returned an empty prompt');
  }

  const enhancedText = rawText.replace(/^["']|["']$/g, '').trim();
  return { enhancedText, openRouterModel, credits };
}

export interface RunningHubGenerateParams {
  prompt: string;
  aspectRatio?: string;
  model?: string;
  refImageUrl?: string;
  imageNodeId?: string;
  promptNodeId?: string;
  workflowId?: string;
  apiKey?: string;
  baseUrl?: string;
  advanced?: {
    resolution?: string;
    structureStrength?: number;
    styleAdherence?: number;
    seed?: number;
  };
}

export async function generateWithRunningHub(
  params: RunningHubGenerateParams
): Promise<{ taskId: string; imageUrl: string }> {
  const { runRunningHubWorkflow } = await import('@/lib/server/providers');

  const apiKey =
    params.apiKey?.trim() || process.env.RUNNINGHUB_API_KEY?.trim();
  const workflowId =
    params.workflowId?.trim() ||
    process.env.RUNNINGHUB_GENERATE_WORKFLOW_ID?.trim();

  if (!apiKey || !workflowId) {
    throw new Error('MISSING_RUNNINGHUB_CONFIG');
  }

  const promptNodeId =
    params.promptNodeId?.trim() ||
    process.env.RUNNINGHUB_PROMPT_NODE_ID?.trim() ||
    '6';
  const imageNodeId =
    params.imageNodeId?.trim() ||
    process.env.RUNNINGHUB_IMAGE_NODE_ID?.trim() ||
    '10';

  const normalizedModel =
    params.model === 'Nano Banana'
      ? params.refImageUrl
        ? 'nano-banana-2.1/image-to-image'
        : 'nano-banana-2.1'
      : params.model || 'Flux';

  const nodeInfoList: { nodeId: string; fieldName: string; fieldValue: string }[] = [
    {
      nodeId: promptNodeId,
      fieldName: 'text',
      fieldValue: params.prompt || 'Modern architectural visualization render',
    },
    {
      nodeId: '5',
      fieldName: 'aspect_ratio',
      fieldValue: params.aspectRatio || '16:9',
    },
    {
      nodeId: '4',
      fieldName: 'model',
      fieldValue: normalizedModel,
    },
  ];

  if (params.refImageUrl) {
    nodeInfoList.push({
      nodeId: imageNodeId,
      fieldName: 'image',
      fieldValue: params.refImageUrl,
    });
  }

  // Advanced Magnific-style params are only forwarded when the workflow
  // declares which node receives them; unknown node IDs break RunningHub runs.
  const advancedNodeId = process.env.RUNNINGHUB_ADVANCED_NODE_ID?.trim();
  if (advancedNodeId && params.advanced) {
    const { resolution, structureStrength, styleAdherence, seed } = params.advanced;
    const fields: [string, string | number | undefined][] = [
      ['resolution', resolution],
      ['structure_strength', structureStrength],
      ['style_adherence', styleAdherence],
      ['seed', seed],
    ];
    for (const [fieldName, value] of fields) {
      if (value !== undefined) {
        nodeInfoList.push({ nodeId: advancedNodeId, fieldName, fieldValue: String(value) });
      }
    }
  }

  return runRunningHubWorkflow({
    workflowId,
    nodeInfoList,
    apiKey,
    baseUrl: params.baseUrl,
  });
}

export interface RunningHubAiAppV2Node {
  nodeId: string;
  fieldName: string;
  fieldValue: string;
  description?: string;
}

export async function runRunningHubAiAppV2(params: {
  appId: string;
  nodeInfoList: RunningHubAiAppV2Node[];
  apiKey?: string;
  baseUrl?: string;
}): Promise<{ taskId: string; imageUrl: string }> {
  const {
    extractRunningHubErrorMessage,
    normalizeRunningHubApiKey,
    sanitizeRunningHubBaseUrl,
    uploadImageToRunningHub,
  } = await import('@/lib/server/providers');

  const apiKey = normalizeRunningHubApiKey(params.apiKey);
  const baseUrl = sanitizeRunningHubBaseUrl(params.baseUrl);

  if (!apiKey) {
    console.error('[RunningHub v2] RUNNINGHUB_API_KEY is empty or undefined');
    throw new Error('MISSING_RUNNINGHUB_CONFIG');
  }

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

  const runRes = await fetch(`${baseUrl}/openapi/v2/run/ai-app/${params.appId}`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      nodeInfoList: resolvedNodes,
      instanceType: 'default',
      usePersonalQueue: 'false',
    }),
    signal: AbortSignal.timeout(20000),
  });

  if (!runRes.ok) {
    const errText = await runRes.text().catch(() => '');
    let parsedErr: unknown = null;
    try {
      parsedErr = JSON.parse(errText);
    } catch {
      // raw text
    }
    const detail = parsedErr
      ? extractRunningHubErrorMessage(parsedErr, errText.slice(0, 220) || runRes.statusText)
      : errText.slice(0, 220) || runRes.statusText;
    throw new Error(`Cloud engine run failed (${runRes.status}): ${detail}`);
  }

  const runJson = (await runRes.json()) as {
    taskId?: string;
    status?: string;
    errorMessage?: string;
    failedReason?: unknown;
    nodeId?: string | number;
    results?: Array<{ url?: string; fileUrl?: string }>;
    data?: { taskId?: string; msg?: string; errorMessage?: string; nodeId?: string | number };
    msg?: string;
  };

  const immediateUrl =
    runJson.results?.[0]?.url || runJson.results?.[0]?.fileUrl;
  const taskId = runJson.taskId || runJson.data?.taskId || '';

  if (immediateUrl) {
    return { taskId, imageUrl: immediateUrl };
  }

  if (runJson.status?.toUpperCase() === 'FAILED') {
    throw new Error(
      extractRunningHubErrorMessage(runJson, 'Cloud engine execution failed')
    );
  }

  if (!taskId) {
    throw new Error(
      extractRunningHubErrorMessage(runJson, 'Engine did not return taskId')
    );
  }

  // Poll OpenAPI v2 query endpoint up to ~120s
  for (let i = 0; i < 40; i++) {
    await new Promise((r) => setTimeout(r, 3000));

    const queryRes = await fetch(`${baseUrl}/openapi/v2/query`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ taskId }),
      signal: AbortSignal.timeout(15000),
    });

    if (!queryRes.ok) continue;

    const queryJson = (await queryRes.json()) as {
      status?: string;
      msg?: string;
      errorMessage?: string;
      failedReason?: unknown;
      nodeId?: string | number;
      results?: Array<{ url?: string; fileUrl?: string }>;
      data?: {
        status?: string;
        msg?: string;
        errorMessage?: string;
        failedReason?: unknown;
        nodeId?: string | number;
        results?: Array<{ url?: string; fileUrl?: string }>;
      };
    };

    const status = (queryJson.status || queryJson.data?.status || '').toUpperCase();
    const results = queryJson.results || queryJson.data?.results;

    if (status === 'FAILED') {
      throw new Error(
        extractRunningHubErrorMessage(queryJson, 'Cloud engine execution failed')
      );
    }

    if (status === 'SUCCESS' || (results && results.length > 0)) {
      const url = results?.[0]?.url || results?.[0]?.fileUrl;
      if (!url) {
        throw new Error(
          extractRunningHubErrorMessage(queryJson, 'Engine completed without output image URL')
        );
      }
      return { taskId, imageUrl: url };
    }
  }

  throw new Error('انتهت مهلة التوليد (120 ثانية) — تم استرداد النقاط');
}

const NANO_BANANA_ALLOWED_RATIOS = new Set([
  'auto',
  '1:1',
  '16:9',
  '9:16',
  '4:3',
  '3:4',
  '3:2',
  '2:3',
  '5:4',
  '4:5',
  '21:9',
]);

export async function runNanoBananaV2(params: {
  prompt: string;
  aspectRatio?: string;
  imageUrls: string[];
  apiKey?: string;
  baseUrl?: string;
}): Promise<{ taskId: string; imageUrl: string }> {
  const {
    extractRunningHubErrorMessage,
    normalizeRunningHubApiKey,
    sanitizeRunningHubBaseUrl,
  } = await import('@/lib/server/providers');

  const apiKey = normalizeRunningHubApiKey(params.apiKey);
  const baseUrl = sanitizeRunningHubBaseUrl(params.baseUrl);

  if (!apiKey) {
    console.error('[Nano Banana v2] RUNNINGHUB_API_KEY is empty or undefined');
    throw new Error('MISSING_RUNNINGHUB_CONFIG');
  }

  const prompt = params.prompt.trim().slice(0, 20000);
  if (!prompt) {
    throw new Error('يرجى إدخال برومبت نصي لمحرك Nano Banana');
  }

  const aspectRatio =
    params.aspectRatio && NANO_BANANA_ALLOWED_RATIOS.has(params.aspectRatio)
      ? params.aspectRatio
      : 'auto';

  const rawImages = params.imageUrls.filter(Boolean).slice(0, 5);
  if (rawImages.length === 0) {
    throw new Error('محرك Nano Banana يتطلب صورة مرجعية واحدة على الأقل');
  }

  // Official RunningHub v2 File Upload spec:
  // imageUrls accepts public file URLs, RH Upload API download_url, or Base64 data URIs.
  const resolvedImageUrls = await Promise.all(
    rawImages.map(async (img) => {
      if (!img.startsWith('data:image/')) {
        return img;
      }
      try {
        const match = img.match(/^data:(image\/[a-zA-Z0-9+.-]+);base64,(.+)$/);
        if (!match) return img;
        const mimeType = match[1];
        const buffer = Buffer.from(match[2], 'base64');
        const ext = mimeType.includes('png') ? 'png' : 'jpg';
        const form = new FormData();
        form.append('file', new Blob([buffer], { type: mimeType }), `upload.${ext}`);

        const upRes = await fetch(`${baseUrl}/openapi/v2/media/upload/binary`, {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${apiKey}`,
          },
          body: form,
          signal: AbortSignal.timeout(20000),
        });
        if (upRes.ok) {
          const upJson = (await upRes.json().catch(() => ({}))) as {
            data?: { download_url?: string; url?: string };
          };
          const uploadedUrl = upJson.data?.download_url || upJson.data?.url;
          if (uploadedUrl && /^https?:\/\//i.test(uploadedUrl)) {
            return uploadedUrl;
          }
        }
      } catch {
        // Fall back to passing Base64 data URI directly (officially supported by RunningHub v2)
      }
      return img;
    })
  );

  // 1) Submit request: POST /openapi/v2/rhart-image-v1/edit
  const submitRes = await fetch(`${baseUrl}/openapi/v2/rhart-image-v1/edit`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      prompt,
      aspectRatio,
      imageUrls: resolvedImageUrls,
    }),
    signal: AbortSignal.timeout(25000),
  });

  if (!submitRes.ok) {
    const errText = await submitRes.text().catch(() => '');
    let parsedErr: unknown = null;
    try {
      parsedErr = JSON.parse(errText);
    } catch {
      // raw text
    }
    const detail = parsedErr
      ? extractRunningHubErrorMessage(parsedErr, errText.slice(0, 220) || submitRes.statusText)
      : errText.slice(0, 220) || submitRes.statusText;
    throw new Error(`Nano Banana submit failed (${submitRes.status}): ${detail}`);
  }

  const submitJson = (await submitRes.json()) as {
    taskId?: string;
    status?: string;
    errorCode?: string;
    errorMessage?: string;
    failedReason?: unknown;
    results?: Array<{ url?: string; nodeId?: string; outputType?: string; text?: string | null }> | null;
    msg?: string;
  };

  const taskId = submitJson.taskId || '';
  const initialStatus = (submitJson.status || '').toUpperCase();

  if (initialStatus === 'FAILED' || submitJson.errorCode) {
    throw new Error(
      extractRunningHubErrorMessage(
        submitJson,
        submitJson.errorMessage || `Nano Banana failed (${submitJson.errorCode || 'FAILED'})`
      )
    );
  }

  if (initialStatus === 'SUCCESS' && submitJson.results?.[0]?.url) {
    return { taskId, imageUrl: submitJson.results[0].url };
  }

  if (!taskId) {
    throw new Error(
      extractRunningHubErrorMessage(submitJson, 'Nano Banana did not return taskId')
    );
  }

  // 2) Query Result: POST /openapi/v2/query
  for (let i = 0; i < 40; i++) {
    await new Promise((r) => setTimeout(r, 3000));

    const queryRes = await fetch(`${baseUrl}/openapi/v2/query`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({ taskId }),
      signal: AbortSignal.timeout(15000),
    });

    if (!queryRes.ok) continue;

    const queryJson = (await queryRes.json()) as {
      taskId?: string;
      status?: string;
      errorCode?: string;
      errorMessage?: string;
      failedReason?: unknown;
      results?: Array<{ url?: string; nodeId?: string; outputType?: string; text?: string | null }> | null;
      msg?: string;
    };

    const status = (queryJson.status || '').toUpperCase();

    if (status === 'FAILED') {
      throw new Error(
        extractRunningHubErrorMessage(
          queryJson,
          queryJson.errorMessage || 'Nano Banana execution failed'
        )
      );
    }

    if (status === 'SUCCESS') {
      const url = queryJson.results?.[0]?.url;
      if (!url) {
        throw new Error(
          extractRunningHubErrorMessage(queryJson, 'Nano Banana completed without output URL')
        );
      }
      return { taskId, imageUrl: url };
    }
  }

  throw new Error('انتهت مهلة التوليد (120 ثانية) — تم استرداد النقاط');
}

const NANO_BANANA_PRO_ALLOWED_RATIOS = new Set([
  '1:1',
  '3:2',
  '2:3',
  '3:4',
  '4:3',
  '4:5',
  '5:4',
  '9:16',
  '16:9',
  '21:9',
]);

const NANO_BANANA_PRO_RESOLUTIONS = new Set(['1k', '2k', '4k']);

export async function runNanoBananaProV2(params: {
  prompt: string;
  resolution?: string;
  aspectRatio?: string;
  imageUrls: string[];
  apiKey?: string;
  baseUrl?: string;
}): Promise<{ taskId: string; imageUrl: string }> {
  const {
    extractRunningHubErrorMessage,
    normalizeRunningHubApiKey,
    sanitizeRunningHubBaseUrl,
  } = await import('@/lib/server/providers');

  const apiKey = normalizeRunningHubApiKey(params.apiKey);
  const baseUrl = sanitizeRunningHubBaseUrl(params.baseUrl);

  if (!apiKey) {
    console.error('[Nano Banana Pro v2] RUNNINGHUB_API_KEY is empty or undefined');
    throw new Error('MISSING_RUNNINGHUB_CONFIG');
  }

  const prompt = params.prompt.trim().slice(0, 20000);
  if (!prompt) {
    throw new Error('يرجى إدخال برومبت نصي لمحرك Nano Banana Pro');
  }

  const normalizedRes = (params.resolution || '1k').trim().toLowerCase();
  const resolution = NANO_BANANA_PRO_RESOLUTIONS.has(normalizedRes)
    ? normalizedRes
    : '1k';

  const aspectRatio =
    params.aspectRatio && NANO_BANANA_PRO_ALLOWED_RATIOS.has(params.aspectRatio)
      ? params.aspectRatio
      : undefined;

  const rawImages = params.imageUrls.filter(Boolean).slice(0, 10);
  if (rawImages.length === 0) {
    throw new Error('محرك Nano Banana Pro يتطلب صورة مرجعية واحدة على الأقل');
  }

  const resolvedImageUrls = await Promise.all(
    rawImages.map(async (img) => {
      if (!img.startsWith('data:image/')) {
        return img;
      }
      try {
        const match = img.match(/^data:(image\/[a-zA-Z0-9+.-]+);base64,(.+)$/);
        if (!match) return img;
        const mimeType = match[1];
        const buffer = Buffer.from(match[2], 'base64');
        const ext = mimeType.includes('png') ? 'png' : 'jpg';
        const form = new FormData();
        form.append('file', new Blob([buffer], { type: mimeType }), `upload.${ext}`);

        const upRes = await fetch(`${baseUrl}/openapi/v2/media/upload/binary`, {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${apiKey}`,
          },
          body: form,
          signal: AbortSignal.timeout(20000),
        });
        if (upRes.ok) {
          const upJson = (await upRes.json().catch(() => ({}))) as {
            data?: { download_url?: string; url?: string };
          };
          const uploadedUrl = upJson.data?.download_url || upJson.data?.url;
          if (uploadedUrl && /^https?:\/\//i.test(uploadedUrl)) {
            return uploadedUrl;
          }
        }
      } catch {
        // Fall back to Base64 data URI directly (supported by RunningHub v2)
      }
      return img;
    })
  );

  // 1) Submit request: POST /openapi/v2/rhart-image-n-pro-official/edit
  const requestPayload: Record<string, unknown> = {
    imageUrls: resolvedImageUrls,
    prompt,
    resolution,
  };
  if (aspectRatio) {
    requestPayload.aspectRatio = aspectRatio;
  }

  const submitRes = await fetch(
    `${baseUrl}/openapi/v2/rhart-image-n-pro-official/edit`,
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify(requestPayload),
      signal: AbortSignal.timeout(25000),
    }
  );

  if (!submitRes.ok) {
    const errText = await submitRes.text().catch(() => '');
    let parsedErr: unknown = null;
    try {
      parsedErr = JSON.parse(errText);
    } catch {
      // raw text
    }
    const detail = parsedErr
      ? extractRunningHubErrorMessage(parsedErr, errText.slice(0, 220) || submitRes.statusText)
      : errText.slice(0, 220) || submitRes.statusText;
    throw new Error(`Nano Banana Pro submit failed (${submitRes.status}): ${detail}`);
  }

  const submitJson = (await submitRes.json()) as {
    taskId?: string;
    status?: string;
    errorCode?: string;
    errorMessage?: string;
    failedReason?: unknown;
    results?: Array<{ url?: string; nodeId?: string; outputType?: string; text?: string | null }> | null;
    msg?: string;
  };

  const taskId = submitJson.taskId || '';
  const initialStatus = (submitJson.status || '').toUpperCase();

  if (initialStatus === 'FAILED' || submitJson.errorCode) {
    throw new Error(
      extractRunningHubErrorMessage(
        submitJson,
        submitJson.errorMessage || `Nano Banana Pro failed (${submitJson.errorCode || 'FAILED'})`
      )
    );
  }

  if (initialStatus === 'SUCCESS' && submitJson.results?.[0]?.url) {
    return { taskId, imageUrl: submitJson.results[0].url };
  }

  if (!taskId) {
    throw new Error(
      extractRunningHubErrorMessage(submitJson, 'Nano Banana Pro did not return taskId')
    );
  }

  // 2) Query Result: POST /openapi/v2/query
  for (let i = 0; i < 40; i++) {
    await new Promise((r) => setTimeout(r, 3000));

    const queryRes = await fetch(`${baseUrl}/openapi/v2/query`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({ taskId }),
      signal: AbortSignal.timeout(15000),
    });

    if (!queryRes.ok) continue;

    const queryJson = (await queryRes.json()) as {
      taskId?: string;
      status?: string;
      errorCode?: string;
      errorMessage?: string;
      failedReason?: unknown;
      results?: Array<{ url?: string; nodeId?: string; outputType?: string; text?: string | null }> | null;
      msg?: string;
    };

    const status = (queryJson.status || '').toUpperCase();

    if (status === 'FAILED') {
      throw new Error(
        extractRunningHubErrorMessage(
          queryJson,
          queryJson.errorMessage || 'Nano Banana Pro execution failed'
        )
      );
    }

    if (status === 'SUCCESS') {
      const url = queryJson.results?.[0]?.url;
      if (!url) {
        throw new Error(
          extractRunningHubErrorMessage(queryJson, 'Nano Banana Pro completed without output URL')
        );
      }
      return { taskId, imageUrl: url };
    }
  }

  throw new Error('انتهت مهلة التوليد (120 ثانية) — تم استرداد النقاط');
}

const STANDARD_V2_ALLOWED_HOSTS = new Set([
  'www.runninghub.ai',
  'runninghub.ai',
  'api.runninghub.ai',
  'www.runninghub.cn',
  'runninghub.cn',
]);

export async function runRunningHubStandardV2(params: {
  endpointUrl: string;
  mode: 'image-to-image' | 'text-to-image';
  prompt: string;
  resolution?: string;
  aspectRatio?: string;
  imageUrls?: string[];
  apiKey?: string;
  baseUrl?: string;
}): Promise<{ taskId: string; imageUrl: string }> {
  const {
    extractRunningHubErrorMessage,
    normalizeRunningHubApiKey,
    sanitizeRunningHubBaseUrl,
  } = await import('@/lib/server/providers');

  const apiKey = normalizeRunningHubApiKey(params.apiKey);
  if (!apiKey) {
    console.error('[RunningHub Standard v2] RUNNINGHUB_API_KEY is empty or undefined');
    throw new Error('MISSING_RUNNINGHUB_CONFIG');
  }

  let parsedEndpoint: URL;
  try {
    parsedEndpoint = new URL(params.endpointUrl.trim());
  } catch {
    throw new Error('رابط المحرك (Endpoint URL) غير صالح');
  }
  if (
    parsedEndpoint.protocol !== 'https:' ||
    !STANDARD_V2_ALLOWED_HOSTS.has(parsedEndpoint.hostname)
  ) {
    throw new Error('يُسمح فقط بروابط RunningHub v2 الرسمية عبر HTTPS');
  }

  const baseUrl = sanitizeRunningHubBaseUrl(params.baseUrl || parsedEndpoint.origin);
  const prompt = params.prompt.trim().slice(0, 20000);
  if (!prompt) {
    throw new Error('يرجى إدخال برومبت نصي لتشغيل هذا المحرك');
  }

  const rawImages = (params.imageUrls ?? []).filter(Boolean).slice(0, 10);
  if (params.mode === 'image-to-image' && rawImages.length === 0) {
    throw new Error('هذا المحرك يتطلب صورة مرجعية واحدة على الأقل');
  }

  const resolvedImageUrls = await Promise.all(
    rawImages.map(async (img) => {
      if (!img.startsWith('data:image/')) return img;
      try {
        const match = img.match(/^data:(image\/[a-zA-Z0-9+.-]+);base64,(.+)$/);
        if (!match) return img;
        const mimeType = match[1];
        const buffer = Buffer.from(match[2], 'base64');
        const ext = mimeType.includes('png') ? 'png' : 'jpg';
        const form = new FormData();
        form.append('file', new Blob([buffer], { type: mimeType }), `upload.${ext}`);

        const upRes = await fetch(`${baseUrl}/openapi/v2/media/upload/binary`, {
          method: 'POST',
          headers: { Authorization: `Bearer ${apiKey}` },
          body: form,
          signal: AbortSignal.timeout(20000),
        });
        if (upRes.ok) {
          const upJson = (await upRes.json().catch(() => ({}))) as {
            data?: { download_url?: string; url?: string };
          };
          const uploadedUrl = upJson.data?.download_url || upJson.data?.url;
          if (uploadedUrl && /^https?:\/\//i.test(uploadedUrl)) {
            return uploadedUrl;
          }
        }
      } catch {
        // fallback to Base64 data URI directly
      }
      return img;
    })
  );

  const normalizedRes = (params.resolution || '1k').trim().toLowerCase();
  const resolution = NANO_BANANA_PRO_RESOLUTIONS.has(normalizedRes)
    ? normalizedRes
    : '1k';

  const aspectRatio =
    params.aspectRatio && NANO_BANANA_ALLOWED_RATIOS.has(params.aspectRatio)
      ? params.aspectRatio
      : undefined;

  const payload: Record<string, unknown> = {
    prompt,
    resolution,
  };
  if (aspectRatio && aspectRatio !== 'auto') {
    payload.aspectRatio = aspectRatio;
  }
  if (resolvedImageUrls.length > 0) {
    payload.imageUrls = resolvedImageUrls;
  }

  const submitRes = await fetch(parsedEndpoint.toString(), {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify(payload),
    signal: AbortSignal.timeout(25000),
  });

  if (!submitRes.ok) {
    const errText = await submitRes.text().catch(() => '');
    let parsedErr: unknown = null;
    try {
      parsedErr = JSON.parse(errText);
    } catch {
      // raw text
    }
    const detail = parsedErr
      ? extractRunningHubErrorMessage(parsedErr, errText.slice(0, 220) || submitRes.statusText)
      : errText.slice(0, 220) || submitRes.statusText;
    throw new Error(`Engine submit failed (${submitRes.status}): ${detail}`);
  }

  const submitJson = (await submitRes.json()) as {
    taskId?: string;
    status?: string;
    errorCode?: string;
    errorMessage?: string;
    failedReason?: unknown;
    results?: Array<{ url?: string; fileUrl?: string }> | null;
    msg?: string;
  };

  const taskId = submitJson.taskId || '';
  const initialStatus = (submitJson.status || '').toUpperCase();

  if (initialStatus === 'FAILED' || submitJson.errorCode) {
    throw new Error(
      extractRunningHubErrorMessage(
        submitJson,
        submitJson.errorMessage || `Engine failed (${submitJson.errorCode || 'FAILED'})`
      )
    );
  }

  const immediateUrl =
    submitJson.results?.[0]?.url || submitJson.results?.[0]?.fileUrl;
  if (initialStatus === 'SUCCESS' && immediateUrl) {
    return { taskId, imageUrl: immediateUrl };
  }

  if (!taskId) {
    throw new Error(
      extractRunningHubErrorMessage(submitJson, 'Engine did not return taskId')
    );
  }

  for (let i = 0; i < 40; i++) {
    await new Promise((r) => setTimeout(r, 3000));

    const queryRes = await fetch(`${baseUrl}/openapi/v2/query`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({ taskId }),
      signal: AbortSignal.timeout(15000),
    });

    if (!queryRes.ok) continue;

    const queryJson = (await queryRes.json()) as {
      status?: string;
      errorCode?: string;
      errorMessage?: string;
      failedReason?: unknown;
      results?: Array<{ url?: string; fileUrl?: string }> | null;
      msg?: string;
    };

    const status = (queryJson.status || '').toUpperCase();
    if (status === 'FAILED') {
      throw new Error(
        extractRunningHubErrorMessage(
          queryJson,
          queryJson.errorMessage || 'Engine execution failed'
        )
      );
    }

    if (status === 'SUCCESS') {
      const url = queryJson.results?.[0]?.url || queryJson.results?.[0]?.fileUrl;
      if (!url) {
        throw new Error(
          extractRunningHubErrorMessage(queryJson, 'Engine completed without output URL')
        );
      }
      return { taskId, imageUrl: url };
    }
  }

  throw new Error('انتهت مهلة التوليد (120 ثانية) — تم استرداد النقاط');
}

export async function runFlux3V2(params: {
  variant: 'flux3' | 'flux3-klein';
  prompt: string;
  resolution?: string;
  aspectRatio?: string;
  imageUrls?: string[];
  apiKey?: string;
  baseUrl?: string;
}): Promise<{ taskId: string; imageUrl: string }> {
  const {
    extractRunningHubErrorMessage,
    normalizeRunningHubApiKey,
    sanitizeRunningHubBaseUrl,
  } = await import('@/lib/server/providers');

  const apiKey = normalizeRunningHubApiKey(params.apiKey);
  const baseUrl = sanitizeRunningHubBaseUrl(params.baseUrl);

  if (!apiKey) {
    console.error('[FLUX 3 v2] RUNNINGHUB_API_KEY is empty or undefined');
    throw new Error('MISSING_RUNNINGHUB_CONFIG');
  }

  const prompt = params.prompt.trim().slice(0, 20000);
  if (!prompt) {
    throw new Error('يرجى إدخال برومبت نصي لتشغيل محرك FLUX 3');
  }

  const normalizedRes = (params.resolution || '1k').trim().toLowerCase();
  const resolution = NANO_BANANA_PRO_RESOLUTIONS.has(normalizedRes)
    ? normalizedRes
    : '1k';

  const rawImages = (params.imageUrls ?? []).filter(Boolean).slice(0, 10);
  const hasImages = rawImages.length > 0;

  const resolvedImageUrls = hasImages
    ? await Promise.all(
        rawImages.map(async (img) => {
          if (!img.startsWith('data:image/')) return img;
          try {
            const match = img.match(/^data:(image\/[a-zA-Z0-9+.-]+);base64,(.+)$/);
            if (!match) return img;
            const mimeType = match[1];
            const buffer = Buffer.from(match[2], 'base64');
            const ext = mimeType.includes('png') ? 'png' : 'jpg';
            const form = new FormData();
            form.append('file', new Blob([buffer], { type: mimeType }), `upload.${ext}`);

            const upRes = await fetch(`${baseUrl}/openapi/v2/media/upload/binary`, {
              method: 'POST',
              headers: { Authorization: `Bearer ${apiKey}` },
              body: form,
              signal: AbortSignal.timeout(20000),
            });
            if (upRes.ok) {
              const upJson = (await upRes.json().catch(() => ({}))) as {
                data?: { download_url?: string; url?: string };
              };
              const uploadedUrl = upJson.data?.download_url || upJson.data?.url;
              if (uploadedUrl && /^https?:\/\//i.test(uploadedUrl)) {
                return uploadedUrl;
              }
            }
          } catch {
            // Fall back to Base64 data URI directly (supported by RunningHub v2)
          }
          return img;
        })
      )
    : [];

  const validRatio =
    params.aspectRatio && NANO_BANANA_ALLOWED_RATIOS.has(params.aspectRatio)
      ? params.aspectRatio
      : undefined;

  let endpoint: string;
  let requestBody: Record<string, unknown>;

  if (params.variant === 'flux3' && hasImages) {
    endpoint = `${baseUrl}/openapi/v2/rhart-image-flux3/image-to-image`;
    requestBody = {
      imageUrls: resolvedImageUrls,
      prompt,
      aspectRatio: validRatio || 'auto',
      resolution,
      grounding: true,
      safetyTolerance: 2,
    };
  } else if (params.variant === 'flux3-klein' && hasImages) {
    endpoint = `${baseUrl}/openapi/v2/rhart-image-flux3-klein/image-to-image`;
    requestBody = {
      imageUrls: resolvedImageUrls,
      prompt,
      aspectRatio: validRatio || 'auto',
      resolution,
      steps: 16,
      outputFormat: 'jpeg',
      safetyTolerance: 2,
    };
  } else {
    // Text-only for both Flux 3 and Flux 3 Klein
    endpoint = `${baseUrl}/openapi/v2/rhart-image-flux3-klein/text-to-image`;
    requestBody = {
      prompt,
      aspectRatio: !validRatio || validRatio === 'auto' ? '1:1' : validRatio,
      resolution,
      steps: 16,
      outputFormat: 'jpeg',
      safetyTolerance: 2,
    };
  }

  const submitRes = await fetch(endpoint, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify(requestBody),
    signal: AbortSignal.timeout(25000),
  });

  if (!submitRes.ok) {
    const errText = await submitRes.text().catch(() => '');
    let parsedErr: unknown = null;
    try {
      parsedErr = JSON.parse(errText);
    } catch {
      // raw text
    }
    const detail = parsedErr
      ? extractRunningHubErrorMessage(parsedErr, errText.slice(0, 220) || submitRes.statusText)
      : errText.slice(0, 220) || submitRes.statusText;
    throw new Error(`FLUX 3 submit failed (${submitRes.status}): ${detail}`);
  }

  const submitJson = (await submitRes.json()) as {
    taskId?: string;
    status?: string;
    errorCode?: string;
    errorMessage?: string;
    failedReason?: unknown;
    results?: Array<{ url?: string; fileUrl?: string }> | null;
    msg?: string;
  };

  const taskId = submitJson.taskId || '';
  const initialStatus = (submitJson.status || '').toUpperCase();

  if (initialStatus === 'FAILED' || submitJson.errorCode) {
    throw new Error(
      extractRunningHubErrorMessage(
        submitJson,
        submitJson.errorMessage || `FLUX 3 failed (${submitJson.errorCode || 'FAILED'})`
      )
    );
  }

  const immediateUrl =
    submitJson.results?.[0]?.url || submitJson.results?.[0]?.fileUrl;
  if (initialStatus === 'SUCCESS' && immediateUrl) {
    return { taskId, imageUrl: immediateUrl };
  }

  if (!taskId) {
    throw new Error(
      extractRunningHubErrorMessage(submitJson, 'FLUX 3 did not return taskId')
    );
  }

  for (let i = 0; i < 40; i++) {
    await new Promise((r) => setTimeout(r, 3000));

    const queryRes = await fetch(`${baseUrl}/openapi/v2/query`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({ taskId }),
      signal: AbortSignal.timeout(15000),
    });

    if (!queryRes.ok) continue;

    const queryJson = (await queryRes.json()) as {
      status?: string;
      errorCode?: string;
      errorMessage?: string;
      failedReason?: unknown;
      results?: Array<{ url?: string; fileUrl?: string }> | null;
      msg?: string;
    };

    const status = (queryJson.status || '').toUpperCase();
    if (status === 'FAILED') {
      throw new Error(
        extractRunningHubErrorMessage(
          queryJson,
          queryJson.errorMessage || 'FLUX 3 execution failed'
        )
      );
    }

    if (status === 'SUCCESS') {
      const url = queryJson.results?.[0]?.url || queryJson.results?.[0]?.fileUrl;
      if (!url) {
        throw new Error(
          extractRunningHubErrorMessage(queryJson, 'FLUX 3 completed without output URL')
        );
      }
      return { taskId, imageUrl: url };
    }
  }

  throw new Error('انتهت مهلة التوليد (120 ثانية) — تم استرداد النقاط');
}
