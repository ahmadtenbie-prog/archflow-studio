import { NextResponse } from 'next/server';
import { createAdminClient } from '@/lib/supabase/admin';
import {
  FALLBACK_SERVER_ENGINES,
  toPublicEngine,
  type ServerAiEngine,
} from '@/lib/ai/engines';

export async function GET() {
  try {
    const admin = createAdminClient();
    const { data, error } = await admin
      .from('ai_engines')
      .select(
        'id, name, description, category, credit_cost, preview_image_url, default_prompt, is_pinned, is_active'
      )
      .eq('is_active', true)
      .order('is_pinned', { ascending: false })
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
