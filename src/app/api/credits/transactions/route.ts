import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';

const ENGINE_LABELS: Record<string, string> = {
  'flux-3-klein': 'Flux 3 Klein',
  'flux-3': 'Flux 3',
  'nano-banana-pro': 'Nano Banana Pro',
};

function formatTransactionDetails(row: {
  type: string;
  engine_id: string | null;
  metadata: Record<string, unknown> | null;
}): string {
  const meta = row.metadata ?? {};
  const engineName = row.engine_id
    ? ENGINE_LABELS[row.engine_id] ?? row.engine_id
    : null;

  switch (row.type) {
    case 'trial_grant':
      return 'رصيد ترحيبي عند إنشاء الحساب لأول مرة';
    case 'voucher_redemption': {
      const code = typeof meta.code === 'string' ? meta.code : null;
      return code ? `تفعيل كود شحن (${code})` : 'شحن رصيد عبر كود';
    }
    case 'generation_deduction': {
      const res = typeof meta.resolution === 'string' ? meta.resolution : '1K';
      const batch =
        typeof meta.batch_count === 'number' && meta.batch_count > 0
          ? meta.batch_count
          : 1;
      return `${engineName ?? 'توليد صورة'} • ${res} • ×${batch}`;
    }
    case 'generation_refund': {
      const reason =
        typeof meta.reason === 'string' && meta.reason.trim()
          ? meta.reason.trim()
          : 'استرجاع تلقائي لفشل التوليد';
      return engineName ? `${engineName} • ${reason}` : reason;
    }
    case 'admin_adjustment': {
      const reason =
        typeof meta.reason === 'string' && meta.reason.trim()
          ? meta.reason.trim()
          : 'تعديل إداري للرصيد';
      return reason;
    }
    default:
      return 'عملية كريديت';
  }
}

export async function GET(request: Request) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json(
        { ok: false, error: 'يجب تسجيل الدخول أولاً لعرض سجل العمليات' },
        { status: 401 }
      );
    }

    const { searchParams } = new URL(request.url);
    const rawOffset = Number(searchParams.get('offset') ?? 0);
    const rawLimit = Number(searchParams.get('limit') ?? 10);
    const offset = Number.isFinite(rawOffset) ? Math.max(0, Math.floor(rawOffset)) : 0;
    const limit = Number.isFinite(rawLimit)
      ? Math.min(50, Math.max(1, Math.floor(rawLimit)))
      : 10;

    const { data, error, count } = await supabase
      .from('transactions')
      .select(
        'id, type, credits_delta, balance_after, engine_id, metadata, created_at',
        { count: 'exact' }
      )
      .eq('user_id', user.id)
      .order('created_at', { ascending: false })
      .range(offset, offset + limit - 1);

    if (error) {
      return NextResponse.json(
        { ok: false, error: 'تعذر تحميل سجل العمليات' },
        { status: 500 }
      );
    }

    const rows = (data ?? []).map((row) => ({
      id: row.id as string,
      type: row.type as string,
      details: formatTransactionDetails({
        type: String(row.type),
        engine_id: (row.engine_id as string | null) ?? null,
        metadata: (row.metadata as Record<string, unknown> | null) ?? null,
      }),
      creditsDelta: Number(row.credits_delta ?? 0),
      balanceAfter: Number(row.balance_after ?? 0),
      createdAt: String(row.created_at),
    }));

    const totalCount = typeof count === 'number' ? count : offset + rows.length;
    const nextOffset = offset + rows.length;
    const hasMore = nextOffset < totalCount;

    return NextResponse.json({
      ok: true,
      transactions: rows,
      totalCount,
      hasMore,
      nextOffset,
    });
  } catch {
    return NextResponse.json(
      { ok: false, error: 'حدث خطأ أثناء تحميل سجل العمليات' },
      { status: 500 }
    );
  }
}
