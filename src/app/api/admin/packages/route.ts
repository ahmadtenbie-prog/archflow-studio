import { NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/server/adminGuard';

function slugify(input: string): string {
  const clean = input
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return clean || `pkg-${Date.now()}`;
}

export async function GET() {
  const guard = await requireAdmin();
  if (!guard.ok) return guard.response;

  try {
    const { data, error } = await guard.admin
      .from('packages')
      .select(
        'id, slug, name_en, name_ar, subtitle_ar, base_credits, bonus_credits, price_usd, features_ar, is_popular, is_active, sort_order'
      )
      .order('sort_order', { ascending: true })
      .order('created_at', { ascending: true });

    if (error) {
      return NextResponse.json(
        { ok: false, error: 'تعذر تحميل الباقات' },
        { status: 500 }
      );
    }

    const packages = (data ?? []).map((row) => ({
      id: String(row.id),
      slug: String(row.slug),
      nameEn: String(row.name_en),
      nameAr: String(row.name_ar),
      subtitleAr: String(row.subtitle_ar ?? ''),
      baseCredits: Math.max(1, Number(row.base_credits ?? 1)),
      bonusCredits: Math.max(0, Number(row.bonus_credits ?? 0)),
      priceUsd: Math.max(0, Number(row.price_usd ?? 0)),
      featuresAr: Array.isArray(row.features_ar)
        ? row.features_ar.map((f) => String(f))
        : [],
      isPopular: Boolean(row.is_popular),
      isActive: Boolean(row.is_active),
    }));

    return NextResponse.json({ ok: true, packages });
  } catch {
    return NextResponse.json(
      { ok: false, error: 'حدث خطأ أثناء تحميل الباقات' },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  const guard = await requireAdmin();
  if (!guard.ok) return guard.response;

  try {
    const body = (await request.json().catch(() => ({}))) as {
      slug?: string;
      nameEn?: string;
      nameAr?: string;
      subtitleAr?: string;
      baseCredits?: number;
      bonusCredits?: number;
      priceUsd?: number;
      featuresAr?: string[];
      isPopular?: boolean;
      isActive?: boolean;
    };

    const nameEn = (body.nameEn ?? '').trim();
    const nameAr = (body.nameAr ?? '').trim();
    const baseCredits = Math.floor(Number(body.baseCredits ?? 0));
    const bonusCredits = Math.max(0, Math.floor(Number(body.bonusCredits ?? 0)));
    const priceUsd = Number(body.priceUsd ?? 0);

    if (!nameEn || !nameAr || baseCredits < 1 || !Number.isFinite(priceUsd) || priceUsd < 0) {
      return NextResponse.json(
        { ok: false, error: 'يرجى استكمال بيانات الباقة بشكل صحيح' },
        { status: 400 }
      );
    }

    const slug = slugify(body.slug || `${nameEn}-${Date.now().toString().slice(-4)}`);
    const featuresAr = Array.isArray(body.featuresAr)
      ? body.featuresAr.map((f) => String(f).trim()).filter(Boolean)
      : [];

    const { data, error } = await guard.admin
      .from('packages')
      .insert({
        slug,
        name_en: nameEn,
        name_ar: nameAr,
        subtitle_ar: (body.subtitleAr ?? '').trim(),
        base_credits: baseCredits,
        bonus_credits: bonusCredits,
        price_usd: Number(priceUsd.toFixed(2)),
        currency: 'USD',
        features_ar: featuresAr,
        is_popular: Boolean(body.isPopular),
        is_active: body.isActive !== false,
        sort_order: 10,
      })
      .select(
        'id, slug, name_en, name_ar, subtitle_ar, base_credits, bonus_credits, price_usd, features_ar, is_popular, is_active'
      )
      .single();

    if (error || !data) {
      return NextResponse.json(
        { ok: false, error: 'تعذر إنشاء الباقة (ربما الـ slug مستخدم مسبقاً)' },
        { status: 400 }
      );
    }

    return NextResponse.json({
      ok: true,
      pkg: {
        id: String(data.id),
        slug: String(data.slug),
        nameEn: String(data.name_en),
        nameAr: String(data.name_ar),
        subtitleAr: String(data.subtitle_ar ?? ''),
        baseCredits: Number(data.base_credits),
        bonusCredits: Number(data.bonus_credits),
        priceUsd: Number(data.price_usd),
        featuresAr: Array.isArray(data.features_ar)
          ? data.features_ar.map((f) => String(f))
          : [],
        isPopular: Boolean(data.is_popular),
        isActive: Boolean(data.is_active),
      },
    });
  } catch {
    return NextResponse.json(
      { ok: false, error: 'حدث خطأ أثناء إنشاء الباقة' },
      { status: 500 }
    );
  }
}

export async function PATCH(request: Request) {
  const guard = await requireAdmin();
  if (!guard.ok) return guard.response;

  try {
    const body = (await request.json().catch(() => ({}))) as {
      id?: string;
      slug?: string;
      nameEn?: string;
      nameAr?: string;
      subtitleAr?: string;
      baseCredits?: number;
      bonusCredits?: number;
      priceUsd?: number;
      featuresAr?: string[];
      isPopular?: boolean;
      isActive?: boolean;
    };

    const id = (body.id ?? '').trim();
    const nameEn = (body.nameEn ?? '').trim();
    const nameAr = (body.nameAr ?? '').trim();
    const baseCredits = Math.floor(Number(body.baseCredits ?? 0));
    const bonusCredits = Math.max(0, Math.floor(Number(body.bonusCredits ?? 0)));
    const priceUsd = Number(body.priceUsd ?? 0);

    if (!id || !nameEn || !nameAr || baseCredits < 1 || !Number.isFinite(priceUsd) || priceUsd < 0) {
      return NextResponse.json(
        { ok: false, error: 'يرجى استكمال بيانات الباقة بشكل صحيح' },
        { status: 400 }
      );
    }

    const featuresAr = Array.isArray(body.featuresAr)
      ? body.featuresAr.map((f) => String(f).trim()).filter(Boolean)
      : [];

    const updatePayload: Record<string, unknown> = {
      name_en: nameEn,
      name_ar: nameAr,
      subtitle_ar: (body.subtitleAr ?? '').trim(),
      base_credits: baseCredits,
      bonus_credits: bonusCredits,
      price_usd: Number(priceUsd.toFixed(2)),
      features_ar: featuresAr,
      is_popular: Boolean(body.isPopular),
      is_active: Boolean(body.isActive),
    };

    if (body.slug && body.slug.trim()) {
      updatePayload.slug = slugify(body.slug);
    }

    const { data, error } = await guard.admin
      .from('packages')
      .update(updatePayload)
      .eq('id', id)
      .select(
        'id, slug, name_en, name_ar, subtitle_ar, base_credits, bonus_credits, price_usd, features_ar, is_popular, is_active'
      )
      .maybeSingle();

    if (error || !data) {
      return NextResponse.json(
        { ok: false, error: 'تعذر تحديث الباقة' },
        { status: 500 }
      );
    }

    return NextResponse.json({
      ok: true,
      pkg: {
        id: String(data.id),
        slug: String(data.slug),
        nameEn: String(data.name_en),
        nameAr: String(data.name_ar),
        subtitleAr: String(data.subtitle_ar ?? ''),
        baseCredits: Number(data.base_credits),
        bonusCredits: Number(data.bonus_credits),
        priceUsd: Number(data.price_usd),
        featuresAr: Array.isArray(data.features_ar)
          ? data.features_ar.map((f) => String(f))
          : [],
        isPopular: Boolean(data.is_popular),
        isActive: Boolean(data.is_active),
      },
    });
  } catch {
    return NextResponse.json(
      { ok: false, error: 'حدث خطأ أثناء تحديث الباقة' },
      { status: 500 }
    );
  }
}
