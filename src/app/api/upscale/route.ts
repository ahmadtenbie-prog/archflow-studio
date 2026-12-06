import { NextResponse } from 'next/server';
import type { ExecutionProvider, UpscaleScale } from '@/types/workflow';
import {
  getMockUpscaledImage,
  runRunningHubWorkflow,
} from '@/lib/server/providers';
import { getCreditCostForAction } from '@/lib/ai/billingGuard';

export const maxDuration = 120;

interface UpscaleRequestBody {
  imageUrl?: string;
  provider?: ExecutionProvider;
  scale?: UpscaleScale;
  creativity?: number;
  workflowId?: string;
  prompt?: string;
  structureStrength?: number;
  seed?: number | null;
}

export async function GET() {
  return NextResponse.json({
    ok: true,
    credits: getCreditCostForAction('image_upscale'),
  });
}

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as UpscaleRequestBody;
    const imageUrl = body.imageUrl?.trim() ?? '';
    const requestedProvider: ExecutionProvider = body.provider ?? 'mock';
    const scale: UpscaleScale = body.scale ?? '4x';
    const creativity = typeof body.creativity === 'number' ? body.creativity : 45;

    if (!imageUrl) {
      return NextResponse.json(
        {
          ok: false,
          provider: requestedProvider,
          error: 'An input image URL is required for upscaling',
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
        imageUrl: getMockUpscaledImage(imageUrl),
      });
    }

    if (!/^https?:\/\//i.test(imageUrl) && !imageUrl.startsWith('data:image/')) {
      return NextResponse.json(
        {
          ok: false,
          provider: requestedProvider,
          error:
            'Cloud upscalers require an http(s) URL or uploaded image data URL (relative mock renders require Mock mode)',
        },
        { status: 400 }
      );
    }

    if (requestedProvider === 'fal') {
      const res = await fetch('https://fal.run/fal-ai/clarity-upscaler', {
        method: 'POST',
        headers: {
          Authorization: `Key ${falKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          image_url: imageUrl,
          upscale_factor: scale === '4x' ? 4 : 2,
          creativity: Math.max(0, Math.min(1, creativity / 100)),
          ...(body.prompt?.trim() ? { prompt: body.prompt.trim().slice(0, 2000) } : {}),
          ...(typeof body.structureStrength === 'number'
            ? { resemblance: Math.max(0, Math.min(1, body.structureStrength / 100)) }
            : {}),
          ...(typeof body.seed === 'number' && Number.isFinite(body.seed)
            ? { seed: Math.max(0, Math.floor(body.seed)) }
            : {}),
        }),
      });

      if (!res.ok) {
        const errText = await res.text().catch(() => '');
        return NextResponse.json(
          {
            ok: false,
            provider: 'fal',
            error: `Fal.ai Upscaler error (${res.status}): ${errText.slice(0, 140) || res.statusText}`,
          },
          { status: 502 }
        );
      }

      const json = (await res.json()) as {
        image?: { url?: string };
        images?: Array<{ url?: string }>;
      };
      const outUrl = json.image?.url || json.images?.[0]?.url;

      if (!outUrl) {
        return NextResponse.json(
          { ok: false, provider: 'fal', error: 'Fal.ai did not return an upscaled image URL' },
          { status: 502 }
        );
      }

      return NextResponse.json({
        ok: true,
        mode: 'live',
        provider: 'fal',
        imageUrl: outUrl,
      });
    }

    // RunningHub ComfyUI Upscale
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

    const rhResult = await runRunningHubWorkflow({
      workflowId,
      nodeInfoList: [
        { nodeId: '10', fieldName: 'image', fieldValue: imageUrl },
        {
          nodeId: '11',
          fieldName: 'scale_by',
          fieldValue: scale === '4x' ? '4' : '2',
        },
      ],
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
        provider: 'upscale',
        error: err instanceof Error ? err.message : 'Unexpected server error',
      },
      { status: 500 }
    );
  }
}
