'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Layers,
  Loader2,
  Mail,
  MailCheck,
  Moon,
  RefreshCw,
  Sparkles,
  Sun,
  User,
} from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { isDisposableEmail } from '@/lib/credits/economy';
import { useWorkflowStore } from '@/store/workflowStore';

export default function LoginPage() {
  const theme = useWorkflowStore((s) => s.theme);
  const toggleTheme = useWorkflowStore((s) => s.toggleTheme);
  const setTheme = useWorkflowStore((s) => s.setTheme);

  const [sent, setSent] = useState(false);
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [resendSeconds, setResendSeconds] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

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

  const sendMagicLink = async () => {
    setError(null);

    const cleanName = fullName.trim();
    const cleanEmail = email.trim().toLowerCase();

    if (cleanName.length < 2) {
      setError('يرجى إدخال اسمك الكامل');
      return;
    }
    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setError('يرجى إدخال بريد إلكتروني صحيح');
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
      const { error: otpError } = await supabase.auth.signInWithOtp({
        email: cleanEmail,
        options: {
          shouldCreateUser: true,
          data: { full_name: cleanName },
          emailRedirectTo: `${window.location.origin}/auth/callback`,
        },
      });

      if (otpError) {
        setError(otpError.message || 'تعذر إرسال رابط الدخول إلى بريدك الإلكتروني');
        return;
      }

      setSent(true);
      setResendSeconds(60);
    } catch {
      setError('تعذر الاتصال بخدمة المصادقة');
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await sendMagicLink();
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
          {!sent ? (
            <>
              <div className="px-6 pt-6 pb-4 border-b border-[#E4E4E7] dark:border-[#28282D] space-y-2">
                <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#F97316]/12 border border-[#F97316]/30 text-[11px] font-bold text-[#F97316]">
                  <Sparkles className="w-3 h-3" />
                  <span>20 كريديت مجانية عند التسجيل الأول</span>
                </div>
                <h1 className="text-xl font-bold tracking-tight">
                  تسجيل الدخول إلى الاستوديو
                </h1>
                <p className="text-xs leading-relaxed text-[#52525B] dark:text-[#A1A1AA]">
                  أدخل اسمك وبريدك الإلكتروني وسنرسل لك رابط دخول مباشر وفوري دون الحاجة لكلمة مرور.
                </p>
              </div>

              <form onSubmit={handleSubmit} className="p-6 space-y-4">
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
                      <span>إرسال رابط الدخول</span>
                      <ArrowLeft className="w-4 h-4" />
                    </>
                  )}
                </button>
              </form>
            </>
          ) : (
            <div className="p-7 text-center space-y-5">
              <div className="w-14 h-14 rounded-2xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-500 dark:text-emerald-400 mx-auto flex items-center justify-center">
                <MailCheck className="w-7 h-7" />
              </div>

              <div className="space-y-2">
                <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 text-xs font-semibold">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>تم إرسال الرابط بنجاح</span>
                </div>

                <h1 className="text-base sm:text-lg font-bold leading-relaxed text-[#111113] dark:text-[#F4F4F5]">
                  تم إرسال رابط الدخول إلى بريدك الإلكتروني — افتح الرسالة واضغط على Sign in للدخول مباشرة إلى الاستوديو
                </h1>

                <p className="text-xs text-[#52525B] dark:text-[#A1A1AA]">
                  البريد المرسل إليه:{' '}
                  <strong dir="ltr" className="font-mono text-[#111113] dark:text-[#F4F4F5]">
                    {email.trim().toLowerCase()}
                  </strong>
                </p>
              </div>

              {error && (
                <div className="flex items-start gap-2 p-3 rounded-xl bg-red-500/10 border border-red-500/30 text-xs text-red-500 dark:text-red-400 text-right">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{error}</span>
                </div>
              )}

              <div className="flex items-center justify-between pt-4 border-t border-[#E4E4E7] dark:border-[#28282D] text-xs">
                <button
                  type="button"
                  onClick={() => {
                    setSent(false);
                    setError(null);
                  }}
                  className="text-[#52525B] dark:text-[#A1A1AA] hover:text-[#111113] dark:hover:text-white cursor-pointer"
                >
                  تعديل البريد الإلكتروني
                </button>

                <button
                  type="button"
                  disabled={resendSeconds > 0 || loading}
                  onClick={() => void sendMagicLink()}
                  className="inline-flex items-center gap-1 font-semibold text-[#F97316] disabled:opacity-50 cursor-pointer"
                >
                  {loading ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <RefreshCw className="w-3.5 h-3.5" />
                  )}
                  <span>
                    {resendSeconds > 0
                      ? `إعادة الإرسال بعد ${resendSeconds}ث`
                      : 'إعادة إرسال الرابط'}
                  </span>
                </button>
              </div>
            </div>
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
