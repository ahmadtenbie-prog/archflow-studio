import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { createAdminClient, isAdminEmail } from '@/lib/supabase/admin';
import { loadEconomyConfig } from '@/lib/server/creditEconomy';
import type { TransactionRecord } from '@/lib/credits/economy';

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
    const emailIsAdmin = isAdminEmail(user.email);
    const metaFullName =
      (user.user_metadata?.full_name as string | undefined)?.trim() ?? '';
    const metaWhatsapp =
      (user.user_metadata?.whatsapp as string | undefined)?.trim() || null;

    // Fetch existing profile (or create if missing)
    const { data: existingProfile } = await admin
      .from('profiles')
      .select('*')
      .eq('id', user.id)
      .maybeSingle();

    let profile = existingProfile as Record<string, unknown> | null;

    if (!profile) {
      const insertPayload: Record<string, unknown> = {
        id: user.id,
        email: user.email ?? '',
        full_name: metaFullName || user.email?.split('@')[0] || 'Student',
        role: emailIsAdmin ? 'admin' : 'student',
      };
      if (metaWhatsapp) {
        insertPayload.whatsapp = metaWhatsapp;
      }
      const { data: created } = await admin
        .from('profiles')
        .upsert(insertPayload, { onConflict: 'id' })
        .select('*')
        .maybeSingle();
      profile = (created as Record<string, unknown> | null) ?? null;
    } else if (emailIsAdmin && profile.role !== 'admin') {
      await admin
        .from('profiles')
        .update({ role: 'admin' })
        .eq('id', user.id);
      profile.role = 'admin';
    }

    const isAdmin = emailIsAdmin || profile?.role === 'admin';

    // Load economy config (engines, active packages, resolution multipliers, daily prompt limit)
    const { engines, packages, multipliers, dailyPromptLimit } =
      await loadEconomyConfig();

    // Determine balance: prefer profiles.credits_balance when column exists, fallback to wallets
    let availableCredits = 0;
    let reservedCredits = 0;
    let expiresAt: string | null = null;

    if (profile && typeof profile.credits_balance === 'number') {
      availableCredits = profile.credits_balance;
    } else {
      const { data: wallet } = await admin
        .from('wallets')
        .select('available_credits, reserved_credits, expires_at')
        .eq('user_id', user.id)
        .maybeSingle();
      availableCredits = wallet?.available_credits ?? 0;
      reservedCredits = wallet?.reserved_credits ?? 0;
      expiresAt = wallet?.expires_at ?? null;
    }

    // Daily free prompt uses (auto-reset if last_prompt_reset < today)
    const today = new Date().toISOString().slice(0, 10);
    let dailyPromptUses = 0;
    if (profile && typeof profile.daily_prompt_uses === 'number') {
      const lastReset = String(profile.last_prompt_reset ?? '');
      if (lastReset && lastReset < today) {
        dailyPromptUses = 0;
        await admin
          .from('profiles')
          .update({ daily_prompt_uses: 0, last_prompt_reset: today })
          .eq('id', user.id);
      } else {
        dailyPromptUses = profile.daily_prompt_uses;
      }
    }
    const remainingPromptUses = Math.max(0, dailyPromptLimit - dailyPromptUses);

    // Load recent transactions (prefer new transactions table, fallback to credit_ledger)
    let transactions: TransactionRecord[] = [];
    const { data: txData, error: txErr } = await admin
      .from('transactions')
      .select(
        'id, type, credits_delta, api_cost_usd, revenue_usd, engine_slug, description_ar, created_at'
      )
      .eq('user_id', user.id)
      .order('created_at', { ascending: false })
      .limit(30);

    if (!txErr && Array.isArray(txData)) {
      transactions = txData.map((t) => ({
        id: String(t.id),
        type: String(t.type),
        credits_delta: Number(t.credits_delta ?? 0),
        api_cost_usd: Number(t.api_cost_usd ?? 0),
        revenue_usd: Number(t.revenue_usd ?? 0),
        engine_slug: t.engine_slug ? String(t.engine_slug) : null,
        description_ar: String(t.description_ar ?? ''),
        created_at: String(t.created_at),
      }));
    } else {
      const { data: legacyLedger } = await admin
        .from('credit_ledger')
        .select('id, type, amount, balance_after, created_at')
        .eq('user_id', user.id)
        .order('created_at', { ascending: false })
        .limit(20);
      if (Array.isArray(legacyLedger)) {
        transactions = legacyLedger.map((l) => ({
          id: String(l.id),
          type: String(l.type),
          credits_delta: Number(l.amount ?? 0),
          description_ar: String(l.type),
          created_at: String(l.created_at),
        }));
      }
    }

    return NextResponse.json({
      ok: true,
      user: {
        id: user.id,
        email: user.email ?? '',
        fullName:
          (typeof profile?.full_name === 'string' && profile.full_name.trim()) ||
          metaFullName ||
          user.email?.split('@')[0] ||
          'Student',
        whatsapp:
          (typeof profile?.whatsapp === 'string' && profile.whatsapp.trim()) ||
          metaWhatsapp ||
          '',
      },
      available_credits: availableCredits,
      reserved_credits: reservedCredits,
      expires_at: expiresAt,
      is_admin: isAdmin,
      daily_prompt_uses: dailyPromptUses,
      daily_prompt_limit: dailyPromptLimit,
      remaining_prompt_uses: remainingPromptUses,
      transactions,
      ledger: transactions.map((t) => ({
        id: t.id,
        type: t.type,
        amount: t.credits_delta,
        balance_after: availableCredits,
        created_at: t.created_at,
      })),
      engines: engines.filter((e) => e.is_active),
      packages: packages.filter((p) => p.is_active),
      multipliers,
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
