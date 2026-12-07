import crypto from 'node:crypto';
import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { isUserAdmin } from '@/lib/server/creditEconomy';

const PREFIX_MAP: Record<string, string> = {
  starter: 'AF-STR',
  pro: 'AF-PRO',
  studio: 'AF-STD',
  custom: 'AF-CST',
};

function generateVoucherCode(packageSlug: string): string {
  const prefix = PREFIX_MAP[packageSlug] ?? 'AF-CST';
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const bytes = crypto.randomBytes(6);
  let suffix = '';
  for (let i = 0; i < 6; i++) {
    suffix += chars[bytes[i] % chars.length];
  }
  return `${prefix}-${suffix}`;
}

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
      count?: number;
      packageSlug?: string;
      creditsAmount?: number;
      pricePaidUsd?: number;
    };

    const count = Math.min(50, Math.max(1, Math.trunc(Number(body.count ?? 1))));
    const packageSlug = (body.packageSlug ?? 'custom').trim().toLowerCase();
    const creditsAmount = Math.max(1, Math.trunc(Number(body.creditsAmount ?? 0)));
    const pricePaidUsd = Math.max(0, Number(body.pricePaidUsd ?? 0));

    if (!creditsAmount) {
      return NextResponse.json(
        { ok: false, error: 'يرجى تحديد عدد الكريديت لكل كود' },
        { status: 400 }
      );
    }

    const rows = Array.from({ length: count }, () => ({
      code: generateVoucherCode(packageSlug),
      credits_amount: creditsAmount,
      price_paid_usd: pricePaidUsd,
      package_slug: packageSlug === 'custom' ? null : packageSlug,
      status: 'active',
    }));

    const admin = createAdminClient();
    const { data, error } = await admin
      .from('vouchers')
      .insert(rows)
      .select('*');

    if (error) {
      return NextResponse.json(
        { ok: false, error: error.message || 'تعذر توليد الأكواد' },
        { status: 500 }
      );
    }

    return NextResponse.json({
      ok: true,
      vouchers: data ?? [],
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

export async function PATCH(request: Request) {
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
      id?: string;
      status?: 'active' | 'disabled';
    };

    if (!body.id || !body.status || !['active', 'disabled'].includes(body.status)) {
      return NextResponse.json({ ok: false, error: 'Invalid request' }, { status: 400 });
    }

    const admin = createAdminClient();
    const { error } = await admin
      .from('vouchers')
      .update({ status: body.status })
      .eq('id', body.id)
      .neq('status', 'redeemed');

    if (error) {
      return NextResponse.json({ ok: false, error: error.message }, { status: 500 });
    }

    return NextResponse.json({ ok: true });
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
