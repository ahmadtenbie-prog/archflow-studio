import crypto from 'node:crypto';
import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { createAdminClient, isAdminEmail } from '@/lib/supabase/admin';

// 32 unambiguous characters (5 bits per char -> 16 chars = 80-bit entropy)
const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

function generateRedeemCode80Bit(): string {
  const bytes = crypto.randomBytes(16);
  let chars = '';
  for (let i = 0; i < 16; i++) {
    // bytes[i] & 31 maps uniformly to 0..31 (exact 5 bits, 16 * 5 = 80 bits)
    chars += CODE_ALPHABET[bytes[i] & 31];
  }
  return `AF-${chars.slice(0, 4)}-${chars.slice(4, 8)}-${chars.slice(8, 12)}-${chars.slice(12, 16)}`;
}

export async function GET() {
  try {
    const supabase = await createClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json(
        { ok: false, error: 'Unauthorized' },
        { status: 401 }
      );
    }

    if (!isAdminEmail(user.email)) {
      return NextResponse.json(
        { ok: false, error: 'Forbidden: Admin access only' },
        { status: 403 }
      );
    }

    const admin = createAdminClient();
    const { data, error } = await admin
      .from('redeem_codes')
      .select(
        'id, code_prefix, credits, plan_days, status, transfer_ref, redeemed_by, redeemed_at, created_at'
      )
      .order('created_at', { ascending: false })
      .limit(30);

    if (error) {
      return NextResponse.json(
        { ok: false, error: error.message },
        { status: 500 }
      );
    }

    return NextResponse.json({ ok: true, codes: data ?? [] });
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

export async function POST(request: Request) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json(
        { ok: false, error: 'Unauthorized' },
        { status: 401 }
      );
    }

    if (!isAdminEmail(user.email)) {
      return NextResponse.json(
        { ok: false, error: 'Forbidden: Admin access only' },
        { status: 403 }
      );
    }

    const body = (await request.json().catch(() => ({}))) as {
      credits?: number;
      plan_days?: number;
      transfer_ref?: string;
    };

    const credits = Math.floor(Number(body.credits ?? 0));
    const planDays = Math.floor(Number(body.plan_days ?? 30));
    const transferRef = body.transfer_ref?.trim() || null;

    if (!Number.isFinite(credits) || credits <= 0) {
      return NextResponse.json(
        { ok: false, error: 'عدد النقاط يجب أن يكون أكبر من صفر' },
        { status: 400 }
      );
    }

    if (!Number.isFinite(planDays) || planDays <= 0) {
      return NextResponse.json(
        { ok: false, error: 'مدة الصلاحية يجب أن تكون أكبر من صفر' },
        { status: 400 }
      );
    }

    const pepper = process.env.REDEEM_CODE_PEPPER?.trim();
    if (!pepper) {
      return NextResponse.json(
        { ok: false, error: 'REDEEM_CODE_PEPPER غير مضبوط على الخادم' },
        { status: 500 }
      );
    }

    const plainCode = generateRedeemCode80Bit();
    const codeHash = crypto
      .createHmac('sha256', pepper)
      .update(plainCode)
      .digest('hex');
    const codePrefix = plainCode.slice(0, 7);

    const admin = createAdminClient();
    const { data, error } = await admin
      .from('redeem_codes')
      .insert({
        code_hash: codeHash,
        code_prefix: codePrefix,
        credits,
        plan_days: planDays,
        status: 'active',
        transfer_ref: transferRef,
      })
      .select('id, code_prefix, credits, plan_days, status, transfer_ref, created_at')
      .single();

    if (error) {
      return NextResponse.json(
        { ok: false, error: error.message },
        { status: 400 }
      );
    }

    return NextResponse.json({
      ok: true,
      code: plainCode,
      record: data,
    });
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
