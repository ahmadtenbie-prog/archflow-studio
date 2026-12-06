import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { createAdminClient, isAdminEmail } from '@/lib/supabase/admin';

async function requireAdmin() {
  const supabase = await createClient();
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();
  if (error || !user) {
    return { error: NextResponse.json({ ok: false, error: 'Unauthorized' }, { status: 401 }) };
  }
  if (!isAdminEmail(user.email)) {
    return { error: NextResponse.json({ ok: false, error: 'Forbidden' }, { status: 403 }) };
  }
  return { user };
}

export async function GET() {
  const auth = await requireAdmin();
  if ('error' in auth) return auth.error;

  try {
    const admin = createAdminClient();
    const { data } = await admin
      .from('vision_prompt_settings')
      .select('daily_free_limit, credit_cost')
      .eq('id', 1)
      .maybeSingle();

    return NextResponse.json({
      ok: true,
      daily_free_limit: Number(data?.daily_free_limit ?? 15),
      credit_cost: Number(data?.credit_cost ?? 0),
    });
  } catch {
    return NextResponse.json({ ok: true, daily_free_limit: 15, credit_cost: 0 });
  }
}

export async function POST(request: Request) {
  const auth = await requireAdmin();
  if ('error' in auth) return auth.error;

  const body = (await request.json().catch(() => ({}))) as {
    daily_free_limit?: number;
    credit_cost?: number;
  };

  const dailyFreeLimit = Math.max(0, Math.floor(Number(body.daily_free_limit ?? 15)));
  const creditCost = Math.max(0, Math.floor(Number(body.credit_cost ?? 0)));

  const admin = createAdminClient();
  const { error } = await admin.from('vision_prompt_settings').upsert(
    {
      id: 1,
      daily_free_limit: dailyFreeLimit,
      credit_cost: creditCost,
      updated_at: new Date().toISOString(),
    },
    { onConflict: 'id' }
  );

  if (error) {
    return NextResponse.json({ ok: false, error: error.message }, { status: 400 });
  }

  return NextResponse.json({
    ok: true,
    daily_free_limit: dailyFreeLimit,
    credit_cost: creditCost,
  });
}
