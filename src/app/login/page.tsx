'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Layers,
  Loader2,
  Mail,
  Moon,
  Phone,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Sun,
  User,
} from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import {
  ARAB_COUNTRY_CODES,
  formatWhatsAppE164,
  isDisposableEmail,
} from '@/lib/credits/economy';
import { useWorkflowStore } from '@/store/workflowStore';
import { useAuthStore } from '@/store/authStore';

export default function LoginPage() {
  const router = useRouter();
  const theme = useWorkflowStore((s) => s.theme);
  const toggleTheme = useWorkflowStore((s) => s.toggleTheme);
  const setTheme = useWorkflowStore((s) => s.setTheme);
  const initializeAuth = useAuthStore((s) => s.initializeAuth);

  const [step, setStep] = useState<'details' | 'otp'>('details');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [countryCode, setCountryCode] = useState<string>('+963');
  const [localPhone, setLocalPhone] = useState('');

  const [otpDigits, setOtpDigits] = useState<string[]>(['', '', '', '', '', '']);
  const otpRefs = useRef<Array<HTMLInputElement | null>>([]);
  const [resendSeconds, setResendSeconds] = useState(0);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem('archflow-theme');
      if (saved === 'light' || saved === 'dark') {
        setTheme(saved);
      }
    } catch {
      // ignore
    }
  }, [setTheme]);

  useEffect(() => {
    if (resendSeconds <= 0) return;
    const id = setInterval(() => {
      setResendSeconds((s) => (s > 0 ? s - 1 : 0));
    }, 1000);
    return () => clearInterval(id);
  }, [resendSeconds]);

  useEffect(() => {
    if (step === 'otp') {
      requestAnimationFrame(() => {
        otpRefs.current[0]?.focus();
      });
    }
  }, [step]);

  const sendOtpCode = async () => {
    setError(null);
    setInfo(null);

    const cleanName = fullName.trim();
    const cleanEmail = email.trim().toLowerCase();
    const cleanDigits = localPhone.replace(/[^\d]/g, '').replace(/^0+/, '');

    if (cleanName.length < 2) {
      setError('يرجى إدخال اسمك الكامل');
      return;
    }
    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setError('يرجى إدخال بريد إلكتروني صحيح');
      return;
    }
    if (isDisposableEmail(cleanEmail)) {
      setError('عذراً، لا يُسمح باستخدام البريد الإلكتروني المؤقت. يرجى استخدام بريدك الشخصي.');
      return;
    }
    if (cleanDigits.length < 7 || cleanDigits.length > 13) {
      setError('يرجى إدخال رقم واتساب صحيح لتفعيل رصيد التجربة المجاني');
      return;
    }

    const whatsappE164 = formatWhatsAppE164(countryCode, cleanDigits);

    setLoading(true);
    try {
      const supabase = createClient();
      const { error: otpError } = await supabase.auth.signInWithOtp({
        email: cleanEmail,
        options: {
          shouldCreateUser: true,
          data: {
            full_name: cleanName,
            whatsapp: whatsappE164,
          },
        },
      });

      if (otpError) {
        setError(otpError.message || 'تعذر إرسال رمز التحقق إلى بريدك الإلكتروني');
        return;
      }

      setStep('otp');
      setOtpDigits(['', '', '', '', '', '']);
      setResendSeconds(60);
      setInfo(`تم إرسال رمز تحقق من 6 أرقام إلى ${cleanEmail}`);
    } catch {
      setError('تعذر الاتصال بخدمة المصادقة');
    } finally {
      setLoading(false);
    }
  };

  const handleStep1Submit = async (e: React.FormEvent) => {
    e.preventDefault();
    await sendOtpCode();
  };

  const handleOtpChange = (index: number, raw: string) => {
    const cleaned = raw.replace(/[^\d]/g, '');
    if (!cleaned) {
      const next = [...otpDigits];
      next[index] = '';
      setOtpDigits(next);
      return;
    }
    if (cleaned.length > 1) {
      const pasted = cleaned.slice(0, 6).split('');
      const next = ['', '', '', '', '', ''];
      pasted.forEach((d, i) => {
        next[i] = d;
      });
      setOtpDigits(next);
      const focusIdx = Math.min(5, pasted.length);
      otpRefs.current[focusIdx]?.focus();
      return;
    }
    const next = [...otpDigits];
    next[index] = cleaned;
    setOtpDigits(next);
    if (index < 5) {
      otpRefs.current[index + 1]?.focus();
    }
  };

  const handleOtpKeyDown = (index: number, e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Backspace' && !otpDigits[index] && index > 0) {
      otpRefs.current[index - 1]?.focus();
    }
  };

  const handleOtpPaste = (e: React.ClipboardEvent<HTMLInputElement>) => {
    e.preventDefault();
    const pasted = e.clipboardData
      .getData('text')
      .replace(/[^\d]/g, '')
      .slice(0, 6);
    if (!pasted) return;
    const next = ['', '', '', '', '', ''];
    pasted.split('').forEach((d, i) => {
      next[i] = d;
    });
    setOtpDigits(next);
    otpRefs.current[Math.min(5, pasted.length)]?.focus();
  };

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const token = otpDigits.join('');
    if (token.length !== 6) {
      setError('يرجى إدخال رمز التحقق المكوّن من 6 أرقام');
      return;
    }

    setLoading(true);
    try {
      const supabase = createClient();
      const { error: verifyError } = await supabase.auth.verifyOtp({
        email: email.trim().toLowerCase(),
        token,
        type: 'email',
      });

      if (verifyError) {
        setError('رمز التحقق غير صحيح أو منتهي الصلاحية، يرجى المحاولة مجدداً');
        return;
      }

      await initializeAuth();

      // Check wallet to see if free trial was already claimed on this WhatsApp number
      let trialClaimed = false;
      try {
        const walletRes = await fetch('/api/wallet', { cache: 'no-store' });
        if (walletRes.ok) {
          const wJson = (await walletRes.json()) as {
            available_credits?: number;
            transactions?: Array<{ type: string }>;
          };
          const hasAnyTx = Array.isArray(wJson.transactions) && wJson.transactions.length > 0;
          if ((wJson.available_credits ?? 0) === 0 && !hasAnyTx) {
            trialClaimed = true;
          }
        }
      } catch {
        // ignore
      }

      router.replace(trialClaimed ? '/studio?trial_claimed=1' : '/studio');
    } catch {
      setError('تعذر التحقق من الرمز، يرجى المحاولة مرة أخرى');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      dir="rtl"
      className="min-h-screen h-screen overflow-y-auto bg-[#F7F7F8] dark:bg-[#141416] text-[#111113] dark:text-[#F4F4F5] flex flex-col justify-between p-4 sm:p-6 transition-colors"
    >
      {/* Top minimal bar */}
      <div className="w-full max-w-5xl mx-auto flex items-center justify-between">
        <Link
          href="/"
          className="inline-flex items-center gap-2 text-sm font-semibold text-[#111113] dark:text-[#F4F4F5]"
        >
          <span className="w-8 h-8 rounded-lg bg-[#F97316] text-[#111214] flex items-center justify-center">
            <Layers className="w-4 h-4 stroke-[2.25]" />
          </span>
          <span>ArchFlow Studio</span>
        </Link>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={toggleTheme}
            aria-label="تبديل الوضع الليلي والنهاري"
            className="w-9 h-9 rounded-full bg-white dark:bg-[#1B1B1F] border border-[#E4E4E7] dark:border-[#28282D] flex items-center justify-center text-[#52525B] dark:text-[#A1A1AA] hover:text-[#F97316] cursor-pointer"
          >
            {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white dark:bg-[#1B1B1F] border border-[#E4E4E7] dark:border-[#28282D] text-xs font-medium text-[#52525B] dark:text-[#A1A1AA] hover:text-[#111113] dark:hover:text-white"
          >
            <ArrowRight className="w-3.5 h-3.5" />
            <span>الرئيسية</span>
          </Link>
        </div>
      </div>

      {/* Main Centered Auth Card */}
      <div className="w-full max-w-md mx-auto my-8">
        <div className="rounded-3xl bg-white dark:bg-[#1B1B1F] border border-[#E4E4E7] dark:border-[#28282D] shadow-2xl overflow-hidden">
          <div className="px-6 pt-6 pb-4 border-b border-[#E4E4E7] dark:border-[#28282D] space-y-2">
            <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#F97316]/12 border border-[#F97316]/30 text-[11px] font-bold text-[#F97316]">
              <Sparkles className="w-3 h-3" />
              <span>20 كريديت مجانية عند التفعيل الأول</span>
            </div>
            <h1 className="text-xl font-bold tracking-tight">
              {step === 'details' ? 'تسجيل الدخول وتفعيل حسابك' : 'أدخل رمز التحقق (OTP)'}
            </h1>
            <p className="text-xs leading-relaxed text-[#52525B] dark:text-[#A1A1AA]">
              {step === 'details'
                ? 'رصيدك ملكك للأبد دون اشتراكات شهرية وهمية. أدخل بياناتك لاستلام رمز التفعيل على بريدك الإلكتروني.'
                : 'أرسلنا رمزاً مكوّناً من 6 أرقام إلى بريدك الإلكتروني لتأكيد الدخول الفوري إلى الاستوديو.'}
            </p>
          </div>

          {step === 'details' ? (
            <form onSubmit={handleStep1Submit} className="p-6 space-y-4">
              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-[#52525B] dark:text-[#A1A1AA]">
                  الاسم الكامل
                </label>
                <div className="relative">
                  <User className="w-4 h-4 text-[#71717A] absolute right-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="مثال: م. أحمد الخطيب"
                    className="w-full pr-10 pl-3 py-2.5 rounded-xl bg-[#F7F7F8] dark:bg-[#141416] border border-[#E4E4E7] dark:border-[#28282D] text-sm focus:outline-none focus:border-[#F97316]"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-[#52525B] dark:text-[#A1A1AA]">
                  البريد الإلكتروني
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-[#71717A] absolute right-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="email"
                    dir="ltr"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="architect@gmail.com"
                    className="w-full pr-10 pl-3 py-2.5 rounded-xl bg-[#F7F7F8] dark:bg-[#141416] border border-[#E4E4E7] dark:border-[#28282D] text-sm text-left focus:outline-none focus:border-[#F97316]"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-[#52525B] dark:text-[#A1A1AA]">
                  رقم الواتساب (لتفعيل التجربة المجانية)
                </label>
                <div className="flex items-center gap-2" dir="ltr">
                  <select
                    value={countryCode}
                    onChange={(e) => setCountryCode(e.target.value)}
                    aria-label="رمز الدولة"
                    className="w-32 shrink-0 px-2.5 py-2.5 rounded-xl bg-[#F7F7F8] dark:bg-[#141416] border border-[#E4E4E7] dark:border-[#28282D] text-xs font-mono focus:outline-none focus:border-[#F97316] cursor-pointer"
                  >
                    {ARAB_COUNTRY_CODES.map((c) => (
                      <option key={c.code} value={c.code}>
                        {c.flag} {c.code}
                      </option>
                    ))}
                  </select>
                  <div className="relative flex-1">
                    <Phone className="w-4 h-4 text-[#71717A] absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="tel"
                      required
                      inputMode="numeric"
                      value={localPhone}
                      onChange={(e) => setLocalPhone(e.target.value)}
                      placeholder="9XXXXXXXX"
                      className="w-full pl-9 pr-3 py-2.5 rounded-xl bg-[#F7F7F8] dark:bg-[#141416] border border-[#E4E4E7] dark:border-[#28282D] text-sm font-mono focus:outline-none focus:border-[#F97316]"
                    />
                  </div>
                </div>
                <p className="text-[11px] text-[#71717A]">
                  تُمنح الـ 20 كريديت المجانية مرة واحدة لكل رقم واتساب فريد.
                </p>
              </div>

              {error && (
                <div className="flex items-start gap-2 p-3 rounded-xl bg-red-500/10 border border-red-500/30 text-xs text-red-500 dark:text-red-400">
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
                    <span>إرسال رمز التحقق والمتابعة</span>
                    <ArrowLeft className="w-4 h-4" />
                  </>
                )}
              </button>
            </form>
          ) : (
            <form onSubmit={handleVerifyOtp} className="p-6 space-y-5">
              {info && (
                <div className="flex items-start gap-2 p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-xs text-emerald-600 dark:text-emerald-400">
                  <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{info}</span>
                </div>
              )}

              <div className="space-y-2">
                <label className="block text-xs font-semibold text-center text-[#52525B] dark:text-[#A1A1AA]">
                  أدخل الأرقام الستة من بريدك الإلكتروني
                </label>
                <div className="flex items-center justify-center gap-2" dir="ltr">
                  {otpDigits.map((digit, idx) => (
                    <input
                      key={idx}
                      ref={(el) => {
                        otpRefs.current[idx] = el;
                      }}
                      type="text"
                      inputMode="numeric"
                      maxLength={6}
                      value={digit}
                      onChange={(e) => handleOtpChange(idx, e.target.value)}
                      onKeyDown={(e) => handleOtpKeyDown(idx, e)}
                      onPaste={handleOtpPaste}
                      aria-label={`الرقم ${idx + 1}`}
                      className="w-11 h-12 rounded-xl bg-[#F7F7F8] dark:bg-[#141416] border border-[#E4E4E7] dark:border-[#28282D] focus:border-[#F97316] text-center text-lg font-mono font-bold focus:outline-none"
                    />
                  ))}
                </div>
              </div>

              {error && (
                <div className="flex items-start gap-2 p-3 rounded-xl bg-red-500/10 border border-red-500/30 text-xs text-red-500 dark:text-red-400">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{error}</span>
                </div>
              )}

              <button
                type="submit"
                disabled={loading || otpDigits.join('').length !== 6}
                className="w-full py-3 rounded-xl bg-[#F97316] hover:bg-[#FB923C] text-[#111214] text-sm font-bold shadow-lg shadow-orange-500/20 flex items-center justify-center gap-2 transition-all cursor-pointer disabled:opacity-60"
              >
                {loading ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <>
                    <ShieldCheck className="w-4 h-4" />
                    <span>تأكيد والدخول إلى الاستوديو</span>
                  </>
                )}
              </button>

              <div className="flex items-center justify-between pt-2 border-t border-[#E4E4E7] dark:border-[#28282D] text-xs">
                <button
                  type="button"
                  onClick={() => {
                    setStep('details');
                    setError(null);
                    setInfo(null);
                  }}
                  className="text-[#52525B] dark:text-[#A1A1AA] hover:text-[#111113] dark:hover:text-white cursor-pointer"
                >
                  تعديل الإيميل أو الرقم
                </button>

                <button
                  type="button"
                  disabled={resendSeconds > 0 || loading}
                  onClick={() => void sendOtpCode()}
                  className="inline-flex items-center gap-1 font-semibold text-[#F97316] disabled:opacity-50 cursor-pointer"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>
                    {resendSeconds > 0
                      ? `إعادة الإرسال بعد ${resendSeconds}ث`
                      : 'إعادة إرسال الرمز'}
                  </span>
                </button>
              </div>
            </form>
          )}
        </div>
      </div>

      {/* Footer note */}
      <div className="text-center text-[11px] text-[#71717A]">
        ArchFlow Studio • رصيدك دائم ولا تنتهي صلاحيته أبداً
      </div>
    </div>
  );
}
