import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { createAdminClient, isAdminEmail } from '@/lib/supabase/admin';

export async function GET() {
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

    const admin = createAdminClient();
    const isAdmin = isAdminEmail(user.email);

    // Ensure profile & wallet rows exist even for pre-existing auth users
    await admin.from('profiles').upsert(
      {
        id: user.id,
        email: user.email ?? '',
        full_name:
          (user.user_metadata?.full_name as string | undefined) ?? '',
        role: isAdmin ? 'admin' : 'student',
      },
      { onConflict: 'id' }
    );

    await admin.from('wallets').upsert(
      {
        user_id: user.id,
      },
      { onConflict: 'user_id', ignoreDuplicates: true }
    );

    const [{ data: wallet }, { data: ledger }] = await Promise.all([
      admin
        .from('wallets')
        .select('available_credits, reserved_credits, expires_at, updated_at')
        .eq('user_id', user.id)
        .single(),
      admin
        .from('credit_ledger')
        .select('id, type, amount, balance_after, created_at')
        .eq('user_id', user.id)
        .order('created_at', { ascending: false })
        .limit(20),
    ]);

    return NextResponse.json({
      ok: true,
      user: {
        id: user.id,
        email: user.email ?? '',
        fullName:
          (user.user_metadata?.full_name as string | undefined) ??
          user.email?.split('@')[0] ??
          'Student',
      },
      available_credits: wallet?.available_credits ?? 0,
      reserved_credits: wallet?.reserved_credits ?? 0,
      expires_at: wallet?.expires_at ?? null,
      is_admin: isAdmin,
      ledger: ledger ?? [],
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
