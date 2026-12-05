'use client';

import React, { useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Loader2,
  Ticket,
  X,
} from 'lucide-react';
import { useAuthStore } from '@/store/authStore';

interface RedeemCodeModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export function RedeemCodeModal({ isOpen, onClose }: RedeemCodeModalProps) {
  const user = useAuthStore((s) => s.user);
  const refreshWallet = useAuthStore((s) => s.refreshWallet);

  const [code, setCode] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<{
    creditsAdded: number;
    availableCredits: number;
  } | null>(null);

  if (!isOpen) return null;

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
      className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4"
    >
      <form
        dir="rtl"
        onSubmit={handleSubmit}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md rounded-2xl bg-[var(--af-surface)] border border-[var(--af-border-strong)] shadow-2xl overflow-hidden"
      >
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-[var(--af-border)]">
          <div className="flex items-center gap-2">
            <Ticket className="w-4 h-4 text-[var(--af-accent)]" />
            <div>
              <h2 className="text-sm font-bold text-[var(--af-text)]">
                شحن رصيد بكود
              </h2>
              <p className="text-[11px] text-[var(--af-text-muted)]">
                أدخل كود الشحن المرسل لك من الإدارة لإضافة النقاط لمحفظتك
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded-md text-[var(--af-text-muted)] hover:text-[var(--af-text)] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-[var(--af-text-muted)]">
              كود الشحن
            </label>
            <input
              type="text"
              dir="ltr"
              value={code}
              onChange={(e) => setCode(e.target.value.toUpperCase())}
              placeholder="AF-XXXX-XXXX-XXXX-XXXX"
              className="w-full px-3.5 py-2.5 rounded-xl bg-[var(--af-surface-2)] border border-[var(--af-border)] text-sm font-mono text-center tracking-wider text-[var(--af-text)] focus:outline-none focus:border-[var(--af-accent)]"
            />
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
                تم شحن <strong>+{success.creditsAdded}</strong> نقطة بنجاح!
                رصيدك الحالي: <strong>{success.availableCredits}</strong>
              </span>
            </div>
          )}

          <div className="flex items-center justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl text-xs font-semibold text-[var(--af-text-muted)] hover:text-[var(--af-text)] cursor-pointer"
            >
              إغلاق
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="flex items-center gap-1.5 px-5 py-2 rounded-xl bg-[var(--af-accent)] hover:bg-[var(--af-accent-hover)] text-[var(--af-accent-contrast)] text-xs font-bold shadow-lg shadow-orange-500/20 cursor-pointer disabled:opacity-60"
            >
              {submitting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              <span>تفعيل الكود</span>
            </button>
          </div>
        </div>
      </form>
    </div>
  );
}
