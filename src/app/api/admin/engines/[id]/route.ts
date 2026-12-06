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

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdmin();
  if ('error' in auth) return auth.error;

  const { id } = await context.params;
  const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;

  const updates: Record<string, unknown> = {};
  if (typeof body.is_active === 'boolean') updates.is_active = body.is_active;
  if (typeof body.is_pinned === 'boolean') updates.is_pinned = body.is_pinned;
  if (typeof body.show_on_home === 'boolean') updates.show_on_home = body.show_on_home;
  if (typeof body.sort_order === 'number' && Number.isFinite(body.sort_order)) {
    updates.sort_order = Math.floor(body.sort_order);
  }
  if (typeof body.name === 'string' && body.name.trim()) updates.name = body.name.trim();
  if (typeof body.description === 'string') updates.description = body.description.trim();
  if (typeof body.endpoint_url === 'string') {
    updates.endpoint_url = body.endpoint_url.trim() || null;
  }
  if (body.mode === 'image-to-image' || body.mode === 'text-to-image') {
    updates.mode = body.mode;
  }
  if (typeof body.credit_cost === 'number' && body.credit_cost > 0) {
    updates.credit_cost = Math.floor(body.credit_cost);
  }
  if (typeof body.preview_image_url === 'string') {
    updates.preview_image_url = body.preview_image_url.trim() || null;
  }
  if (typeof body.default_prompt === 'string') {
    updates.default_prompt = body.default_prompt.trim() || null;
  }
  if (typeof body.source_url === 'string') {
    updates.source_url = body.source_url.trim() || null;
  }
  if (typeof body.cost_usd === 'number' && body.cost_usd >= 0) {
    updates.cost_usd = Number(body.cost_usd.toFixed(4));
  }

  const admin = createAdminClient();
  const { data, error } = await admin
    .from('ai_engines')
    .update(updates)
    .eq('id', id)
    .select('*')
    .single();

  if (error) {
    return NextResponse.json({ ok: false, error: error.message }, { status: 400 });
  }

  return NextResponse.json({ ok: true, engine: data });
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdmin();
  if ('error' in auth) return auth.error;

  const { id } = await context.params;
  const admin = createAdminClient();
  const { error } = await admin.from('ai_engines').delete().eq('id', id);

  if (error) {
    return NextResponse.json({ ok: false, error: error.message }, { status: 400 });
  }

  return NextResponse.json({ ok: true });
}
