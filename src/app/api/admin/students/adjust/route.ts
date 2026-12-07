import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { isUserAdmin } from '@/lib/server/creditEconomy';

export async function POST(request: Request) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json({ ok: false, error: 'Unauthorized' }, { status: 401 });
    }
    if (!(await isUserAdmin(user))) {
      return NextResponse.json({ ok: false, error: 'Forbidden' }, { status: 403 });
    }

    const body = (await request.json().catch(() => ({}))) as {
      userId?: string;
      delta?: number;
      reason?: string;
    };

    const userId = body.userId?.trim();
    const delta = Math.trunc(Number(body.delta ?? 0));
    const reason =
      body.reason?.trim() || (delta > 0 ? 'إضافة رصيد من الإدارة' : 'خصم رصيد من الإدارة');

    if (!userId || !Number.isFinite(delta) || delta === 0) {
      return NextResponse.json(
        { ok: false, error: 'يرجى تحديد الطالب وقيمة التعديل (موجبة أو سالبة)' },
        { status: 400 }
      );
    }

    const admin = createAdminClient();
    const { data, error } = await admin.rpc('admin_adjust_credits', {
      p_user_id: userId,
      p_credits_delta: delta,
      p_reason: reason,
    });

    if (error) {
      return NextResponse.json(
        { ok: false, error: error.message || 'تعذر تعديل الرصيد' },
        { status: 500 }
      );
    }

    return NextResponse.json({
      ok: true,
      newBalance: Number(data ?? 0),
    });
  } catch (err) {
    return NextResponse.json(
      {
        ok: false,
        error: err instanceof Error ? err.message : 'Unexpected server error',
      },
      { status: 500 }
    );
  }
}
