import { NextResponse } from 'next/server';
import { getMockPromptEnhancement } from '@/lib/server/providers';

interface PromptRequestBody {
  prompt?: string;
  provider?: 'mock' | 'openrouter';
  model?: string;
}

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as PromptRequestBody;
    const prompt = body.prompt?.trim() ?? '';
    const requestedProvider = body.provider ?? 'mock';
    const model = body.model?.trim() || 'openai/gpt-4o-mini';

    if (!prompt) {
      return NextResponse.json(
        { ok: false, error: 'Prompt text is required', provider: requestedProvider },
        { status: 400 }
      );
    }

    const openRouterKey =
      request.headers.get('x-openrouter-key')?.trim() ||
      process.env.OPENROUTER_API_KEY?.trim();

    if (requestedProvider === 'mock' || !openRouterKey) {
      await new Promise((r) => setTimeout(r, 900));
      return NextResponse.json({
        ok: true,
        mode: 'mock',
        provider: 'mock',
        fallbackReason:
          requestedProvider === 'openrouter' && !openRouterKey
            ? 'OPENROUTER_API_KEY not configured — fell back to Mock Mode'
            : undefined,
        enhancedText: getMockPromptEnhancement(prompt),
      });
    }

    const res = await fetch('https://openrouter.ai/api/v1/chat/completions', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${openRouterKey}`,
        'Content-Type': 'application/json',
        'HTTP-Referer': 'https://archflow.studio',
        'X-Title': 'ArchFlow Studio',
      },
      body: JSON.stringify({
        model,
        messages: [
          {
            role: 'system',
            content:
              'You are a senior architectural visualization director. Expand the user prompt into a concise, vivid, photorealistic architectural render prompt specifying materials, natural/artificial lighting, lens focal length, and atmosphere. Output only the enhanced prompt text.',
          },
          { role: 'user', content: prompt },
        ],
        max_tokens: 220,
        temperature: 0.7,
      }),
    });

    if (!res.ok) {
      const errText = await res.text().catch(() => '');
      return NextResponse.json(
        {
          ok: false,
          provider: 'openrouter',
          error: `OpenRouter API error (${res.status}): ${errText.slice(0, 140) || res.statusText}`,
        },
        { status: 502 }
      );
    }

    const json = (await res.json()) as {
      choices?: Array<{ message?: { content?: string } }>;
    };

    const enhancedText = json.choices?.[0]?.message?.content?.trim();
    if (!enhancedText) {
      return NextResponse.json(
        {
          ok: false,
          provider: 'openrouter',
          error: 'OpenRouter returned an empty completion',
        },
        { status: 502 }
      );
    }

    return NextResponse.json({
      ok: true,
      mode: 'live',
      provider: 'openrouter',
      model,
      enhancedText,
    });
  } catch (err) {
    return NextResponse.json(
      {
        ok: false,
        provider: 'openrouter',
        error: err instanceof Error ? err.message : 'Unexpected server error',
      },
      { status: 500 }
    );
  }
}
