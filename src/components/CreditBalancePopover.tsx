'use client';

import React, { useEffect, useRef, useState } from 'react';
import {
  ChevronDown,
  Coins,
  Cpu,
  History,
  Plus,
  Sparkles,
  Zap,
} from 'lucide-react';
import { useAuthStore } from '@/store/authStore';
import { getTransactionTypeLabelAr } from '@/lib/credits/economy';

interface CreditBalancePopoverProps {
  onOpenTopUp: () => void;
  fallbackCredits?: number;
}

export function CreditBalancePopover({
  onOpenTopUp,
  fallbackCredits = 0,
}: CreditBalancePopoverProps) {
  const authUser = useAuthStore((s) => s.user);
  const availableCredits = useAuthStore((s) => s.availableCredits);
  const transactions = useAuthStore((s) => s.transactions);
  const economyEngines = useAuthStore((s) => s.economyEngines);

  const [open, setOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<'translate' | 'history'>('translate');
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (e: PointerEvent) => {
      if (!containerRef.current?.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    window.addEventListener('pointerdown', onPointerDown);
    return () => window.removeEventListener('pointerdown', onPointerDown);
  }, [open]);

  const balance = authUser ? availableCredits : fallbackCredits;

  const kleinCost =
    economyEngines.find((e) => e.slug === 'flux-3-klein')?.credit_cost ?? 1;
  const flux3Cost =
    economyEngines.find((e) => e.slug === 'flux-3')?.credit_cost ?? 4;
  const nanoCost =
    economyEngines.find((e) => e.slug === 'nano-banana-pro')?.credit_cost ?? 12;

  const kleinImages = Math.floor(balance / Math.max(1, kleinCost));
  const flux3Images = Math.floor(balance / Math.max(1, flux3Cost));
  const nanoImages = Math.floor(balance / Math.max(1, nanoCost));

  return (
    <div ref={containerRef} className="relative" dir="rtl">
      <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[var(--af-surface-2)] border border-[var(--af-border)] text-xs">
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          className="inline-flex items-center gap-1.5 font-medium text-[var(--af-text)] hover:text-[var(--af-accent)] transition-colors cursor-pointer"
        >
          <Coins className="w-3.5 h-3.5 text-[#F97316]" />
          <span className="font-mono font-semibold tabular-nums" dir="ltr">
            {balance}
          </span>
          <span>كريديت</span>
          <ChevronDown className="w-3 h-3 opacity-70" />
        </button>
        <span className="w-px h-3 bg-[var(--af-border-strong)]" />
        <button
          type="button"
          onClick={() => {
            setOpen(false);
            onOpenTopUp();
          }}
          className="font-semibold text-[var(--af-accent)] hover:underline cursor-pointer whitespace-nowrap"
        >
          + شحن
        </button>
      </div>

      {open && (
        <div className="absolute left-0 top-full mt-2 w-80 rounded-2xl bg-[var(--af-surface)] border border-[var(--af-border-strong)] shadow-2xl z-50 overflow-hidden">
          {/* Header & Tabs */}
          <div className="p-3 border-b border-[var(--af-border)] space-y-2.5">
            <div className="flex items-center justify-between">
              <div>
                <div className="text-[11px] text-[var(--af-text-muted)]">
                  رصيدك الدائم الحالي
                </div>
                <div className="text-lg font-bold text-[var(--af-text)] flex items-baseline gap-1">
                  <span className="font-mono tabular-nums" dir="ltr">
                    {balance}
                  </span>
                  <span className="text-xs font-medium text-[var(--af-text-muted)]">
                    كريديت
                  </span>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  setOpen(false);
                  onOpenTopUp();
                }}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-[#F97316] hover:bg-[#FB923C] text-[#111214] text-xs font-bold shadow-md shadow-orange-500/20 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>شحن رصيد إضافي</span>
              </button>
            </div>

            <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-[var(--af-surface-2)]">
              <button
                type="button"
                onClick={() => setActiveTab('translate')}
                className={`py-1.5 rounded-lg text-[11px] font-semibold transition-colors cursor-pointer ${
                  activeTab === 'translate'
                    ? 'bg-[var(--af-surface)] text-[var(--af-text)] shadow-sm'
                    : 'text-[var(--af-text-muted)] hover:text-[var(--af-text)]'
                }`}
              >
                رصيدك بالصور
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('history')}
                className={`py-1.5 rounded-lg text-[11px] font-semibold inline-flex items-center justify-center gap-1 transition-colors cursor-pointer ${
                  activeTab === 'history'
                    ? 'bg-[var(--af-surface)] text-[var(--af-text)] shadow-sm'
                    : 'text-[var(--af-text-muted)] hover:text-[var(--af-text)]'
                }`}
              >
                <History className="w-3 h-3" />
                <span>سجل استهلاكي</span>
              </button>
            </div>
          </div>

          {/* Content */}
          {activeTab === 'translate' ? (
            <div className="p-3 space-y-2">
              <div className="text-[11px] text-[var(--af-text-muted)]">
                رصيدك الحالي يكفي لتوليد:
              </div>
              <div className="space-y-1.5">
                <div className="flex items-center justify-between px-2.5 py-2 rounded-xl bg-[var(--af-surface-2)] border border-[var(--af-border)] text-xs">
                  <span className="flex items-center gap-2">
                    <Zap className="w-3.5 h-3.5 text-amber-400" />
                    <span>مسودة سريعة (Flux 3 Klein)</span>
                  </span>
                  <span className="font-mono font-bold text-emerald-400" dir="ltr">
                    ~{kleinImages}
                  </span>
                </div>

                <div className="flex items-center justify-between px-2.5 py-2 rounded-xl bg-[var(--af-surface-2)] border border-[var(--af-border)] text-xs">
                  <span className="flex items-center gap-2">
                    <Cpu className="w-3.5 h-3.5 text-sky-400" />
                    <span>رندر واقعي (Flux 3)</span>
                  </span>
                  <span className="font-mono font-bold text-emerald-400" dir="ltr">
                    ~{flux3Images}
                  </span>
                </div>

                <div className="flex items-center justify-between px-2.5 py-2 rounded-xl bg-[var(--af-surface-2)] border border-[var(--af-border)] text-xs">
                  <span className="flex items-center gap-2">
                    <Sparkles className="w-3.5 h-3.5 text-emerald-400" />
                    <span>رندر نهائي 4K (Nano Banana Pro)</span>
                  </span>
                  <span className="font-mono font-bold text-emerald-400" dir="ltr">
                    ~{nanoImages}
                  </span>
                </div>
              </div>

              <div className="pt-1 text-[10px] text-[var(--af-text-muted)] leading-relaxed">
                رصيدك لا تنتهي صلاحيته أبداً، ويُسترد تلقائياً عند أي خطأ في التوليد.
              </div>
            </div>
          ) : (
            <div className="max-h-64 overflow-y-auto arch-scroll p-2.5 space-y-1.5">
              {transactions.length === 0 ? (
                <div className="py-8 text-center text-xs text-[var(--af-text-muted)]">
                  لا توجد عمليات مسجلة بعد
                </div>
              ) : (
                transactions.map((tx) => {
                  const positive = tx.credits_delta > 0;
                  return (
                    <div
                      key={tx.id}
                      className="flex items-center justify-between gap-2 px-2.5 py-2 rounded-xl bg-[var(--af-surface-2)] border border-[var(--af-border)] text-[11px]"
                    >
                      <div className="min-w-0">
                        <div className="font-semibold text-[var(--af-text)] truncate">
                          {tx.description_ar || getTransactionTypeLabelAr(tx.type)}
                        </div>
                        <div className="text-[10px] text-[var(--af-text-muted)]">
                          {new Date(tx.created_at).toLocaleDateString('ar-EG', {
                            month: 'short',
                            day: 'numeric',
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                        </div>
                      </div>
                      <span
                        dir="ltr"
                        className={`shrink-0 font-mono font-bold ${
                          positive ? 'text-emerald-400' : 'text-amber-400'
                        }`}
                      >
                        {positive ? `+${tx.credits_delta}` : tx.credits_delta}
                      </span>
                    </div>
                  );
                })
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
