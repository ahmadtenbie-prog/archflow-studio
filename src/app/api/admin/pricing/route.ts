import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { isUserAdmin } from '@/lib/server/creditEconomy';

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
      kind?: 'engine' | 'multipliers' | 'package';
      engine?: {
        slug: string;
        api_cost_usd: number;
        credit_cost: number;
        is_active: boolean;
      };
      multipliers?: {
        '1K': number;
        '2K': number;
        '4K': number;
      };
      pkg?: {
        id?: string;
        slug: string;
        price_usd: number;
        base_credits: number;
        bonus_credits: number;
        is_active: boolean;
      };
    };

    const admin = createAdminClient();

    if (body.kind === 'engine' && body.engine?.slug) {
      const { error } = await admin
        .from('engines')
        .update({
          api_cost_usd: Math.max(0, Number(body.engine.api_cost_usd ?? 0)),
          credit_cost: Math.max(0, Math.trunc(Number(body.engine.credit_cost ?? 0))),
          is_active: Boolean(body.engine.is_active),
          updated_at: new Date().toISOString(),
        })
        .eq('slug', body.engine.slug);

      if (error) {
        return NextResponse.json({ ok: false, error: error.message }, { status: 500 });
      }
      return NextResponse.json({ ok: true });
    }

    if (body.kind === 'multipliers' && body.multipliers) {
      const { error } = await admin.from('credit_economy_settings').upsert(
        {
          id: 1,
          mult_1k: Math.max(0.5, Number(body.multipliers['1K'] ?? 1.0)),
          mult_2k: Math.max(0.5, Number(body.multipliers['2K'] ?? 1.5)),
          mult_4k: Math.max(0.5, Number(body.multipliers['4K'] ?? 2.0)),
          updated_at: new Date().toISOString(),
        },
        { onConflict: 'id' }
      );

      if (error) {
        return NextResponse.json({ ok: false, error: error.message }, { status: 500 });
      }
      return NextResponse.json({ ok: true });
    }

    if (body.kind === 'package' && body.pkg?.slug) {
      const { error } = await admin
        .from('packages')
        .update({
          price_usd: Math.max(0, Number(body.pkg.price_usd ?? 0)),
          base_credits: Math.max(1, Math.trunc(Number(body.pkg.base_credits ?? 1))),
          bonus_credits: Math.max(0, Math.trunc(Number(body.pkg.bonus_credits ?? 0))),
          is_active: Boolean(body.pkg.is_active),
          updated_at: new Date().toISOString(),
        })
        .eq('slug', body.pkg.slug);

      if (error) {
        return NextResponse.json({ ok: false, error: error.message }, { status: 500 });
      }
      return NextResponse.json({ ok: true });
    }

    return NextResponse.json({ ok: false, error: 'Unsupported update kind' }, { status: 400 });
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
