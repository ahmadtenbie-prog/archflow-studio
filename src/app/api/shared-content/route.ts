import { NextResponse } from 'next/server';
import { createAdminClient } from '@/lib/supabase/admin';
import {
  FALLBACK_SERVER_ENGINES,
  toPublicEngine,
  type PublicAiEngine,
  type ServerAiEngine,
} from '@/lib/ai/engines';

export async function GET() {
  let engines: PublicAiEngine[] = FALLBACK_SERVER_ENGINES.map(toPublicEngine);

  try {
    const admin = createAdminClient();
    const { data, error } = await admin
      .from('ai_engines')
      .select(
        'id, name, description, category, credit_cost, preview_image_url, default_prompt, sort_order, show_on_home, is_pinned, is_active'
      )
      .eq('is_active', true)
      .eq('show_on_home', true)
      .order('sort_order', { ascending: true })
      .order('created_at', { ascending: false });

    if (!error && data && data.length > 0) {
      engines = (data as ServerAiEngine[]).map(toPublicEngine);
    }
  } catch {
    // keep fallback engines
  }

  const prompts = engines
    .filter((e) => Boolean(e.default_prompt?.trim()))
    .map((e) => ({
      id: `engine-prompt-${e.id}`,
      engineId: e.id,
      title: e.name,
      description: e.description,
      category: e.category,
      promptText: e.default_prompt as string,
      creditCost: e.credit_cost,
      previewImageUrl: e.preview_image_url,
    }));

  return NextResponse.json({
    ok: true,
    engines,
    prompts,
  });
}
