import { NextResponse } from 'next/server';
import { createAdminClient } from '@/lib/supabase/admin';
import {
  DEFAULT_HOME_SECTIONS,
  type HomeSectionConfig,
} from '@/lib/ai/homeLayout';

export async function GET() {
  try {
    const admin = createAdminClient();
    const { data, error } = await admin
      .from('home_sections_config')
      .select('section_key, label_ar, sort_order, is_visible')
      .order('sort_order', { ascending: true });

    if (error || !data || data.length === 0) {
      return NextResponse.json({
        ok: true,
        sections: DEFAULT_HOME_SECTIONS,
      });
    }

    return NextResponse.json({
      ok: true,
      sections: data as HomeSectionConfig[],
    });
  } catch {
    return NextResponse.json({
      ok: true,
      sections: DEFAULT_HOME_SECTIONS,
    });
  }
}
