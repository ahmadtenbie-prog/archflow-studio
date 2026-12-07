import crypto from 'node:crypto';
import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';

export async function POST(request: Request) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json(
        { ok: false, error: 'يجب تسجيل الدخول أولاً لشحن الرصيد' },
        { status: 401 }
      );
    }

    const body = (await request.json().catch(() => ({}))) as {
      code?: string;
    };
    const normalizedCode = (body.code ?? '').trim().toUpperCase();

    if (!normalizedCode) {
      return NextResponse.json(
        { ok: false, error: 'يرجى إدخال كود الشحن' },
        { status: 400 }
      );
    }

    const admin = createAdminClient();

    // 1. Primary path: unified vouchers table via atomic RPC redeem_voucher_code
    const { data: voucherData, error: voucherErr } = await admin.rpc(
      'redeem_voucher_code',
      {
        p_user_id: user.id,
        p_code: normalizedCode,
      }
    );

    if (!voucherErr && voucherData) {
      const row = Array.isArray(voucherData) ? voucherData[0] : voucherData;
      return NextResponse.json({
        ok: true,
        voucher_id: row?.voucher_id,
        credits_added: Number(row?.credits_added ?? 0),
        available_credits: Number(row?.new_balance ?? 0),
        package_slug: row?.package_slug ?? null,
      });
    }

    // If the error was explicitly INVALID_OR_REDEEMED_CODE, try legacy redeem_codes if pepper is configured
    const voucherErrMsg = voucherErr?.message || '';
    const pepper = process.env.REDEEM_CODE_PEPPER?.trim();

    if (pepper) {
      const codeHash = crypto
        .createHmac('sha256', pepper)
        .update(normalizedCode)
        .digest('hex');

      const { data: legacyData, error: legacyErr } = await admin.rpc(
        'redeem_code_atomic',
        {
          p_user_id: user.id,
          p_code_hash: codeHash,
        }
      );

      if (!legacyErr && legacyData) {
        const row = Array.isArray(legacyData) ? legacyData[0] : legacyData;
        return NextResponse.json({
          ok: true,
          code_id: row?.code_id,
          credits_added: Number(row?.credits_added ?? 0),
          available_credits: Number(row?.available_credits ?? 0),
          expires_at: row?.expires_at ?? null,
        });
      }
    }

    if (voucherErrMsg.includes('INVALID_OR_REDEEMED_CODE')) {
      return NextResponse.json(
        { ok: false, error: 'الكود غير صالح أو تم استخدامه مسبقاً' },
        { status: 400 }
      );
    }

    return NextResponse.json(
      {
        ok: false,
        error: voucherErrMsg
          ? `تعذر شحن الكود: ${voucherErrMsg}`
          : 'الكود غير صالح أو تم استخدامه مسبقاً',
      },
      { status: 400 }
    );
  } catch (err) {
    return NextResponse.json(
      {
        ok: false,
        error: err instanceof Error ? err.message : 'خطأ غير متوقع في الخادم',
      },
      { status: 500 }
    );
  }
}
