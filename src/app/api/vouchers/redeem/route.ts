import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';

const ERROR_MAP: Record<string, { status: number; messageAr: string }> = {
  UNAUTHENTICATED: {
    status: 401,
    messageAr: 'يجب تسجيل الدخول أولاً لتفعيل كود الشحن',
  },
  VOUCHER_NOT_FOUND: {
    status: 404,
    messageAr: 'كود الشحن غير صحيح',
  },
  VOUCHER_ALREADY_USED: {
    status: 409,
    messageAr: 'تم استخدام هذا الكود مسبقاً',
  },
  VOUCHER_REVOKED: {
    status: 410,
    messageAr: 'هذا الكود ملغى ولا يمكن استخدامه',
  },
  VOUCHER_EXPIRED: {
    status: 410,
    messageAr: 'هذا الكود منتهي الصلاحية',
  },
  RATE_LIMITED: {
    status: 429,
    messageAr: 'تم تجاوز عدد المحاولات المسموح بها، يرجى المحاولة بعد 15 دقيقة',
  },
  ACCOUNT_SUSPENDED: {
    status: 403,
    messageAr: 'تم تعليق حسابك حالياً، يرجى التواصل مع الإدارة',
  },
};

export async function POST(request: Request) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json(
        {
          ok: false,
          errorCode: 'UNAUTHENTICATED',
          error: ERROR_MAP.UNAUTHENTICATED.messageAr,
        },
        { status: 401 }
      );
    }

    const body = (await request.json().catch(() => ({}))) as { code?: string };
    const code = (body.code ?? '').trim().toUpperCase();

    if (!code) {
      return NextResponse.json(
        {
          ok: false,
          errorCode: 'VOUCHER_NOT_FOUND',
          error: 'يرجى إدخال كود الشحن أولاً',
        },
        { status: 400 }
      );
    }

    const { data, error: rpcError } = await supabase.rpc('redeem_voucher_code', {
      p_code: code,
    });

    if (rpcError || !data) {
      return NextResponse.json(
        {
          ok: false,
          errorCode: 'REDEEM_FAILED',
          error: 'تعذر تفعيل كود الشحن، يرجى المحاولة مجدداً',
        },
        { status: 500 }
      );
    }

    const res = data as {
      ok?: boolean;
      error_code?: string;
      transaction_id?: string;
      credits_added?: number;
      balance_after?: number;
      package_id?: string | null;
    };

    if (!res.ok) {
      const codeKey = res.error_code ?? 'VOUCHER_NOT_FOUND';
      const mapped = ERROR_MAP[codeKey] ?? {
        status: 400,
        messageAr: 'تعذر تفعيل كود الشحن، يرجى التحقق من الكود',
      };
      return NextResponse.json(
        {
          ok: false,
          errorCode: codeKey,
          error: mapped.messageAr,
        },
        { status: mapped.status }
      );
    }

    const creditsAdded = Number(res.credits_added ?? 0);
    const balanceAfter = Number(res.balance_after ?? 0);

    return NextResponse.json({
      ok: true,
      transactionId: res.transaction_id ?? null,
      creditsAdded,
      balanceAfter,
      packageId: res.package_id ?? null,
      messageAr: `تم شحن +${creditsAdded} كريديت بنجاح! رصيدك الحالي: ${balanceAfter} كريديت`,
    });
  } catch {
    return NextResponse.json(
      {
        ok: false,
        errorCode: 'INTERNAL_ERROR',
        error: 'حدث خطأ غير متوقع أثناء تفعيل كود الشحن',
      },
      { status: 500 }
    );
  }
}
