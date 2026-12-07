import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { isUserAdmin, loadEconomyConfig } from '@/lib/server/creditEconomy';

export async function GET() {
  try {
    const supabase = await createClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json({ ok: false, error: 'Unauthorized' }, { status: 401 });
    }

    const allowed = await isUserAdmin(user);
    if (!allowed) {
      return NextResponse.json({ ok: false, error: 'Forbidden' }, { status: 403 });
    }

    const admin = createAdminClient();
    const [{ engines, packages, multipliers, dailyPromptLimit }, profilesRes, txRes, vouchersRes] =
      await Promise.all([
        loadEconomyConfig(),
        admin
          .from('profiles')
          .select('*')
          .order('created_at', { ascending: false })
          .limit(500),
        admin
          .from('transactions')
          .select('id, user_id, type, credits_delta, api_cost_usd, revenue_usd, engine_slug, description_ar, created_at')
          .order('created_at', { ascending: false })
          .limit(2000),
        admin
          .from('vouchers')
          .select('*')
          .order('created_at', { ascending: false })
          .limit(300),
      ]);

    const profiles = (profilesRes.data ?? []) as Array<Record<string, unknown>>;
    const transactions = (txRes.data ?? []) as Array<Record<string, unknown>>;
    const vouchers = (vouchersRes.data ?? []) as Array<Record<string, unknown>>;

    // Compute generation counts per user & KPI aggregates
    const genCountByUser = new Map<string, number>();
    let totalRevenueUsd = 0;
    let totalApiCostUsd = 0;

    for (const tx of transactions) {
      totalRevenueUsd += Number(tx.revenue_usd ?? 0);
      totalApiCostUsd += Number(tx.api_cost_usd ?? 0);
      if (tx.type === 'generation_spend' && tx.user_id) {
        const uid = String(tx.user_id);
        genCountByUser.set(uid, (genCountByUser.get(uid) ?? 0) + 1);
      }
    }

    const netProfitUsd = totalRevenueUsd - totalApiCostUsd;
    const netMarginPct =
      totalRevenueUsd > 0 ? (netProfitUsd / totalRevenueUsd) * 100 : 0;

    const profileById = new Map<string, Record<string, unknown>>();
    let totalOutstandingCredits = 0;
    const students = profiles.map((p) => {
      const id = String(p.id);
      profileById.set(id, p);
      const balance = Number(p.credits_balance ?? 0);
      totalOutstandingCredits += balance;
      return {
        id,
        full_name: String(p.full_name ?? ''),
        email: String(p.email ?? ''),
        whatsapp: String(p.whatsapp ?? ''),
        credits_balance: balance,
        role: String(p.role ?? 'student'),
        total_generations: genCountByUser.get(id) ?? 0,
        created_at: String(p.created_at ?? ''),
      };
    });

    const formattedVouchers = vouchers.map((v) => {
      const redeemedById = v.redeemed_by ? String(v.redeemed_by) : null;
      const redeemer = redeemedById ? profileById.get(redeemedById) : null;
      return {
        id: String(v.id),
        code: String(v.code),
        credits_amount: Number(v.credits_amount ?? 0),
        price_paid_usd: Number(v.price_paid_usd ?? 0),
        package_slug: v.package_slug ? String(v.package_slug) : null,
        status: String(v.status ?? 'active'),
        redeemed_by: redeemedById,
        redeemed_by_name: redeemer
          ? String(redeemer.full_name || redeemer.email || '')
          : null,
        redeemed_at: v.redeemed_at ? String(v.redeemed_at) : null,
        created_at: String(v.created_at ?? ''),
      };
    });

    return NextResponse.json({
      ok: true,
      kpis: {
        totalRevenueUsd: Number(totalRevenueUsd.toFixed(2)),
        totalApiCostUsd: Number(totalApiCostUsd.toFixed(4)),
        netProfitUsd: Number(netProfitUsd.toFixed(2)),
        netMarginPct: Number(netMarginPct.toFixed(1)),
        totalStudents: students.length,
        totalOutstandingCredits,
      },
      students,
      vouchers: formattedVouchers,
      engines,
      packages,
      multipliers,
      dailyPromptLimit,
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
