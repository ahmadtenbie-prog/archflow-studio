import { NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/server/adminGuard';

type AdminPeriod = 'today' | '7d' | '30d' | 'all';

const CANONICAL_ENGINES: Array<{
  id: 'flux-3-klein' | 'flux-3' | 'nano-banana-pro';
  name: string;
}> = [
  { id: 'flux-3-klein', name: 'Flux 3 Klein' },
  { id: 'flux-3', name: 'Flux 3' },
  { id: 'nano-banana-pro', name: 'Nano Banana Pro' },
];

function computePeriodStartIso(period: AdminPeriod): string | null {
  const now = new Date();
  if (period === 'today') {
    const start = new Date(now);
    start.setUTCHours(0, 0, 0, 0);
    return start.toISOString();
  }
  if (period === '7d') {
    return new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000).toISOString();
  }
  if (period === '30d') {
    return new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000).toISOString();
  }
  return null;
}

export async function GET(request: Request) {
  const guard = await requireAdmin();
  if (!guard.ok) return guard.response;

  try {
    const { searchParams } = new URL(request.url);
    const rawPeriod = searchParams.get('period') ?? '30d';
    const period: AdminPeriod =
      rawPeriod === 'today' ||
      rawPeriod === '7d' ||
      rawPeriod === '30d' ||
      rawPeriod === 'all'
        ? rawPeriod
        : '30d';

    const sinceIso = computePeriodStartIso(period);

    const profilesQuery = guard.admin
      .from('profiles')
      .select('role, credits_balance, created_at');

    let txQuery = guard.admin
      .from('transactions')
      .select('type, credits_delta, api_cost_usd, revenue_amount, engine_id, created_at');

    if (sinceIso) {
      txQuery = txQuery.gte('created_at', sinceIso);
    }

    const [{ data: profiles, error: profErr }, { data: transactions, error: txErr }] =
      await Promise.all([profilesQuery, txQuery]);

    if (profErr || txErr) {
      return NextResponse.json(
        { ok: false, error: 'تعذر تحميل مؤشرات لوحة الإدارة' },
        { status: 500 }
      );
    }

    const profileList = profiles ?? [];
    const totalUsers = profileList.length;
    const newUsersInPeriod = sinceIso
      ? profileList.filter((p) => String(p.created_at) >= sinceIso).length
      : totalUsers;
    const totalUnspentCreditsLiability = profileList
      .filter((p) => p.role !== 'admin')
      .reduce((sum, p) => sum + Math.max(0, Number(p.credits_balance ?? 0)), 0);

    let revenueUsd = 0;
    let apiCostUsd = 0;

    const engineMap = new Map<
      string,
      { id: 'flux-3-klein' | 'flux-3' | 'nano-banana-pro'; name: string; generations: number; creditsSpent: number; apiCostUsd: number }
    >();
    for (const eng of CANONICAL_ENGINES) {
      engineMap.set(eng.id, {
        id: eng.id,
        name: eng.name,
        generations: 0,
        creditsSpent: 0,
        apiCostUsd: 0,
      });
    }

    for (const tx of transactions ?? []) {
      const type = String(tx.type);
      const rev = Number(tx.revenue_amount ?? 0);
      const apiCost = Number(tx.api_cost_usd ?? 0);
      const delta = Number(tx.credits_delta ?? 0);

      if (type === 'voucher_redemption') {
        revenueUsd += rev;
      }

      if (type === 'generation_deduction' || type === 'generation_refund') {
        apiCostUsd += apiCost;

        const engId = typeof tx.engine_id === 'string' ? tx.engine_id : null;
        if (engId && engineMap.has(engId)) {
          const entry = engineMap.get(engId)!;
          entry.generations += type === 'generation_deduction' ? 1 : -1;
          entry.creditsSpent += -delta;
          entry.apiCostUsd += apiCost;
        }
      }
    }

    revenueUsd = Number(Math.max(0, revenueUsd).toFixed(2));
    apiCostUsd = Number(Math.max(0, apiCostUsd).toFixed(4));
    const netProfitUsd = Number((revenueUsd - apiCostUsd).toFixed(2));
    const profitMarginPct =
      revenueUsd > 0 ? Number(((netProfitUsd / revenueUsd) * 100).toFixed(1)) : 0;

    const engines = Array.from(engineMap.values()).map((e) => ({
      ...e,
      generations: Math.max(0, e.generations),
      creditsSpent: Math.max(0, e.creditsSpent),
      apiCostUsd: Number(Math.max(0, e.apiCostUsd).toFixed(4)),
    }));

    return NextResponse.json({
      ok: true,
      period,
      revenueUsd,
      apiCostUsd,
      netProfitUsd,
      profitMarginPct,
      totalUsers,
      newUsersInPeriod,
      totalUnspentCreditsLiability,
      engines,
    });
  } catch {
    return NextResponse.json(
      { ok: false, error: 'حدث خطأ أثناء تحميل الإحصائيات' },
      { status: 500 }
    );
  }
}
