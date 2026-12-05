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

    const pepper = process.env.REDEEM_CODE_PEPPER?.trim();
    if (!pepper) {
      return NextResponse.json(
        { ok: false, error: 'REDEEM_CODE_PEPPER غير مضبوط على الخادم' },
        { status: 500 }
      );
    }

    const codeHash = crypto
      .createHmac('sha256', pepper)
      .update(normalizedCode)
      .digest('hex');

    const admin = createAdminClient();
    const { data, error } = await admin.rpc('redeem_code_atomic', {
      p_user_id: user.id,
      p_code_hash: codeHash,
    });

    if (error) {
      const msg = error.message || '';
      if (msg.includes('INVALID_OR_REDEEMED_CODE')) {
        return NextResponse.json(
          { ok: false, error: 'الكود غير صالح أو تم استخدامه مسبقاً' },
          { status: 400 }
        );
      }
      return NextResponse.json(
        { ok: false, error: `تعذر شحن الكود: ${msg}` },
        { status: 500 }
      );
    }

    const row = Array.isArray(data) ? data[0] : data;
    return NextResponse.json({
      ok: true,
      code_id: row?.code_id,
      credits_added: row?.credits_added ?? 0,
      available_credits: row?.available_credits ?? 0,
      expires_at: row?.expires_at ?? null,
    });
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
