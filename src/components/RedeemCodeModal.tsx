'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  Crown,
  Infinity as InfinityIcon,
  Loader2,
  LogIn,
  MessageCircle,
  Sparkles,
  Ticket,
  X,
} from 'lucide-react';
import { useAuthStore } from '@/store/authStore';
import {
  buildAdminWhatsAppOrderUrl,
  DEFAULT_ECONOMY_PACKAGES,
} from '@/lib/credits/economy';

interface RedeemCodeModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export function RedeemCodeModal({ isOpen, onClose }: RedeemCodeModalProps) {
  const user = useAuthStore((s) => s.user);
  const availableCredits = useAuthStore((s) => s.availableCredits);
  const packages = useAuthStore((s) => s.packages);
  const refreshWallet = useAuthStore((s) => s.refreshWallet);

  const [code, setCode] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<{
    creditsAdded: number;
    availableCredits: number;
  } | null>(null);

  if (!isOpen) return null;

  const activePackages = (packages.length > 0 ? packages : DEFAULT_ECONOMY_PACKAGES).filter(
    (p) => p.is_active !== false
  );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccess(null);

    if (!user) {
      setError('يرجى تسجيل الدخول بحسابك أولاً لشحن الرصيد');
      return;
    }

    const cleanCode = code.trim().toUpperCase();
    if (!cleanCode) {
      setError('يرجى إدخال كود الشحن');
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch('/api/redeem', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code: cleanCode }),
      });

      const json = (await res.json()) as {
        ok?: boolean;
        credits_added?: number;
        available_credits?: number;
        error?: string;
      };

      if (!res.ok || !json.ok) {
        setError(json.error || 'تعذر تفعيل الكود');
        return;
      }

      await refreshWallet();
      setSuccess({
        creditsAdded: json.credits_added ?? 0,
        availableCredits: json.available_credits ?? 0,
      });
      setCode('');
    } catch {
      setError('تعذر الاتصال بالخادم');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-3 sm:p-5 overflow-y-auto"
    >
      <div
        dir="rtl"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-4xl max-h-[92vh] overflow-y-auto arch-scroll rounded-3xl bg-[var(--af-surface)] border border-[var(--af-border-strong)] shadow-2xl"
      >
        {/* Header */}
        <div className="sticky top-0 z-10 flex items-center justify-between px-6 py-4 bg-[var(--af-surface)]/95 backdrop-blur-md border-b border-[var(--af-border)]">
          <div className="flex items-center gap-2.5">
            <span className="w-9 h-9 rounded-xl bg-[#F97316]/15 border border-[#F97316]/30 flex items-center justify-center text-[#F97316]">
              <Ticket className="w-4 h-4" />
            </span>
            <div>
              <h2 className="text-sm sm:text-base font-bold text-[var(--af-text)]">
                شحن الرصيد والباقات الدائمة
              </h2>
              <p className="text-[11px] text-[var(--af-text-muted)]">
                رصيدك ملكك للأبد — لا اشتراكات شهرية ولا انتهاء صلاحية
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            {user && (
              <div className="hidden sm:flex items-center gap-1.5 px-3 py-1 rounded-full bg-[var(--af-surface-2)] border border-[var(--af-border)] text-xs">
                <span className="text-[var(--af-text-muted)]">رصيدك:</span>
                <span className="font-mono font-bold text-[#F97316]" dir="ltr">
                  {availableCredits}
                </span>
                <span>كريديت</span>
              </div>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="إغلاق"
              className="p-1.5 rounded-lg text-[var(--af-text-muted)] hover:text-[var(--af-text)] hover:bg-[var(--af-surface-2)] cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Gate: packages & top-up are strictly for logged-in users */}
        {!user ? (
          <div className="p-8 text-center space-y-4">
            <div className="w-12 h-12 rounded-2xl bg-[#F97316]/15 text-[#F97316] mx-auto flex items-center justify-center">
              <LogIn className="w-6 h-6" />
            </div>
            <div className="space-y-1 max-w-md mx-auto">
              <h3 className="text-base font-bold text-[var(--af-text)]">
                سجّل دخولك لعرض الباقات وتفعيل أكواد الشحن
              </h3>
              <p className="text-xs text-[var(--af-text-muted)] leading-relaxed">
                عند تسجيل دخولك للمرة الأولى تحصل فوراً على 20 كريديت مجانية لتجربة جميع المحركات المعمارية بشفافية كاملة.
              </p>
            </div>
            <Link
              href="/login"
              onClick={onClose}
              className="inline-flex items-center gap-2 px-6 py-2.5 rounded-xl bg-[#F97316] hover:bg-[#FB923C] text-[#111214] text-xs font-bold shadow-lg shadow-orange-500/20"
            >
              <span>سجّل دخولك واحصل على 20 كريديت مجانية ←</span>
            </Link>
          </div>
        ) : (
          <div className="p-5 sm:p-6 space-y-6">
            {/* Section A: Voucher Code Redemption */}
            <form
              onSubmit={handleSubmit}
              className="rounded-2xl bg-[var(--af-surface-2)] border border-[var(--af-border)] p-4 space-y-3"
            >
              <div className="flex items-center justify-between flex-wrap gap-2">
                <div className="flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-[#F97316]" />
                  <h3 className="text-xs font-bold text-[var(--af-text)]">
                    تفعيل كود الشحن الفوري
                  </h3>
                </div>
                <span className="text-[11px] text-[var(--af-text-muted)]">
                  لديك كود من الإدارة؟ فعّله هنا فوراً
                </span>
              </div>

              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                <input
                  type="text"
                  dir="ltr"
                  value={code}
                  onChange={(e) => setCode(e.target.value.toUpperCase())}
                  placeholder="أدخل كود الشحن هنا... (مثال: AF-PRO-8492)"
                  className="flex-1 px-4 py-2.5 rounded-xl bg-[var(--af-surface)] border border-[var(--af-border)] text-sm font-mono text-center tracking-wider text-[var(--af-text)] focus:outline-none focus:border-[#F97316]"
                />
                <button
                  type="submit"
                  disabled={submitting}
                  className="shrink-0 inline-flex items-center justify-center gap-1.5 px-6 py-2.5 rounded-xl bg-[#F97316] hover:bg-[#FB923C] text-[#111214] text-xs font-bold shadow-lg shadow-orange-500/20 cursor-pointer disabled:opacity-60"
                >
                  {submitting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  <span>تفعيل الكود</span>
                </button>
              </div>

              {error && (
                <div className="flex items-center gap-2 px-3 py-2 rounded-xl bg-red-500/10 border border-red-500/30 text-xs text-red-400">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{error}</span>
                </div>
              )}

              {success && (
                <div className="flex items-center gap-2 px-3 py-2.5 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-xs text-emerald-400">
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  <span>
                    مبروك! تم شحن <strong dir="ltr">+{success.creditsAdded}</strong> كريديت بنجاح.
                    رصيدك الدائم الآن:{' '}
                    <strong dir="ltr">{success.availableCredits}</strong> كريديت.
                  </span>
                </div>
              )}
            </form>

            {/* Section B: Side-by-Side Non-Expiring Packages */}
            <div className="space-y-3">
              <div className="flex items-center justify-between flex-wrap gap-2">
                <h3 className="text-sm font-bold text-[var(--af-text)]">
                  اختر باقتك الدائمة (1 كريديت = 1 مسودة Flux 3 Klein)
                </h3>
                <span className="inline-flex items-center gap-1 text-[11px] text-emerald-400 font-medium">
                  <InfinityIcon className="w-3.5 h-3.5" />
                  <span>جميع الباقات دائمة ولا تنتهي صلاحيتها</span>
                </span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {activePackages.map((pkg) => {
                  const totalCredits = pkg.base_credits + pkg.bonus_credits;
                  const waUrl = buildAdminWhatsAppOrderUrl({
                    studentName: user.fullName,
                    studentEmail: user.email,
                    pkg,
                  });

                  return (
                    <div
                      key={pkg.slug}
                      className={`relative rounded-2xl p-5 flex flex-col justify-between gap-4 border transition-all ${
                        pkg.is_popular
                          ? 'bg-[#F97316]/[0.07] border-[#F97316] shadow-xl shadow-orange-500/10'
                          : 'bg-[var(--af-surface-2)] border-[var(--af-border)]'
                      }`}
                    >
                      {pkg.is_popular && (
                        <div className="absolute -top-3 left-4 inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#F97316] text-[#111214] text-[10px] font-bold shadow">
                          <Crown className="w-3 h-3" />
                          <span>الأكثر طلباً</span>
                        </div>
                      )}

                      <div className="space-y-3">
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <h4 className="text-sm font-bold text-[var(--af-text)]">
                              {pkg.name_ar}
                            </h4>
                            <p className="text-[11px] text-[var(--af-text-muted)] mt-0.5">
                              {pkg.subtitle_ar}
                            </p>
                          </div>
                          <div className="text-left shrink-0" dir="ltr">
                            <span className="text-2xl font-extrabold font-mono text-[var(--af-text)]">
                              ${pkg.price_usd}
                            </span>
                          </div>
                        </div>

                        <div className="p-3 rounded-xl bg-[var(--af-surface)] border border-[var(--af-border)] space-y-1">
                          <div className="flex items-center justify-between">
                            <span className="text-xs font-bold text-[var(--af-text)]">
                              <span className="font-mono text-base text-[#F97316]" dir="ltr">
                                {totalCredits.toLocaleString()}
                              </span>{' '}
                              كريديت
                            </span>
                            {pkg.bonus_credits > 0 && (
                              <span
                                dir="ltr"
                                className="px-2 py-0.5 rounded-full bg-emerald-500/15 border border-emerald-500/30 text-[10px] font-bold text-emerald-400"
                              >
                                +{pkg.bonus_credits} هدية
                              </span>
                            )}
                          </div>
                          <div className="text-[10px] text-[var(--af-text-muted)]">
                            ~{Math.floor(totalCredits / 4)} رندر Flux 3 • ~
                            {Math.floor(totalCredits / 12)} لقطة 4K Nano Banana Pro
                          </div>
                        </div>

                        <ul className="space-y-2 text-[11px] text-[var(--af-text-muted)]">
                          {pkg.features_ar.map((feat, i) => (
                            <li key={i} className="flex items-start gap-2">
                              <Check className="w-3.5 h-3.5 text-emerald-400 shrink-0 mt-0.5" />
                              <span className="leading-snug">{feat}</span>
                            </li>
                          ))}
                        </ul>
                      </div>

                      <a
                        href={waUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className={`w-full py-2.5 px-3 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition-all ${
                          pkg.is_popular
                            ? 'bg-[#F97316] hover:bg-[#FB923C] text-[#111214] shadow-md shadow-orange-500/20'
                            : 'bg-emerald-600 hover:bg-emerald-500 text-white'
                        }`}
                      >
                        <MessageCircle className="w-4 h-4" />
                        <span>اطلب كود الباقة via واتساب</span>
                      </a>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
