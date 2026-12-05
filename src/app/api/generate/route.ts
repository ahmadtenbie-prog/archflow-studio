import { NextResponse } from 'next/server';
import type { AspectRatio, ExecutionProvider } from '@/types/workflow';
import {
  getMockGeneratedImage,
  mapAspectRatioToFalSize,
  mapModelToFalEndpoint,
  runRunningHubWorkflow,
} from '@/lib/server/providers';

export const maxDuration = 120;

interface GenerateRequestBody {
  prompt?: string;
  provider?: ExecutionProvider;
  model?: string;
  aspectRatio?: AspectRatio;
  referenceImageUrl?: string | null;
  workflowId?: string;
}

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as GenerateRequestBody;
    const prompt = body.prompt?.trim() ?? '';
    const requestedProvider: ExecutionProvider = body.provider ?? 'mock';
    const model = body.model ?? 'Flux Pro';
    const aspectRatio: AspectRatio = body.aspectRatio ?? '16:9';
    const rawRef = body.referenceImageUrl?.trim() ?? '';
    const refUrl =
      rawRef && (/^https?:\/\//i.test(rawRef) || rawRef.startsWith('data:image/'))
        ? rawRef
        : undefined;

    if (!prompt && !refUrl) {
      return NextResponse.json(
        {
          ok: false,
          provider: requestedProvider,
          error: 'A prompt or reference image URL is required',
        },
        { status: 400 }
      );
    }

    const falKey =
      request.headers.get('x-fal-key')?.trim() || process.env.FAL_KEY?.trim();
    const rhKey =
      request.headers.get('x-runninghub-key')?.trim() ||
      process.env.RUNNINGHUB_API_KEY?.trim();
    const rhBaseUrl =
      request.headers.get('x-runninghub-base-url')?.trim() ||
      process.env.RUNNINGHUB_BASE_URL?.trim();

    // Safe Mock Mode fallback if Mock selected or required key is missing
    if (
      requestedProvider === 'mock' ||
      (requestedProvider === 'fal' && !falKey) ||
      (requestedProvider === 'runninghub' && !rhKey)
    ) {
      await new Promise((r) => setTimeout(r, 1100));
      const missingKey =
        requestedProvider === 'fal'
          ? 'FAL_KEY'
          : requestedProvider === 'runninghub'
          ? 'RUNNINGHUB_API_KEY'
          : null;

      return NextResponse.json({
        ok: true,
        mode: 'mock',
        provider: 'mock',
        fallbackReason: missingKey
          ? `${missingKey} not configured — fell back to Mock Mode`
          : undefined,
        imageUrl: getMockGeneratedImage(prompt),
      });
    }

    if (requestedProvider === 'fal') {
      const endpoint = mapModelToFalEndpoint(model, Boolean(refUrl));
      const payload: Record<string, unknown> = {
        prompt: prompt || 'Modern architectural visualization render',
        image_size: mapAspectRatioToFalSize(aspectRatio),
        num_images: 1,
      };
      if (refUrl) {
        payload.image_url = refUrl;
        payload.strength = 0.75;
      }

      const res = await fetch(`https://fal.run/${endpoint}`, {
        method: 'POST',
        headers: {
          Authorization: `Key ${falKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(payload),
      });

      if (!res.ok) {
        const errText = await res.text().catch(() => '');
        return NextResponse.json(
          {
            ok: false,
            provider: 'fal',
            error: `Fal.ai API error (${res.status}): ${errText.slice(0, 140) || res.statusText}`,
          },
          { status: 502 }
        );
      }

      const json = (await res.json()) as {
        images?: Array<{ url?: string }>;
        image?: { url?: string };
      };
      const imageUrl = json.images?.[0]?.url || json.image?.url;

      if (!imageUrl) {
        return NextResponse.json(
          { ok: false, provider: 'fal', error: 'Fal.ai did not return an image URL' },
          { status: 502 }
        );
      }

      return NextResponse.json({
        ok: true,
        mode: 'live',
        provider: 'fal',
        endpoint,
        imageUrl,
      });
    }

    // RunningHub ComfyUI execution
    const workflowId = body.workflowId?.trim();
    if (!workflowId) {
      return NextResponse.json(
        {
          ok: false,
          provider: 'runninghub',
          error: 'RunningHub Workflow ID is required',
        },
        { status: 400 }
      );
    }

    const nodeInfoList: { nodeId: string; fieldName: string; fieldValue: string }[] = [
      { nodeId: '6', fieldName: 'text', fieldValue: prompt },
    ];
    if (refUrl) {
      nodeInfoList.push({ nodeId: '10', fieldName: 'image', fieldValue: refUrl });
    }

    const rhResult = await runRunningHubWorkflow({
      workflowId,
      nodeInfoList,
      apiKey: rhKey,
      baseUrl: rhBaseUrl,
    });

    return NextResponse.json({
      ok: true,
      mode: 'live',
      provider: 'runninghub',
      taskId: rhResult.taskId,
      imageUrl: rhResult.imageUrl,
    });
  } catch (err) {
    return NextResponse.json(
      {
        ok: false,
        provider: 'generate',
        error: err instanceof Error ? err.message : 'Unexpected server error',
      },
      { status: 500 }
    );
  }
}
