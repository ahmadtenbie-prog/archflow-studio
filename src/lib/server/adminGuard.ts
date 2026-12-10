import { NextResponse } from 'next/server';
import type { SupabaseClient } from '@supabase/supabase-js';
import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';

export type AdminGuardResult =
  | {
      ok: true;
      supabase: SupabaseClient;
      admin: SupabaseClient;
      userId: string;
      email: string;
    }
  | {
      ok: false;
      response: NextResponse;
    };

export async function requireAdmin(): Promise<AdminGuardResult> {
  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return {
      ok: false,
      response: NextResponse.json(
        { ok: false, error: 'يجب تسجيل الدخول أولاً' },
        { status: 401 }
      ),
    };
  }

  const { data: profile } = await supabase
    .from('profiles')
    .select('id, email, role, is_suspended')
    .eq('id', user.id)
    .maybeSingle();

  if (!profile || profile.is_suspended || profile.role !== 'admin') {
    return {
      ok: false,
      response: NextResponse.json(
        { ok: false, error: 'صلاحيات الإدارة مطلوبة للوصول إلى هذا المورد' },
        { status: 403 }
      ),
    };
  }

  return {
    ok: true,
    supabase,
    admin: createAdminClient(),
    userId: user.id,
    email: profile.email || user.email || '',
  };
}
