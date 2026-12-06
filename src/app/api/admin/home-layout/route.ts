import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { createAdminClient, isAdminEmail } from '@/lib/supabase/admin';

export async function POST(request: Request) {
  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return NextResponse.json({ ok: false, error: 'Unauthorized' }, { status: 401 });
  }
  if (!isAdminEmail(user.email)) {
    return NextResponse.json({ ok: false, error: 'Forbidden' }, { status: 403 });
  }

  const body = (await request.json().catch(() => ({}))) as {
    sections?: Array<{
      section_key: string;
      label_ar?: string;
      sort_order: number;
      is_visible: boolean;
    }>;
    engines?: Array<{
      id: string;
      sort_order?: number;
      show_on_home?: boolean;
    }>;
  };

  const admin = createAdminClient();

  if (Array.isArray(body.sections) && body.sections.length > 0) {
    const payload = body.sections.map((sec, idx) => ({
      section_key: sec.section_key,
      label_ar: sec.label_ar?.trim() || sec.section_key,
      sort_order: Number.isFinite(sec.sort_order) ? Math.floor(sec.sort_order) : idx + 1,
      is_visible: Boolean(sec.is_visible),
      updated_at: new Date().toISOString(),
    }));

    const { error } = await admin
      .from('home_sections_config')
      .upsert(payload, { onConflict: 'section_key' });

    if (error) {
      return NextResponse.json({ ok: false, error: error.message }, { status: 400 });
    }
  }

  if (Array.isArray(body.engines) && body.engines.length > 0) {
    for (const eng of body.engines) {
      if (!eng.id) continue;
      const updates: Record<string, unknown> = {};
      if (typeof eng.sort_order === 'number' && Number.isFinite(eng.sort_order)) {
        updates.sort_order = Math.floor(eng.sort_order);
      }
      if (typeof eng.show_on_home === 'boolean') {
        updates.show_on_home = eng.show_on_home;
      }
      if (Object.keys(updates).length > 0) {
        const { error } = await admin
          .from('ai_engines')
          .update(updates)
          .eq('id', eng.id);
        if (error) {
          return NextResponse.json({ ok: false, error: error.message }, { status: 400 });
        }
      }
    }
  }

  return NextResponse.json({ ok: true });
}
