'use client';

import React, { Suspense, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  KeyRound,
  Layers,
  Loader2,
  Mail,
  Moon,
  RefreshCw,
  Sparkles,
  Sun,
  User,
} from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { isDisposableEmail } from '@/lib/credits/economy';
import { useWorkflowStore } from '@/store/workflowStore';

type AuthStep = 'identity' | 'otp' | 'verified';

const MIN_OTP_LENGTH = 6;
const MAX_OTP_LENGTH = 8;
const RESEND_COOLDOWN_SECONDS = 60;

function formatTimer(seconds: number): string {
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

function mapOtpSendError(message?: string): string {
  const lower = (message ?? '').toLowerCase();
  if (lower.includes('rate limit') || lower.includes('security purposes')) {
    return 'تم إرسال رمز مؤخراً، يرجى الانتظار قليلاً قبل المحاولة مجدداً.';
  }
  if (lower.includes('invalid email')) {
    return 'يرجى إدخال بريد إلكتروني صحيح.';
  }
  return 'تعذر إرسال رمز التحقق إلى بريدك الإلكتروني، يرجى المحاولة مجدداً.';
}

function getSafeRedirectTarget(raw: string | null): string {
  if (!raw) return '/studio';
  const trimmed = raw.trim();
  if (trimmed.startsWith('/') && !trimmed.startsWith('//')) {
    return trimmed;
  }
  return '/studio';
}

function LoginInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const theme = useWorkflowStore((s) => s.theme);
  const toggleTheme = useWorkflowStore((s) => s.toggleTheme);
  const setTheme = useWorkflowStore((s) => s.setTheme);

  const [step, setStep] = useState<AuthStep>('identity');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [otpCode, setOtpCode] = useState('');
  const [resendSeconds, setResendSeconds] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const otpInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (searchParams.get('error') === 'suspended') {
      setError('تم تعليق حسابك حالياً، يرجى التواصل مع الإدارة.');
    }
  }, [searchParams]);

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem('archflow-theme');
      if (saved === 'light' || saved === 'dark') {
        setTheme(saved);
      }
    } catch {
      // ignore storage errors
    }
  }, [setTheme]);

  useEffect(() => {
    if (resendSeconds <= 0) return;
    const id = setInterval(() => {
      setResendSeconds((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(id);
  }, [resendSeconds]);

  useEffect(() => {
    if (step === 'otp') {
      otpInputRef.current?.focus();
    }
  }, [step]);

  const sendOtp = async () => {
    setError(null);

    const cleanName = fullName.trim();
    const cleanEmail = email.trim().toLowerCase();

    if (cleanName.length < 2) {
      setError('يرجى إدخال الاسم الكامل (حرفان على الأقل).');
      return;
    }
    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setError('يرجى إدخال بريد إلكتروني صحيح.');
      return;
    }
    if (isDisposableEmail(cleanEmail)) {
      setError(
        'عذراً، لا يُسمح باستخدام البريد الإلكتروني المؤقت. يرجى استخدام بريدك الشخصي.'
      );
      return;
    }

    setLoading(true);
    try {
      const supabase = createClient();
      // Omit emailRedirectTo so Supabase sends the numeric OTP token ({{ .Token }})
      const { error: otpError } = await supabase.auth.signInWithOtp({
        email: cleanEmail,
        options: {
          shouldCreateUser: true,
          data: { full_name: cleanName },
        },
      });

      if (otpError) {
        setError(mapOtpSendError(otpError.message));
        return;
      }

      setOtpCode('');
      setStep('otp');
      setResendSeconds(RESEND_COOLDOWN_SECONDS);
    } catch {
      setError('تعذر الاتصال بخدمة المصادقة، يرجى المحاولة لاحقاً.');
    } finally {
      setLoading(false);
    }
  };

  const handleRequestOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    await sendOtp();
  };

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const cleanCode = otpCode.trim();
    if (
      cleanCode.length < MIN_OTP_LENGTH ||
      cleanCode.length > MAX_OTP_LENGTH ||
      !/^\d+$/.test(cleanCode)
    ) {
      setError('يرجى إدخال رمز التحقق الرقمي المكوّن من 6 إلى 8 أرقام.');
      return;
    }

    const cleanEmail = email.trim().toLowerCase();
    const cleanName = fullName.trim();

    setLoading(true);
    try {
      const supabase = createClient();
      const { data, error: verifyError } = await supabase.auth.verifyOtp({
        email: cleanEmail,
        token: cleanCode,
        type: 'email',
      });

      if (verifyError || !data.user) {
        setError('الرمز غير صحيح أو منتهي الصلاحية، يرجى المحاولة مجدداً.');
        otpInputRef.current?.focus();
        return;
      }

      const { data: profile } = await supabase
        .from('profiles')
        .select('full_name, is_suspended')
        .eq('id', data.user.id)
        .maybeSingle();

      if (profile?.is_suspended) {
        await supabase.auth.signOut();
        setStep('identity');
        setOtpCode('');
        setError('تم تعليق حسابك حالياً، يرجى التواصل مع الإدارة.');
        return;
      }

      if (!profile?.full_name && cleanName.length >= 2) {
        await supabase
          .from('profiles')
          .update({ full_name: cleanName })
          .eq('id', data.user.id);
      }

      const target = getSafeRedirectTarget(searchParams.get('redirectTo'));
      setStep('verified');
      router.replace(target);
      router.refresh();
    } catch {
      setError('حدث خطأ أثناء التحقق من الرمز، يرجى المحاولة مجدداً.');
    } finally {
      setLoading(false);
    }
  };

  const handleResend = async () => {
    if (resendSeconds > 0 || loading) return;
    await sendOtp();
  };

  return (
    <div
      dir="rtl"
      className="min-h-screen h-screen overflow-y-auto bg-[#F7F7F8] dark:bg-[#0F0F11] text-[#111113] dark:text-[#F4F4F5] flex flex-col justify-between p-4 sm:p-6 transition-colors"
    >
      {/* Top minimal bar */}
      <header className="w-full max-w-5xl mx-auto flex items-center justify-between">
        <Link
          href="/"
          className="inline-flex items-center gap-2 text-sm font-bold text-[#111113] dark:text-[#F4F4F5]"
        >
          <span className="w-8 h-8 rounded-lg bg-[#F97316] text-[#111214] flex items-center justify-center shadow-md shadow-orange-500/20">
            <Layers className="w-4 h-4 stroke-[2.25]" />
          </span>
          <span>ArchFlow Studio</span>
        </Link>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={toggleTheme}
            aria-label="تبديل الوضع الليلي والنهاري"
            className="w-9 h-9 rounded-full bg-white dark:bg-[#18181B] border border-[#E4E4E7] dark:border-[#27272A] flex items-center justify-center text-[#52525B] dark:text-[#A1A1AA] hover:text-[#F97316] cursor-pointer"
          >
            {theme === 'dark' ? (
              <Sun className="w-4 h-4" />
            ) : (
              <Moon className="w-4 h-4" />
            )}
          </button>
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white dark:bg-[#18181B] border border-[#E4E4E7] dark:border-[#27272A] text-xs font-medium text-[#52525B] dark:text-[#A1A1AA] hover:text-[#111113] dark:hover:text-white"
          >
            <ArrowRight className="w-3.5 h-3.5" />
            <span>الرئيسية</span>
          </Link>
        </div>
      </header>

      {/* Main Centered Auth Card */}
      <main className="w-full max-w-md mx-auto my-8">
        <div className="rounded-3xl bg-white dark:bg-[#18181B] border border-[#E4E4E7] dark:border-[#27272A] shadow-2xl overflow-hidden">
          {step === 'identity' && (
            <>
              <div className="px-6 pt-6 pb-4 border-b border-[#E4E4E7] dark:border-[#27272A] space-y-2.5">
                <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#F97316]/12 border border-[#F97316]/30 text-[11px] font-bold text-[#F97316]">
                  <Sparkles className="w-3 h-3" />
                  <span>20 كريديت مجانية عند التسجيل الأول</span>
                </div>
                <h1 className="text-xl font-bold tracking-tight">
                  الدخول إلى ArchFlow Studio
                </h1>
                <p className="text-xs leading-relaxed text-[#52525B] dark:text-[#A1A1AA]">
                  أدخل اسمك الكامل وبريدك الإلكتروني وسنرسل لك رمز تحقق رقمي
                  للدخول مباشرةً دون الحاجة لكلمة مرور.
                </p>
              </div>

              <form onSubmit={handleRequestOtp} className="p-6 space-y-4">
                <div className="space-y-1.5">
                  <label
                    htmlFor="login-full-name"
                    className="block text-xs font-semibold text-[#52525B] dark:text-[#A1A1AA]"
                  >
                    الاسم الكامل
                  </label>
                  <div className="relative">
                    <User className="w-4 h-4 text-[#71717A] absolute right-3 top-1/2 -translate-y-1/2" />
                    <input
                      id="login-full-name"
                      type="text"
                      required
                      autoComplete="name"
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder="مثال: م. أحمد الخطيب"
                      className="w-full pr-10 pl-3 py-2.5 rounded-xl bg-[#F7F7F8] dark:bg-[#0F0F11] border border-[#E4E4E7] dark:border-[#27272A] text-sm focus:outline-none focus:border-[#F97316]"
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label
                    htmlFor="login-email"
                    className="block text-xs font-semibold text-[#52525B] dark:text-[#A1A1AA]"
                  >
                    البريد الإلكتروني
                  </label>
                  <div className="relative">
                    <Mail className="w-4 h-4 text-[#71717A] absolute right-3 top-1/2 -translate-y-1/2" />
                    <input
                      id="login-email"
                      type="email"
                      dir="ltr"
                      required
                      autoComplete="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="architect@gmail.com"
                      className="w-full pr-10 pl-3 py-2.5 rounded-xl bg-[#F7F7F8] dark:bg-[#0F0F11] border border-[#E4E4E7] dark:border-[#27272A] text-sm text-left focus:outline-none focus:border-[#F97316]"
                    />
                  </div>
                </div>

                {error && (
                  <div className="flex items-start gap-2 p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-xs text-rose-600 dark:text-rose-400">
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                    <span>{error}</span>
                  </div>
                )}

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full py-3 rounded-xl bg-[#F97316] hover:bg-[#FB923C] text-[#111214] text-sm font-bold shadow-lg shadow-orange-500/20 flex items-center justify-center gap-2 transition-all cursor-pointer disabled:opacity-60"
                >
                  {loading ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <>
                      <span>إرسال رمز التحقق</span>
                      <ArrowLeft className="w-4 h-4" />
                    </>
                  )}
                </button>
              </form>
            </>
          )}

          {step === 'otp' && (
            <form onSubmit={handleVerifyOtp} className="p-6 space-y-5">
              <div className="text-center space-y-2">
                <div className="w-12 h-12 rounded-2xl bg-[#F97316]/12 border border-[#F97316]/30 text-[#F97316] mx-auto flex items-center justify-center">
                  <KeyRound className="w-6 h-6" />
                </div>
                <h1 className="text-lg font-bold">أدخل رمز التحقق</h1>
                <p className="text-xs leading-relaxed text-[#52525B] dark:text-[#A1A1AA]">
                  أرسلنا رمز تحقق رقمي إلى بريدك الإلكتروني{' '}
                  <strong
                    dir="ltr"
                    className="font-mono text-[#111113] dark:text-white"
                  >
                    {email.trim().toLowerCase()}
                  </strong>
                </p>
              </div>

              {/* Clean 6-to-8 digit numeric OTP input (LTR, centered bold tracking) */}
              <div className="space-y-1.5">
                <label htmlFor="login-otp-code" className="sr-only">
                  رمز التحقق الرقمي
                </label>
                <input
                  ref={otpInputRef}
                  id="login-otp-code"
                  type="text"
                  dir="ltr"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  maxLength={MAX_OTP_LENGTH}
                  required
                  value={otpCode}
                  disabled={loading}
                  onChange={(e) => {
                    setError(null);
                    const digits = e.target.value
                      .replace(/\D/g, '')
                      .slice(0, MAX_OTP_LENGTH);
                    setOtpCode(digits);
                  }}
                  placeholder="000000"
                  className={`w-full py-3.5 px-4 rounded-2xl text-center font-mono text-2xl font-bold tracking-[0.45em] tabular-nums bg-[#F7F7F8] dark:bg-[#0F0F11] border transition-all focus:outline-none ${
                    error
                      ? 'border-rose-500/60 focus:border-rose-500'
                      : otpCode.length >= MIN_OTP_LENGTH
                        ? 'border-[#F97316] ring-1 ring-[#F97316]/30'
                        : 'border-[#E4E4E7] dark:border-[#27272A] focus:border-[#F97316]'
                  }`}
                />
                <p className="text-[11px] text-center text-[#71717A]">
                  أدخل الرمز الرقمي المكوّن من 6 إلى 8 أرقام كما وصلك في البريد
                </p>
              </div>

              {error && (
                <div className="flex items-start gap-2 p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-xs text-rose-600 dark:text-rose-400">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{error}</span>
                </div>
              )}

              <button
                type="submit"
                disabled={loading || otpCode.trim().length < MIN_OTP_LENGTH}
                className="w-full py-3 rounded-xl bg-[#F97316] hover:bg-[#FB923C] text-[#111214] text-sm font-bold shadow-lg shadow-orange-500/20 flex items-center justify-center gap-2 transition-all cursor-pointer disabled:opacity-50"
              >
                {loading ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <>
                    <span>تأكيد الرمز والدخول</span>
                    <ArrowLeft className="w-4 h-4" />
                  </>
                )}
              </button>

              <div className="flex items-center justify-between pt-4 border-t border-[#E4E4E7] dark:border-[#27272A] text-xs">
                <button
                  type="button"
                  onClick={() => {
                    setStep('identity');
                    setError(null);
                    setOtpCode('');
                  }}
                  className="text-[#52525B] dark:text-[#A1A1AA] hover:text-[#111113] dark:hover:text-white cursor-pointer"
                >
                  تعديل البريد الإلكتروني
                </button>

                <button
                  type="button"
                  disabled={resendSeconds > 0 || loading}
                  onClick={() => void handleResend()}
                  className="inline-flex items-center gap-1.5 font-semibold text-[#F97316] disabled:text-[#71717A] disabled:cursor-not-allowed cursor-pointer tabular-nums"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>
                    {resendSeconds > 0
                      ? `إعادة الإرسال بعد ${formatTimer(resendSeconds)}`
                      : 'إعادة إرسال الرمز'}
                  </span>
                </button>
              </div>
            </form>
          )}

          {step === 'verified' && (
            <div className="p-8 text-center space-y-4">
              <div className="w-14 h-14 rounded-2xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-500 mx-auto flex items-center justify-center">
                <CheckCircle2 className="w-7 h-7" />
              </div>
              <div className="space-y-1.5">
                <h1 className="text-lg font-bold">
                  أهلاً بك، {fullName.trim()}!
                </h1>
                <p className="text-xs text-[#52525B] dark:text-[#A1A1AA]">
                  تم التحقق من حسابك بنجاح. جارٍ نقلك إلى الاستوديو...
                </p>
              </div>
              <div className="pt-2">
                <Loader2 className="w-5 h-5 animate-spin text-[#F97316] mx-auto" />
              </div>
            </div>
          )}
        </div>
      </main>

      {/* Footer note */}
      <footer className="text-center text-[11px] text-[#71717A]">
        ArchFlow Studio • رصيدك من الكريديت دائم ولا تنتهي صلاحيته أبداً
      </footer>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={null}>
      <LoginInner />
    </Suspense>
  );
}
