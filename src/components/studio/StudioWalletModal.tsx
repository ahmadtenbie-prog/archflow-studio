'use client';

import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  Coins,
  History,
  Loader2,
  MessageCircle,
  Sparkles,
  Ticket,
  Wallet,
  X,
} from 'lucide-react';
import {
  type StudioPackage,
  type StudioTransactionType,
  useStudioHudStore,
} from '@/store/studioHudStore';

const TX_TYPE_META: Record<
  StudioTransactionType,
  { labelAr: string; badgeClass: string }
> = {
  trial_grant: {
    labelAr: 'هدية ترحيبية',
    badgeClass:
      'bg-emerald-500/15 text-emerald-500 dark:text-emerald-300 border-emerald-500/30',
  },
  voucher_redemption: {
    labelAr: 'شحن بكود',
    badgeClass: 'bg-[#F97316]/15 text-[#F97316] border-[#F97316]/30',
  },
  generation_deduction: {
    labelAr: 'توليد صورة',
    badgeClass:
      'bg-rose-500/12 text-rose-500 dark:text-rose-300 border-rose-500/30',
  },
  generation_refund: {
    labelAr: 'استرجاع تلقائي',
    badgeClass:
      'bg-emerald-500/15 text-emerald-500 dark:text-emerald-300 border-emerald-500/30',
  },
  admin_adjustment: {
    labelAr: 'تعديل إداري',
    badgeClass:
      'bg-sky-500/15 text-sky-500 dark:text-sky-300 border-sky-500/30',
  },
};

function buildWhatsAppOrderUrl(params: {
  fullName: string;
  email: string;
  pkg: StudioPackage;
}): string {
  const rawNumber = (process.env.NEXT_PUBLIC_WHATSAPP_NUMBER ?? '').replace(
    /[^\d]/g,
    ''
  );
  const totalCredits = params.pkg.baseCredits + params.pkg.bonusCredits;
  const studentName = params.fullName.trim() || params.email || 'طالب ArchFlow';
  const message = [
    'مرحباً، أرغب بطلب كود شحن لـ ArchFlow Studio:',
    `• الاسم الكامل: ${studentName}`,
    `• البريد الإلكتروني: ${params.email}`,
    `• الباقة المطلوبة: ${params.pkg.nameAr} (${params.pkg.nameEn}) — ${totalCredits} كريديت`,
    `• السعر: $${params.pkg.priceUsd}`,
  ].join('\n');

  const encoded = encodeURIComponent(message);
  return rawNumber
    ? `https://wa.me/${rawNumber}?text=${encoded}`
    : `https://wa.me/?text=${encoded}`;
}

export function StudioWalletModal() {
  const isOpen = useStudioHudStore((s) => s.walletModalOpen);
  const activeTab = useStudioHudStore((s) => s.walletModalTab);
  const closeWalletModal = useStudioHudStore((s) => s.closeWalletModal);
  const setWalletModalTab = useStudioHudStore((s) => s.setWalletModalTab);
  const user = useStudioHudStore((s) => s.user);
  const creditsBalance = useStudioHudStore((s) => s.creditsBalance);
  const packages = useStudioHudStore((s) => s.packages);
  const transactions = useStudioHudStore((s) => s.transactions);
  const transactionsTotal = useStudioHudStore((s) => s.transactionsTotal);
  const transactionsHasMore = useStudioHudStore((s) => s.transactionsHasMore);
  const transactionsLoading = useStudioHudStore((s) => s.transactionsLoading);
  const transactionsError = useStudioHudStore((s) => s.transactionsError);
  const fetchTransactions = useStudioHudStore((s) => s.fetchTransactions);
  const redeemVoucher = useStudioHudStore((s) => s.redeemVoucher);

  const [voucherInput, setVoucherInput] = useState('');
  const [redeeming, setRedeeming] = useState(false);
  const [voucherFeedback, setVoucherFeedback] = useState<{
    kind: 'success' | 'error';
    message: string;
  } | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        closeWalletModal();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, closeWalletModal]);

  if (!isOpen) return null;

  const handleRedeem = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = voucherInput.trim().toUpperCase();
    if (!cleaned) {
      setVoucherFeedback({
        kind: 'error',
        message: 'يرجى إدخال كود الشحن أولاً',
      });
      return;
    }

    setRedeeming(true);
    setVoucherFeedback(null);
    const result = await redeemVoucher(cleaned);
    setRedeeming(false);

    if (result.ok) {
      setVoucherInput('');
      setVoucherFeedback({ kind: 'success', message: result.messageAr });
    } else {
      setVoucherFeedback({ kind: 'error', message: result.messageAr });
    }
  };

  return (
    <div
      dir="rtl"
      role="dialog"
      aria-modal="true"
      aria-label="محفظة الكريديت والباقات"
      onClick={closeWalletModal}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-3 sm:p-5"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-4xl max-h-[90vh] flex flex-col rounded-3xl bg-[var(--af-surface)] border border-[var(--af-border-strong)] shadow-2xl overflow-hidden text-[var(--af-text)]"
      >
        {/* Modal Header */}
        <div className="px-5 py-4 border-b border-[var(--af-border)] flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-[#F97316]/15 border border-[#F97316]/30 text-[#F97316] flex items-center justify-center">
              <Wallet className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-base font-bold leading-tight">
                محفظة الكريديت
              </h2>
              <p className="text-[11px] text-[var(--af-text-muted)]">
                رصيدك دائم لا تنتهي صلاحيته أبداً
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[var(--af-surface-2)] border border-[var(--af-border)] text-xs">
              <Coins className="w-3.5 h-3.5 text-[#F97316]" />
              <span dir="ltr" className="font-mono font-bold tabular-nums">
                {creditsBalance}
              </span>
              <span className="text-[var(--af-text-muted)]">كريديت</span>
            </div>

            <button
              type="button"
              onClick={closeWalletModal}
              aria-label="إغلاق النافذة"
              className="w-8 h-8 rounded-full bg-[var(--af-surface-2)] hover:bg-[var(--af-surface-elevated)] border border-[var(--af-border)] flex items-center justify-center text-[var(--af-text-muted)] hover:text-[var(--af-text)] cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Modal Tabs */}
        <div className="px-5 pt-3 border-b border-[var(--af-border)] flex items-center gap-2">
          <button
            type="button"
            onClick={() => setWalletModalTab('topup')}
            className={`inline-flex items-center gap-1.5 px-4 py-2.5 text-xs font-bold border-b-2 transition-colors cursor-pointer ${
              activeTab === 'topup'
                ? 'border-[#F97316] text-[#F97316]'
                : 'border-transparent text-[var(--af-text-muted)] hover:text-[var(--af-text)]'
            }`}
          >
            <Ticket className="w-3.5 h-3.5" />
            <span>شحن الرصيد</span>
          </button>

          <button
            type="button"
            onClick={() => setWalletModalTab('history')}
            className={`inline-flex items-center gap-1.5 px-4 py-2.5 text-xs font-bold border-b-2 transition-colors cursor-pointer ${
              activeTab === 'history'
                ? 'border-[#F97316] text-[#F97316]'
                : 'border-transparent text-[var(--af-text-muted)] hover:text-[var(--af-text)]'
            }`}
          >
            <History className="w-3.5 h-3.5" />
            <span>سجل العمليات</span>
            {transactionsTotal > 0 && (
              <span
                dir="ltr"
                className="px-1.5 py-0.5 rounded-full bg-[var(--af-surface-2)] text-[10px] font-mono tabular-nums"
              >
                {transactionsTotal}
              </span>
            )}
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 overflow-y-auto arch-scroll p-5">
          {activeTab === 'topup' ? (
            <div className="space-y-6">
              {/* Section A: Voucher Redemption Bar */}
              <div className="rounded-2xl bg-[var(--af-surface-2)] border border-[var(--af-border)] p-4 space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1">
                  <div className="flex items-center gap-2">
                    <Ticket className="w-4 h-4 text-[#F97316]" />
                    <h3 className="text-sm font-bold">تفعيل كود شحن</h3>
                  </div>
                  <span className="text-[11px] text-[var(--af-text-muted)]">
                    أدخل كود الشحن لإضافة الكريديت فوراً إلى رصيدك
                  </span>
                </div>

                <form
                  onSubmit={handleRedeem}
                  className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5"
                >
                  <input
                    type="text"
                    dir="ltr"
                    value={voucherInput}
                    onChange={(e) => {
                      setVoucherInput(e.target.value.toUpperCase());
                      if (voucherFeedback) setVoucherFeedback(null);
                    }}
                    placeholder="ARCH-XXXX-XXXX"
                    aria-label="كود الشحن"
                    className="flex-1 px-4 py-2.5 rounded-xl bg-[var(--af-surface)] border border-[var(--af-border-strong)] font-mono text-sm tracking-wider uppercase text-left focus:outline-none focus:border-[#F97316]"
                  />

                  <button
                    type="submit"
                    disabled={redeeming}
                    className="px-5 py-2.5 rounded-xl bg-[#F97316] hover:bg-[#FB923C] text-[#111214] text-xs sm:text-sm font-bold shadow-md shadow-orange-500/20 inline-flex items-center justify-center gap-2 transition-all cursor-pointer disabled:opacity-60 shrink-0"
                  >
                    {redeeming ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <Sparkles className="w-4 h-4" />
                    )}
                    <span>تفعيل الكود</span>
                  </button>
                </form>

                {voucherFeedback && (
                  <div
                    className={`flex items-start gap-2 px-3.5 py-2.5 rounded-xl border text-xs ${
                      voucherFeedback.kind === 'success'
                        ? 'bg-emerald-500/12 border-emerald-500/35 text-emerald-600 dark:text-emerald-300'
                        : 'bg-rose-500/12 border-rose-500/35 text-rose-600 dark:text-rose-300'
                    }`}
                  >
                    {voucherFeedback.kind === 'success' ? (
                      <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                    ) : (
                      <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                    )}
                    <span>{voucherFeedback.message}</span>
                  </div>
                )}
              </div>

              {/* Section B: 3-Column Non-Expiring Packages Grid (Live public.packages) */}
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-sm font-bold">باقات الكريديت الدائمة</h3>
                  <span className="text-[11px] text-[var(--af-text-muted)]">
                    بدون اشتراك شهري • اطلب الكود عبر واتساب
                  </span>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  {packages.map((pkg) => {
                    const totalCredits = pkg.baseCredits + pkg.bonusCredits;
                    const whatsappHref = buildWhatsAppOrderUrl({
                      fullName: user.fullName,
                      email: user.email,
                      pkg,
                    });

                    return (
                      <div
                        key={pkg.id}
                        className={`relative rounded-2xl p-5 flex flex-col justify-between gap-5 border transition-all ${
                          pkg.isPopular
                            ? 'bg-[#F97316]/[0.06] border-[#F97316] shadow-xl shadow-orange-500/10'
                            : 'bg-[var(--af-surface-2)] border-[var(--af-border)]'
                        }`}
                      >
                        {pkg.isPopular && (
                          <span className="absolute -top-2.5 left-4 px-2.5 py-0.5 rounded-full bg-[#F97316] text-[#111214] text-[10px] font-bold shadow-md">
                            الأكثر طلباً
                          </span>
                        )}

                        <div className="space-y-4">
                          {/* Title & Price */}
                          <div className="flex items-start justify-between gap-2">
                            <div>
                              <div className="flex items-center gap-1.5">
                                <h4 className="text-sm font-bold">
                                  {pkg.nameAr}
                                </h4>
                                <span
                                  dir="ltr"
                                  className="text-[11px] font-mono text-[var(--af-text-muted)]"
                                >
                                  {pkg.nameEn}
                                </span>
                              </div>
                              <p className="text-[11px] text-[var(--af-text-muted)] mt-1 leading-relaxed">
                                {pkg.subtitleAr}
                              </p>
                            </div>

                            <div
                              dir="ltr"
                              className="text-2xl font-mono font-bold tabular-nums text-[var(--af-text)] shrink-0"
                            >
                              ${pkg.priceUsd}
                            </div>
                          </div>

                          {/* Credits Breakdown */}
                          <div className="rounded-xl bg-[var(--af-surface)] border border-[var(--af-border)] px-3 py-2.5 space-y-1">
                            <div className="flex items-baseline gap-1.5">
                              <span
                                dir="ltr"
                                className="text-xl font-mono font-bold tabular-nums text-[#F97316]"
                              >
                                {totalCredits}
                              </span>
                              <span className="text-xs font-semibold">
                                كريديت
                              </span>
                            </div>

                            <div className="text-[11px] text-[var(--af-text-muted)]">
                              {pkg.bonusCredits > 0 ? (
                                <span>
                                  <span dir="ltr" className="font-mono">
                                    {pkg.baseCredits} + {pkg.bonusCredits}
                                  </span>{' '}
                                  مجاناً
                                </span>
                              ) : (
                                <span>
                                  <span dir="ltr" className="font-mono">
                                    {pkg.baseCredits} + 0
                                  </span>{' '}
                                  كريديت أساسي
                                </span>
                              )}
                            </div>
                          </div>

                          {/* Features */}
                          <ul className="space-y-2">
                            {pkg.featuresAr.map((feat) => (
                              <li
                                key={feat}
                                className="flex items-start gap-2 text-[11px] text-[var(--af-text-muted)]"
                              >
                                <Check className="w-3.5 h-3.5 text-emerald-500 shrink-0 mt-0.5" />
                                <span>{feat}</span>
                              </li>
                            ))}
                          </ul>
                        </div>

                        {/* WhatsApp CTA */}
                        <a
                          href={whatsappHref}
                          target="_blank"
                          rel="noopener noreferrer"
                          className={`w-full py-2.5 px-4 rounded-xl text-xs font-bold inline-flex items-center justify-center gap-2 transition-all ${
                            pkg.isPopular
                              ? 'bg-[#F97316] hover:bg-[#FB923C] text-[#111214] shadow-lg shadow-orange-500/20'
                              : 'bg-[var(--af-surface)] hover:bg-[var(--af-surface-elevated)] border border-[var(--af-border-strong)] text-[var(--af-text)]'
                          }`}
                        >
                          <MessageCircle className="w-3.5 h-3.5" />
                          <span>اطلب كود الشحن</span>
                        </a>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          ) : (
            /* Tab 2: Live Paginated Transaction History */
            <div className="space-y-4">
              {transactionsError && (
                <div className="flex items-start gap-2 px-3.5 py-2.5 rounded-xl bg-rose-500/12 border border-rose-500/35 text-xs text-rose-500 dark:text-rose-300">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{transactionsError}</span>
                </div>
              )}

              {transactionsLoading && transactions.length === 0 ? (
                <div className="py-14 flex flex-col items-center justify-center gap-2 text-xs text-[var(--af-text-muted)]">
                  <Loader2 className="w-5 h-5 animate-spin text-[#F97316]" />
                  <span>جاري تحميل سجل العمليات...</span>
                </div>
              ) : transactions.length === 0 ? (
                <div className="py-14 text-center space-y-2">
                  <History className="w-8 h-8 text-[var(--af-text-subtle)] mx-auto" />
                  <p className="text-sm font-semibold">لا توجد عمليات مسجلة بعد</p>
                  <p className="text-xs text-[var(--af-text-muted)]">
                    ستظهر هنا جميع عمليات الشحن والتوليد والاسترجاع التلقائي.
                  </p>
                </div>
              ) : (
                <>
                  <div className="rounded-2xl border border-[var(--af-border)] overflow-x-auto">
                    <table className="w-full text-right border-collapse text-xs">
                      <thead>
                        <tr className="bg-[var(--af-surface-2)] border-b border-[var(--af-border)] text-[11px] text-[var(--af-text-muted)]">
                          <th className="py-3 px-3.5 font-semibold whitespace-nowrap">
                            العملية
                          </th>
                          <th className="py-3 px-3.5 font-semibold">التفاصيل</th>
                          <th className="py-3 px-3.5 font-semibold whitespace-nowrap">
                            الكريديت
                          </th>
                          <th className="py-3 px-3.5 font-semibold whitespace-nowrap">
                            الرصيد بعد العملية
                          </th>
                          <th className="py-3 px-3.5 font-semibold whitespace-nowrap">
                            التاريخ
                          </th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[var(--af-border)]">
                        {transactions.map((tx) => {
                          const meta = TX_TYPE_META[tx.type] ?? {
                            labelAr: tx.type,
                            badgeClass:
                              'bg-zinc-500/15 text-zinc-400 border-zinc-500/30',
                          };
                          const isPositive = tx.creditsDelta > 0;
                          return (
                            <tr
                              key={tx.id}
                              className="hover:bg-[var(--af-surface-2)]/60 transition-colors"
                            >
                              <td className="py-3 px-3.5 whitespace-nowrap">
                                <span
                                  className={`inline-flex items-center px-2 py-0.5 rounded-full border text-[10px] font-semibold ${meta.badgeClass}`}
                                >
                                  {meta.labelAr}
                                </span>
                              </td>
                              <td className="py-3 px-3.5 text-[var(--af-text)] max-w-xs truncate">
                                {tx.details}
                              </td>
                              <td className="py-3 px-3.5 whitespace-nowrap">
                                <span
                                  dir="ltr"
                                  className={`inline-block font-mono font-bold tabular-nums ${
                                    isPositive
                                      ? 'text-emerald-500 dark:text-emerald-400'
                                      : 'text-rose-500 dark:text-rose-400'
                                  }`}
                                >
                                  {isPositive
                                    ? `+${tx.creditsDelta}`
                                    : tx.creditsDelta}
                                </span>
                              </td>
                              <td className="py-3 px-3.5 whitespace-nowrap">
                                <span
                                  dir="ltr"
                                  className="font-mono font-semibold tabular-nums text-[var(--af-text)]"
                                >
                                  {tx.balanceAfter}
                                </span>
                              </td>
                              <td className="py-3 px-3.5 whitespace-nowrap text-[11px] text-[var(--af-text-muted)]">
                                {new Date(tx.createdAt).toLocaleString(
                                  'ar-EG',
                                  {
                                    month: 'short',
                                    day: 'numeric',
                                    hour: '2-digit',
                                    minute: '2-digit',
                                  }
                                )}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>

                  {transactionsHasMore && (
                    <div className="flex justify-center pt-1">
                      <button
                        type="button"
                        disabled={transactionsLoading}
                        onClick={() => void fetchTransactions(false)}
                        className="inline-flex items-center gap-2 px-5 py-2 rounded-xl bg-[var(--af-surface-2)] hover:bg-[var(--af-surface-elevated)] border border-[var(--af-border-strong)] text-xs font-semibold text-[var(--af-text)] transition-colors cursor-pointer disabled:opacity-60"
                      >
                        {transactionsLoading && (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        )}
                        <span>عرض المزيد</span>
                      </button>
                    </div>
                  )}
                </>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
