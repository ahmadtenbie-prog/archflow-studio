import crypto from 'node:crypto';
import { NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/server/adminGuard';

const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

function randomSegment(length: number): string {
  const bytes = crypto.randomBytes(length);
  let out = '';
  for (let i = 0; i < length; i++) {
    out += CODE_ALPHABET[bytes[i] % CODE_ALPHABET.length];
  }
  return out;
}

function generateVoucherCode(prefix: string): string {
  const cleanPrefix = prefix.replace(/[^A-Za-z0-9]/g, '').toUpperCase().slice(0, 4);
  const seg1 = cleanPrefix.length >= 3 ? cleanPrefix.padEnd(4, randomSegment(1)) : randomSegment(4);
  return `ARCH-${seg1}-${randomSegment(4)}`;
}

export async function GET(request: Request) {
  const guard = await requireAdmin();
  if (!guard.ok) return guard.response;

  try {
    const { searchParams } = new URL(request.url);
    const statusFilter = (searchParams.get('status') ?? 'all').toLowerCase();
    const q = (searchParams.get('q') ?? '').trim().toLowerCase();

    const [{ data: voucherRows, error: vErr }, { data: pkgRows }, { data: profRows }] =
      await Promise.all([
        guard.admin
          .from('vouchers')
          .select(
            'id, code, package_id, credits_amount, price_snapshot, currency, status, redeemed_by, redeemed_at, expires_at, batch_note, created_at'
          )
          .order('created_at', { ascending: false })
          .limit(300),
        guard.admin.from('packages').select('id, name_en'),
        guard.admin.from('profiles').select('id, email'),
      ]);

    if (vErr) {
      return NextResponse.json(
        { ok: false, error: 'تعذر تحميل أكواد الشحن' },
        { status: 500 }
      );
    }

    const pkgNameMap = new Map<string, string>(
      (pkgRows ?? []).map((p) => [String(p.id), String(p.name_en)])
    );
    const emailMap = new Map<string, string>(
      (profRows ?? []).map((p) => [String(p.id), String(p.email)])
    );

    const nowMs = Date.now();
    const mapped = (voucherRows ?? []).map((row) => {
      let effectiveStatus = String(row.status) as
        | 'active'
        | 'redeemed'
        | 'revoked'
        | 'expired';
      if (
        effectiveStatus === 'active' &&
        row.expires_at &&
        new Date(String(row.expires_at)).getTime() <= nowMs
      ) {
        effectiveStatus = 'expired';
      }

      const redeemedEmail = row.redeemed_by
        ? emailMap.get(String(row.redeemed_by)) ?? null
        : null;

      return {
        id: String(row.id),
        code: String(row.code),
        packageId: row.package_id ? String(row.package_id) : '',
        packageName: row.package_id
          ? pkgNameMap.get(String(row.package_id)) ?? 'Custom'
          : 'Custom',
        creditsAmount: Number(row.credits_amount ?? 0),
        priceUsd: Number(row.price_snapshot ?? 0),
        status: effectiveStatus,
        redeemedByEmail: redeemedEmail,
        redeemedAt: row.redeemed_at ? String(row.redeemed_at) : null,
        expiresAt: row.expires_at ? String(row.expires_at).slice(0, 10) : null,
        batchNote: String(row.batch_note ?? ''),
        createdAt: String(row.created_at),
      };
    });

    const filtered = mapped.filter((v) => {
      if (statusFilter !== 'all' && v.status !== statusFilter) return false;
      if (!q) return true;
      return (
        v.code.toLowerCase().includes(q) ||
        v.batchNote.toLowerCase().includes(q) ||
        v.packageName.toLowerCase().includes(q) ||
        (v.redeemedByEmail?.toLowerCase().includes(q) ?? false)
      );
    });

    return NextResponse.json({ ok: true, vouchers: filtered });
  } catch {
    return NextResponse.json(
      { ok: false, error: 'حدث خطأ أثناء تحميل أكواد الشحن' },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  const guard = await requireAdmin();
  if (!guard.ok) return guard.response;

  try {
    const body = (await request.json().catch(() => ({}))) as {
      packageId?: string;
      quantity?: number;
      expiresAt?: string | null;
      batchNote?: string | null;
    };

    const packageId = (body.packageId ?? '').trim();
    const quantity = Math.min(50, Math.max(1, Math.floor(Number(body.quantity ?? 1))));
    const batchNote = (body.batchNote ?? '').trim() || null;

    if (!packageId) {
      return NextResponse.json(
        { ok: false, error: 'يرجى اختيار الباقة أولاً' },
        { status: 400 }
      );
    }

    const { data: pkg, error: pkgErr } = await guard.admin
      .from('packages')
      .select('id, name_en, base_credits, bonus_credits, price_usd, currency')
      .eq('id', packageId)
      .maybeSingle();

    if (pkgErr || !pkg) {
      return NextResponse.json(
        { ok: false, error: 'الباقة المحددة غير موجودة' },
        { status: 404 }
      );
    }

    let expiresIso: string | null = null;
    if (body.expiresAt && body.expiresAt.trim()) {
      const parsed = new Date(`${body.expiresAt.trim()}T23:59:59.000Z`);
      if (Number.isNaN(parsed.getTime())) {
        return NextResponse.json(
          { ok: false, error: 'تاريخ الانتهاء غير صالح' },
          { status: 400 }
        );
      }
      expiresIso = parsed.toISOString();
    }

    const creditsAmount =
      Math.max(1, Number(pkg.base_credits ?? 0)) +
      Math.max(0, Number(pkg.bonus_credits ?? 0));
    const priceSnapshot = Number(pkg.price_usd ?? 0);

    const uniqueCodes = new Set<string>();
    while (uniqueCodes.size < quantity) {
      uniqueCodes.add(generateVoucherCode(String(pkg.name_en ?? 'ARCH')));
    }

    const rowsToInsert = Array.from(uniqueCodes).map((code) => ({
      code,
      package_id: pkg.id,
      credits_amount: creditsAmount,
      price_snapshot: priceSnapshot,
      currency: 'USD',
      status: 'active',
      expires_at: expiresIso,
      created_by: guard.userId,
      batch_note: batchNote || `دفعة ${pkg.name_en}`,
    }));

    const { data: inserted, error: insErr } = await guard.admin
      .from('vouchers')
      .insert(rowsToInsert)
      .select('id, code, credits_amount, price_snapshot, status, expires_at, batch_note, created_at');

    if (insErr || !inserted) {
      return NextResponse.json(
        { ok: false, error: 'تعذر توليد أكواد الشحن' },
        { status: 500 }
      );
    }

    const codes = inserted.map((r) => String(r.code));
    return NextResponse.json({
      ok: true,
      codes,
      count: codes.length,
    });
  } catch {
    return NextResponse.json(
      { ok: false, error: 'حدث خطأ أثناء توليد أكواد الشحن' },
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
      action?: string;
    };

    const id = (body.id ?? '').trim();
    if (!id || body.action !== 'revoke') {
      return NextResponse.json(
        { ok: false, error: 'طلب إلغاء غير صالح' },
        { status: 400 }
      );
    }

    const { data, error } = await guard.admin
      .from('vouchers')
      .update({ status: 'revoked' })
      .eq('id', id)
      .eq('status', 'active')
      .select('id, status')
      .maybeSingle();

    if (error || !data) {
      return NextResponse.json(
        { ok: false, error: 'تعذر إلغاء الكود (ربما تم استخدامه أو إلغاؤه مسبقاً)' },
        { status: 400 }
      );
    }

    return NextResponse.json({ ok: true, id: data.id, status: data.status });
  } catch {
    return NextResponse.json(
      { ok: false, error: 'حدث خطأ أثناء إلغاء كود الشحن' },
      { status: 500 }
    );
  }
}
