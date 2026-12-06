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

  const admin = createAdminClient();
  const { data, error } = await admin
    .from('ai_engines')
    .select('*')
    .order('is_pinned', { ascending: false })
    .order('created_at', { ascending: false });

  if (error) {
    return NextResponse.json({ ok: false, error: error.message }, { status: 500 });
  }
  return NextResponse.json({ ok: true, engines: data ?? [] });
}

export async function POST(request: Request) {
  const auth = await requireAdmin();
  if ('error' in auth) return auth.error;

  const body = (await request.json().catch(() => ({}))) as {
    name?: string;
    description?: string;
    category?: string;
    app_id?: string;
    image_node_id?: string;
    prompt_node_id?: string;
    style_node_id?: string;
    credit_cost?: number;
    preview_image_url?: string;
    default_prompt?: string;
    source_url?: string;
    cost_usd?: number;
    is_pinned?: boolean;
  };

  const name = body.name?.trim();
  const appId = body.app_id?.trim();
  const category =
    body.category === 'relight' || body.category === 'upscale'
      ? body.category
      : 'generate';
  const creditCost = Math.max(1, Math.floor(Number(body.credit_cost ?? 7)));
  const parsedCostUsd = Number(body.cost_usd ?? 0.07);
  const costUsd =
    Number.isFinite(parsedCostUsd) && parsedCostUsd >= 0
      ? Number(parsedCostUsd.toFixed(4))
      : 0.07;

  if (!name || !appId) {
    return NextResponse.json(
      { ok: false, error: 'اسم المحرك و App ID مطلوبان' },
      { status: 400 }
    );
  }

  const admin = createAdminClient();
  const { data, error } = await admin
    .from('ai_engines')
    .insert({
      name,
      description: body.description?.trim() || null,
      category,
      app_id: appId,
      image_node_id: body.image_node_id?.trim() || null,
      prompt_node_id: body.prompt_node_id?.trim() || null,
      style_node_id: body.style_node_id?.trim() || null,
      credit_cost: creditCost,
      preview_image_url: body.preview_image_url?.trim() || null,
      default_prompt: body.default_prompt?.trim() || null,
      source_url: body.source_url?.trim() || null,
      cost_usd: costUsd,
      is_active: true,
      is_pinned: Boolean(body.is_pinned),
    })
    .select('*')
    .single();

  if (error) {
    return NextResponse.json({ ok: false, error: error.message }, { status: 400 });
  }

  return NextResponse.json({ ok: true, engine: data });
}
