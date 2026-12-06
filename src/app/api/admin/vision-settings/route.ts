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
      .select('*')
      .eq('id', 1)
      .maybeSingle();

    const row = (data ?? {}) as Record<string, unknown>;
    return NextResponse.json({
      ok: true,
      daily_free_limit: Number(row.daily_free_limit ?? 15),
      credit_cost: Number(row.credit_cost ?? 0),
      model:
        typeof row.model === 'string' && row.model.trim()
          ? row.model.trim()
          : 'openai/gpt-6-luna-saver',
    });
  } catch {
    return NextResponse.json({
      ok: true,
      daily_free_limit: 15,
      credit_cost: 0,
      model: 'openai/gpt-6-luna-saver',
    });
  }
}

export async function POST(request: Request) {
  const auth = await requireAdmin();
  if ('error' in auth) return auth.error;

  const body = (await request.json().catch(() => ({}))) as {
    daily_free_limit?: number;
    credit_cost?: number;
    model?: string;
  };

  const dailyFreeLimit = Math.max(0, Math.floor(Number(body.daily_free_limit ?? 15)));
  const creditCost = Math.max(0, Math.floor(Number(body.credit_cost ?? 0)));
  const model = body.model?.trim() || 'openai/gpt-6-luna-saver';

  const admin = createAdminClient();
  const payload: Record<string, unknown> = {
    id: 1,
    daily_free_limit: dailyFreeLimit,
    credit_cost: creditCost,
    model,
    updated_at: new Date().toISOString(),
  };

  let { error } = await admin
    .from('vision_prompt_settings')
    .upsert(payload, { onConflict: 'id' });

  // Graceful fallback if model column is not yet added in DB
  if (error && error.message.toLowerCase().includes('model')) {
    delete payload.model;
    ({ error } = await admin
      .from('vision_prompt_settings')
      .upsert(payload, { onConflict: 'id' }));
  }

  if (error) {
    return NextResponse.json({ ok: false, error: error.message }, { status: 400 });
  }

  return NextResponse.json({
    ok: true,
    daily_free_limit: dailyFreeLimit,
    credit_cost: creditCost,
    model,
  });
}
