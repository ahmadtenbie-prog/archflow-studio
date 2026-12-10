import { NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/server/adminGuard';

function getTodayDamascusDate(): string {
  try {
    return new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Damascus',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(new Date());
  } catch {
    return new Date().toISOString().slice(0, 10);
  }
}

export async function GET(request: Request) {
  const guard = await requireAdmin();
  if (!guard.ok) return guard.response;

  try {
    const { searchParams } = new URL(request.url);
    const q = (searchParams.get('q') ?? '').trim().toLowerCase();

    const { data, error } = await guard.admin
      .from('profiles')
      .select(
        'id, full_name, email, role, credits_balance, prompt_extractor_count, prompt_extractor_reset_date, is_suspended, created_at'
      )
      .order('created_at', { ascending: false })
      .limit(300);

    if (error) {
      return NextResponse.json(
        { ok: false, error: 'تعذر تحميل قائمة المستخدمين' },
        { status: 500 }
      );
    }

    const todayDamascus = getTodayDamascusDate();
    const mapped = (data ?? []).map((row) => {
      const resetDate = row.prompt_extractor_reset_date
        ? String(row.prompt_extractor_reset_date)
        : '';
      const effectiveUsed =
        resetDate && resetDate < todayDamascus
          ? 0
          : Math.max(0, Number(row.prompt_extractor_count ?? 0));

      return {
        id: String(row.id),
        fullName: String(row.full_name ?? '').trim() || String(row.email ?? '').split('@')[0],
        email: String(row.email ?? ''),
        role: row.role === 'admin' ? 'admin' : 'student',
        creditsBalance: Math.max(0, Number(row.credits_balance ?? 0)),
        promptExtractorUsed: effectiveUsed,
        promptExtractorLimit: 15,
        isSuspended: Boolean(row.is_suspended),
        createdAt: String(row.created_at),
      };
    });

    const filtered = q
      ? mapped.filter(
          (u) =>
            u.fullName.toLowerCase().includes(q) ||
            u.email.toLowerCase().includes(q)
        )
      : mapped;

    return NextResponse.json({ ok: true, users: filtered });
  } catch {
    return NextResponse.json(
      { ok: false, error: 'حدث خطأ أثناء تحميل المستخدمين' },
      { status: 500 }
    );
  }
}

export async function PATCH(request: Request) {
  const guard = await requireAdmin();
  if (!guard.ok) return guard.response;

  try {
    const body = (await request.json().catch(() => ({}))) as {
      action?: 'adjust_credits' | 'toggle_suspend';
      userId?: string;
      delta?: number;
      reason?: string;
      isSuspended?: boolean;
    };

    const userId = (body.userId ?? '').trim();
    if (!userId) {
      return NextResponse.json(
        { ok: false, error: 'معرّف المستخدم مطلوب' },
        { status: 400 }
      );
    }

    if (body.action === 'adjust_credits') {
      const delta = Math.trunc(Number(body.delta ?? 0));
      const reason = (body.reason ?? '').trim();

      if (!Number.isFinite(delta) || delta === 0) {
        return NextResponse.json(
          { ok: false, error: 'يرجى إدخال قيمة كريديت صالحة غير صفرية' },
          { status: 400 }
        );
      }
      if (reason.length < 3) {
        return NextResponse.json(
          { ok: false, error: 'سبب التعديل إلزامي (3 أحرف على الأقل)' },
          { status: 400 }
        );
      }

      // Use authenticated admin's supabase client so auth.uid() is logged in audit metadata
      const { data, error } = await guard.supabase.rpc('admin_adjust_credits', {
        p_user_id: userId,
        p_delta: delta,
        p_reason: reason,
      });

      const res = (data ?? null) as {
        ok?: boolean;
        error_code?: string;
        applied_delta?: number;
        balance_after?: number;
      } | null;

      if (error || !res?.ok) {
        return NextResponse.json(
          {
            ok: false,
            errorCode: res?.error_code ?? 'ADJUST_FAILED',
            error:
              res?.error_code === 'NO_BALANCE_CHANGE'
                ? 'الرصيد الحالي يساوي 0 بالفعل ولا يمكن الخصم أكثر'
                : 'تعذر تعديل رصيد المستخدم',
          },
          { status: 400 }
        );
      }

      return NextResponse.json({
        ok: true,
        appliedDelta: res.applied_delta ?? delta,
        balanceAfter: res.balance_after ?? 0,
      });
    }

    if (body.action === 'toggle_suspend') {
      if (userId === guard.userId) {
        return NextResponse.json(
          { ok: false, error: 'لا يمكنك تعليق حسابك الإداري الخاص' },
          { status: 400 }
        );
      }

      const nextSuspended = Boolean(body.isSuspended);
      const { data, error } = await guard.admin
        .from('profiles')
        .update({ is_suspended: nextSuspended })
        .eq('id', userId)
        .select('id, is_suspended')
        .maybeSingle();

      if (error || !data) {
        return NextResponse.json(
          { ok: false, error: 'تعذر تحديث حالة الحساب' },
          { status: 500 }
        );
      }

      return NextResponse.json({
        ok: true,
        userId: data.id,
        isSuspended: Boolean(data.is_suspended),
      });
    }

    return NextResponse.json(
      { ok: false, error: 'إجراء غير معروف' },
      { status: 400 }
    );
  } catch {
    return NextResponse.json(
      { ok: false, error: 'حدث خطأ أثناء تنفيذ الإجراء الإداري' },
      { status: 500 }
    );
  }
}
