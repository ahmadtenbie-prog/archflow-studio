import { NextResponse } from 'next/server';
import { createAdminClient } from '@/lib/supabase/admin';
import {
  FALLBACK_SERVER_ENGINES,
  toPublicEngine,
  type ServerAiEngine,
} from '@/lib/ai/engines';

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const homeOnly = searchParams.get('home') === '1';

    const admin = createAdminClient();
    let query = admin
      .from('ai_engines')
      .select(
        'id, name, description, category, mode, credit_cost, preview_image_url, default_prompt, sort_order, show_on_home, is_pinned, is_active'
      )
      .eq('is_active', true);

    if (homeOnly) {
      query = query.eq('show_on_home', true);
    }

    const { data, error } = await query
      .order('sort_order', { ascending: true })
      .order('created_at', { ascending: false });

    if (error || !data || data.length === 0) {
      return NextResponse.json({
        ok: true,
        engines: FALLBACK_SERVER_ENGINES.map(toPublicEngine),
      });
    }

    return NextResponse.json({
      ok: true,
      engines: (data as ServerAiEngine[]).map(toPublicEngine),
    });
  } catch {
    return NextResponse.json({
      ok: true,
      engines: FALLBACK_SERVER_ENGINES.map(toPublicEngine),
    });
  }
}
