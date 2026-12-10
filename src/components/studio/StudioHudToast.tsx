'use client';

import React from 'react';
import { AlertCircle, CheckCircle2, Info, Plus, X } from 'lucide-react';
import { useStudioHudStore } from '@/store/studioHudStore';

interface StudioHudToastProps {
  onOpenTopUp?: () => void;
}

export function StudioHudToast({ onOpenTopUp }: StudioHudToastProps) {
  const hudToast = useStudioHudStore((s) => s.hudToast);
  const dismissHudToast = useStudioHudStore((s) => s.dismissHudToast);
  const openWalletModal = useStudioHudStore((s) => s.openWalletModal);

  if (!hudToast) return null;

  const isInsufficient = hudToast.kind === 'insufficient_credits';
  const isRefund = hudToast.kind === 'auto_refund';

  return (
    <div
      dir="rtl"
      className="fixed bottom-20 left-1/2 -translate-x-1/2 z-50 w-[92%] max-w-lg pointer-events-auto"
    >
      <div
        className={`flex items-center justify-between gap-3 px-4 py-3 rounded-2xl border shadow-2xl text-xs font-medium backdrop-blur-md ${
          isInsufficient
            ? 'bg-rose-950/95 border-rose-500/50 text-rose-100'
            : isRefund
              ? 'bg-emerald-950/95 border-emerald-500/50 text-emerald-100'
              : 'bg-[var(--af-surface)]/95 border-[var(--af-border-strong)] text-[var(--af-text)]'
        }`}
      >
        <div className="flex items-center gap-2.5 min-w-0">
          {isInsufficient ? (
            <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
          ) : isRefund ? (
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
          ) : (
            <Info className="w-4 h-4 text-[#F97316] shrink-0" />
          )}
          <span className="leading-relaxed">{hudToast.message}</span>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {hudToast.showTopUpCta && (
            <button
              type="button"
              onClick={() => {
                dismissHudToast();
                if (onOpenTopUp) {
                  onOpenTopUp();
                } else {
                  openWalletModal('topup');
                }
              }}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-[#F97316] hover:bg-[#FB923C] text-[#111214] text-[11px] font-bold shadow-md cursor-pointer whitespace-nowrap"
            >
              <Plus className="w-3 h-3" />
              <span>شحن الرصيد</span>
            </button>
          )}
          <button
            type="button"
            onClick={dismissHudToast}
            aria-label="إغلاق الإشعار"
            className="p-1 rounded-lg hover:bg-white/10 opacity-75 hover:opacity-100 cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
}
