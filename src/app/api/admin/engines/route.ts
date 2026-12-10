import { NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/server/adminGuard';

const CREDIT_VALUE_USD = 0.01;

export async function GET() {
  const guard = await requireAdmin();
  if (!guard.ok) return guard.response;

  try {
    const [{ data: engineRows, error: eErr }, { data: multRows, error: mErr }] =
      await Promise.all([
        guard.admin
          .from('engines')
          .select('id, display_name, credit_cost, api_cost_usd, is_active, sort_order')
          .order('sort_order', { ascending: true }),
        guard.admin
          .from('resolution_multipliers')
          .select('resolution, multiplier'),
      ]);

    if (eErr || mErr) {
      return NextResponse.json(
        { ok: false, error: 'تعذر تحميل إعدادات المحركات والمضاعفات' },
        { status: 500 }
      );
    }

    const engines = (engineRows ?? []).map((row) => ({
      id: String(row.id) as 'flux-3-klein' | 'flux-3' | 'nano-banana-pro',
      displayName: String(row.display_name),
      creditCost: Math.max(1, Number(row.credit_cost ?? 1)),
      apiCostUsd: Math.max(0, Number(row.api_cost_usd ?? 0)),
      isActive: Boolean(row.is_active),
    }));

    const multipliers: Record<'1K' | '2K' | '4K', number> = {
      '1K': 1.0,
      '2K': 1.5,
      '4K': 2.0,
    };
    for (const row of multRows ?? []) {
      const res = String(row.resolution);
      if (res === '1K' || res === '2K' || res === '4K') {
        multipliers[res] = Number(row.multiplier ?? multipliers[res]);
      }
    }

    return NextResponse.json({ ok: true, engines, multipliers });
  } catch {
    return NextResponse.json(
      { ok: false, error: 'حدث خطأ أثناء تحميل المحركات' },
      { status: 500 }
    );
  }
}

export async function PATCH(request: Request) {
  const guard = await requireAdmin();
  if (!guard.ok) return guard.response;

  try {
    const body = (await request.json().catch(() => ({}))) as {
      type?: 'engine' | 'multipliers';
      id?: string;
      creditCost?: number;
      apiCostUsd?: number;
      isActive?: boolean;
      multipliers?: Partial<Record<'1K' | '2K' | '4K', number>>;
    };

    if (body.type === 'engine') {
      const id = (body.id ?? '').trim();
      const creditCost = Math.floor(Number(body.creditCost ?? 0));
      const apiCostUsd = Number(body.apiCostUsd ?? 0);
      const isActive = Boolean(body.isActive);

      if (!id || !Number.isFinite(creditCost) || creditCost < 1) {
        return NextResponse.json(
          { ok: false, error: 'يجب أن تكون تكلفة المحرك 1 كريديت على الأقل' },
          { status: 400 }
        );
      }

      if (!Number.isFinite(apiCostUsd) || apiCostUsd < 0) {
        return NextResponse.json(
          { ok: false, error: 'تكلفة API يجب أن تكون قيمة صالحة غير سالبة' },
          { status: 400 }
        );
      }

      // Enforce 1 Credit = $0.01 API cost safety rule (never price below API cost)
      const minSafeCredits = Math.max(1, Math.ceil(apiCostUsd / CREDIT_VALUE_USD));
      if (creditCost * CREDIT_VALUE_USD + 1e-9 < apiCostUsd) {
        return NextResponse.json(
          {
            ok: false,
            error: `قاعدة الأمان (1 كريديت = $0.01): يجب ألا تقل تكلفة المحرك عن ${minSafeCredits} كريديت لتغطية تكلفة API ($${apiCostUsd.toFixed(4)})`,
          },
          { status: 400 }
        );
      }

      const { data, error } = await guard.admin
        .from('engines')
        .update({
          credit_cost: creditCost,
          api_cost_usd: Number(apiCostUsd.toFixed(4)),
          is_active: isActive,
        })
        .eq('id', id)
        .select('id, display_name, credit_cost, api_cost_usd, is_active')
        .maybeSingle();

      if (error || !data) {
        return NextResponse.json(
          { ok: false, error: 'تعذر تحديث إعدادات المحرك' },
          { status: 500 }
        );
      }

      return NextResponse.json({
        ok: true,
        engine: {
          id: String(data.id),
          displayName: String(data.display_name),
          creditCost: Number(data.credit_cost),
          apiCostUsd: Number(data.api_cost_usd),
          isActive: Boolean(data.is_active),
        },
      });
    }

    if (body.type === 'multipliers' && body.multipliers) {
      const keys: Array<'1K' | '2K' | '4K'> = ['1K', '2K', '4K'];
      const rows = keys.map((res) => {
        const val = Number(body.multipliers?.[res]);
        if (!Number.isFinite(val) || val < 0.5 || val > 5) {
          throw new Error(`قيمة مضاعف الدقة ${res} يجب أن تكون بين 0.5 و 5.0`);
        }
        return { resolution: res, multiplier: Number(val.toFixed(2)) };
      });

      const { error } = await guard.admin
        .from('resolution_multipliers')
        .upsert(rows, { onConflict: 'resolution' });

      if (error) {
        return NextResponse.json(
          { ok: false, error: 'تعذر حفظ مضاعفات الدقة' },
          { status: 500 }
        );
      }

      return NextResponse.json({ ok: true, multipliers: body.multipliers });
    }

    return NextResponse.json(
      { ok: false, error: 'نوع التحديث غير مدعوم' },
      { status: 400 }
    );
  } catch (err) {
    return NextResponse.json(
      {
        ok: false,
        error: err instanceof Error ? err.message : 'حدث خطأ أثناء الحفظ',
      },
      { status: 400 }
    );
  }
}
