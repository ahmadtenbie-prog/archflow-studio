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
    mode?: string;
    endpoint_url?: string;
    endpointUrl?: string;
    app_id?: string;
    image_node_id?: string;
    prompt_node_id?: string;
    style_node_id?: string;
    credit_cost?: number;
    sort_order?: number;
    is_active?: boolean;
    show_on_home?: boolean;
    preview_image_url?: string;
    default_prompt?: string;
    source_url?: string;
    cost_usd?: number;
    is_pinned?: boolean;
  };

  const name = body.name?.trim();
  const endpointUrl = (body.endpoint_url ?? body.endpointUrl ?? '').trim();
  const appId = body.app_id?.trim() || '';
  const mode = body.mode === 'text-to-image' ? 'text-to-image' : 'image-to-image';
  const category =
    body.category === 'relight' || body.category === 'upscale'
      ? body.category
      : 'generate';
  const creditCost = Math.max(1, Math.floor(Number(body.credit_cost ?? 7)));
  const parsedSort = Number(body.sort_order ?? 100);
  const sortOrder = Number.isFinite(parsedSort) ? Math.floor(parsedSort) : 100;
  const parsedCostUsd = Number(body.cost_usd ?? 0.07);
  const costUsd =
    Number.isFinite(parsedCostUsd) && parsedCostUsd >= 0
      ? Number(parsedCostUsd.toFixed(4))
      : 0.07;

  if (!name || (!endpointUrl && !appId)) {
    return NextResponse.json(
      { ok: false, error: 'اسم المحرك ورابط API (أو App ID) مطلوبان' },
      { status: 400 }
    );
  }

  if (endpointUrl) {
    try {
      const parsed = new URL(endpointUrl);
      if (
        parsed.protocol !== 'https:' ||
        !parsed.hostname.endsWith('runninghub.ai') &&
          !parsed.hostname.endsWith('runninghub.cn')
      ) {
        return NextResponse.json(
          { ok: false, error: 'يجب أن يكون رابط API من نطاق runninghub.ai أو runninghub.cn عبر HTTPS' },
          { status: 400 }
        );
      }
    } catch {
      return NextResponse.json(
        { ok: false, error: 'رابط API الرسمي غير صالح' },
        { status: 400 }
      );
    }
  }

  const admin = createAdminClient();
  const { data, error } = await admin
    .from('ai_engines')
    .insert({
      name,
      description: body.description?.trim() || null,
      category,
      mode,
      endpoint_url: endpointUrl || null,
      app_id: appId || null,
      image_node_id: body.image_node_id?.trim() || null,
      prompt_node_id: body.prompt_node_id?.trim() || null,
      style_node_id: body.style_node_id?.trim() || null,
      credit_cost: creditCost,
      sort_order: sortOrder,
      show_on_home: body.show_on_home !== false,
      preview_image_url: body.preview_image_url?.trim() || null,
      default_prompt: body.default_prompt?.trim() || null,
      source_url: body.source_url?.trim() || endpointUrl || null,
      cost_usd: costUsd,
      is_active: body.is_active !== false,
      is_pinned: Boolean(body.is_pinned),
    })
    .select('*')
    .single();

  if (error) {
    return NextResponse.json({ ok: false, error: error.message }, { status: 400 });
  }

  return NextResponse.json({ ok: true, engine: data });
}
