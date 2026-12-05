import crypto from 'node:crypto';
import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { createAdminClient, isAdminEmail } from '@/lib/supabase/admin';

export async function POST(request: Request) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json(
        { ok: false, error: 'Unauthorized' },
        { status: 401 }
      );
    }

    if (!isAdminEmail(user.email)) {
      return NextResponse.json(
        { ok: false, error: 'Forbidden: Admin access only' },
        { status: 403 }
      );
    }

    const body = (await request.json().catch(() => ({}))) as {
      userId?: string;
      amount?: number;
    };

    const userId = body.userId?.trim();
    const amount = Math.floor(Number(body.amount ?? 0));

    if (!userId) {
      return NextResponse.json(
        { ok: false, error: 'userId is required' },
        { status: 400 }
      );
    }

    if (!Number.isFinite(amount) || amount <= 0) {
      return NextResponse.json(
        { ok: false, error: 'amount must be a positive integer' },
        { status: 400 }
      );
    }

    const admin = createAdminClient();

    const { data: existingWallet, error: fetchError } = await admin
      .from('wallets')
      .select('available_credits')
      .eq('user_id', userId)
      .maybeSingle();

    if (fetchError) {
      return NextResponse.json(
        { ok: false, error: fetchError.message },
        { status: 500 }
      );
    }

    const nextBalance = (existingWallet?.available_credits ?? 0) + amount;

    const { error: upsertError } = await admin.from('wallets').upsert(
      {
        user_id: userId,
        available_credits: nextBalance,
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'user_id' }
    );

    if (upsertError) {
      return NextResponse.json(
        { ok: false, error: upsertError.message },
        { status: 500 }
      );
    }

    const { error: ledgerError } = await admin.from('credit_ledger').insert({
      user_id: userId,
      type: 'admin_grant',
      amount,
      balance_after: nextBalance,
      idempotency_key: `admin-grant:${crypto.randomUUID()}`,
    });

    if (ledgerError) {
      return NextResponse.json(
        { ok: false, error: ledgerError.message },
        { status: 500 }
      );
    }

    return NextResponse.json({
      ok: true,
      userId,
      available_credits: nextBalance,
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
