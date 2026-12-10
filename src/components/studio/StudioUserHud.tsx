'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  ChevronDown,
  Coins,
  Cpu,
  History,
  Loader2,
  LogOut,
  Plus,
  Shield,
  Sparkles,
  Wallet,
  Zap,
} from 'lucide-react';
import { useStudioHudStore } from '@/store/studioHudStore';

interface StudioUserHudProps {
  onOpenWallet?: (tab: 'topup' | 'history') => void;
}

export function StudioUserHud({ onOpenWallet }: StudioUserHudProps) {
  const router = useRouter();
  const user = useStudioHudStore((s) => s.user);
  const creditsBalance = useStudioHudStore((s) => s.creditsBalance);
  const engines = useStudioHudStore((s) => s.engines);
  const isProfileLoaded = useStudioHudStore((s) => s.isProfileLoaded);
  const hydrateFromSupabase = useStudioHudStore((s) => s.hydrateFromSupabase);
  const signOutFromSupabase = useStudioHudStore((s) => s.signOut);
  const openWalletModal = useStudioHudStore((s) => s.openWalletModal);

  const [balanceOpen, setBalanceOpen] = useState(false);
  const [balancePinned, setBalancePinned] = useState(false);
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const [signingOut, setSigningOut] = useState(false);

  const balanceRef = useRef<HTMLDivElement>(null);
  const userMenuRef = useRef<HTMLDivElement>(null);
  const hoverCloseTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    void hydrateFromSupabase();
  }, [hydrateFromSupabase]);

  useEffect(() => {
    if (!balanceOpen && !userMenuOpen) return;
    const onPointerDown = (e: PointerEvent) => {
      if (balanceOpen && !balanceRef.current?.contains(e.target as Node)) {
        setBalanceOpen(false);
        setBalancePinned(false);
      }
      if (userMenuOpen && !userMenuRef.current?.contains(e.target as Node)) {
        setUserMenuOpen(false);
      }
    };
    window.addEventListener('pointerdown', onPointerDown);
    return () => window.removeEventListener('pointerdown', onPointerDown);
  }, [balanceOpen, userMenuOpen]);

  useEffect(() => {
    return () => {
      if (hoverCloseTimer.current) clearTimeout(hoverCloseTimer.current);
    };
  }, []);

  const handleWalletAction = (tab: 'topup' | 'history') => {
    setBalanceOpen(false);
    setBalancePinned(false);
    setUserMenuOpen(false);
    if (onOpenWallet) {
      onOpenWallet(tab);
    } else {
      openWalletModal(tab);
    }
  };

  const handleSignOut = async () => {
    if (signingOut) return;
    setSigningOut(true);
    setUserMenuOpen(false);
    await signOutFromSupabase();
    router.replace('/login');
    router.refresh();
  };

  // Semantic pill styling: normal slate/orange, amber when < 10, rose when 0
  const pillColorClasses =
    creditsBalance === 0
      ? 'bg-rose-500/12 border-rose-500/45 text-rose-500 dark:text-rose-300'
      : creditsBalance < 10
        ? 'bg-amber-500/12 border-amber-500/45 text-amber-600 dark:text-amber-300'
        : 'bg-[var(--af-surface-2)] border-[var(--af-border)] text-[var(--af-text)]';

  const coinColorClass =
    creditsBalance === 0
      ? 'text-rose-500 dark:text-rose-400'
      : creditsBalance < 10
        ? 'text-amber-500 dark:text-amber-400'
        : 'text-[#F97316]';

  const displayName =
    user.fullName?.trim() || user.email?.split('@')[0] || 'مستخدم';
  const avatarInitial = (displayName.replace(/^م\.\s*/, '').trim() || 'م')
    .charAt(0)
    .toUpperCase();

  return (
    <div dir="rtl" className="flex items-center gap-2">
      {/* 1. Credit Balance Pill + Hover/Click Engine Breakdown Popover */}
      <div
        ref={balanceRef}
        className="relative"
        onMouseEnter={() => {
          if (hoverCloseTimer.current) clearTimeout(hoverCloseTimer.current);
          setBalanceOpen(true);
        }}
        onMouseLeave={() => {
          if (balancePinned) return;
          hoverCloseTimer.current = setTimeout(() => {
            setBalanceOpen(false);
          }, 160);
        }}
      >
        <div
          className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border text-xs transition-colors ${pillColorClasses}`}
        >
          <button
            type="button"
            onClick={() => {
              const next = !balancePinned;
              setBalancePinned(next);
              setBalanceOpen(next);
              setUserMenuOpen(false);
            }}
            aria-expanded={balanceOpen}
            className="inline-flex items-center gap-1.5 font-medium cursor-pointer"
          >
            <Coins className={`w-3.5 h-3.5 shrink-0 ${coinColorClass}`} />
            {isProfileLoaded ? (
              <span dir="ltr" className="font-mono font-bold tabular-nums">
                {creditsBalance}
              </span>
            ) : (
              <Loader2 className="w-3 h-3 animate-spin opacity-70" />
            )}
            <span>كريديت</span>
            <ChevronDown className="w-3 h-3 opacity-70" />
          </button>

          <span className="w-px h-3 bg-current opacity-25" />

          <button
            type="button"
            onClick={() => handleWalletAction('topup')}
            className="font-bold text-[#F97316] hover:underline cursor-pointer whitespace-nowrap"
          >
            + شحن
          </button>
        </div>

        {balanceOpen && (
          <div className="absolute left-0 top-full mt-2 w-80 rounded-2xl bg-[var(--af-surface)] border border-[var(--af-border-strong)] shadow-2xl z-50 overflow-hidden">
            {/* Balance Header */}
            <div className="p-3.5 border-b border-[var(--af-border)] flex items-center justify-between gap-3">
              <div>
                <div className="text-[11px] text-[var(--af-text-muted)]">
                  رصيدك الدائم الحالي
                </div>
                <div className="flex items-baseline gap-1.5 mt-0.5">
                  <span
                    dir="ltr"
                    className={`text-xl font-mono font-bold tabular-nums ${
                      creditsBalance === 0
                        ? 'text-rose-400'
                        : creditsBalance < 10
                          ? 'text-amber-400'
                          : 'text-[var(--af-text)]'
                    }`}
                  >
                    {creditsBalance}
                  </span>
                  <span className="text-xs font-medium text-[var(--af-text-muted)]">
                    كريديت
                  </span>
                </div>
              </div>

              <button
                type="button"
                onClick={() => handleWalletAction('topup')}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-[#F97316] hover:bg-[#FB923C] text-[#111214] text-xs font-bold shadow-md shadow-orange-500/20 cursor-pointer shrink-0"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>شحن الرصيد</span>
              </button>
            </div>

            {/* Engine Breakdown at 1K */}
            <div className="p-3.5 space-y-2">
              <div className="flex items-center justify-between text-[11px] text-[var(--af-text-muted)]">
                <span>رصيدك يكفي لتوليد (بدقة 1K):</span>
                <span dir="ltr" className="font-mono text-[10px]">
                  1K = 1.0x
                </span>
              </div>

              <div className="space-y-1.5">
                {engines.map((engine) => {
                  const renders = Math.floor(creditsBalance / engine.baseCost);
                  const Icon =
                    engine.slug === 'flux-3-klein'
                      ? Zap
                      : engine.slug === 'flux-3'
                        ? Cpu
                        : Sparkles;
                  const iconColor =
                    engine.slug === 'flux-3-klein'
                      ? 'text-amber-400'
                      : engine.slug === 'flux-3'
                        ? 'text-sky-400'
                        : 'text-emerald-400';

                  return (
                    <div
                      key={engine.slug}
                      className="flex items-center justify-between gap-2 px-2.5 py-2 rounded-xl bg-[var(--af-surface-2)] border border-[var(--af-border)] text-xs"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <Icon className={`w-3.5 h-3.5 shrink-0 ${iconColor}`} />
                        <div className="min-w-0">
                          <div
                            dir="ltr"
                            className="font-mono font-semibold text-[11px] text-[var(--af-text)] truncate text-right"
                          >
                            {engine.name}
                          </div>
                          <div className="text-[10px] text-[var(--af-text-muted)]">
                            {engine.labelAr} •{' '}
                            <span dir="ltr" className="font-mono">
                              {engine.baseCost}
                            </span>{' '}
                            كريديت
                          </div>
                        </div>
                      </div>

                      <div className="shrink-0 text-left">
                        <span
                          dir="ltr"
                          className={`font-mono font-bold tabular-nums ${
                            renders === 0
                              ? 'text-rose-400'
                              : 'text-emerald-400'
                          }`}
                        >
                          {renders}
                        </span>
                        <span className="text-[10px] text-[var(--af-text-muted)] mr-1">
                          صورة
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>

              <p className="text-[10px] text-[var(--af-text-muted)] leading-relaxed pt-0.5">
                رصيدك دائم لا تنتهي صلاحيته، ويُسترجع الكريديت تلقائياً عند أي
                فشل تقني في التوليد.
              </p>
            </div>
          </div>
        )}
      </div>

      {/* 2. User Menu Dropdown */}
      <div ref={userMenuRef} className="relative">
        <button
          type="button"
          onClick={() => {
            setUserMenuOpen((v) => !v);
            setBalanceOpen(false);
            setBalancePinned(false);
          }}
          aria-expanded={userMenuOpen}
          aria-label="قائمة الحساب"
          className="inline-flex items-center gap-1.5 pl-2 pr-1 py-1 rounded-full bg-[var(--af-surface-2)] hover:bg-[var(--af-surface)] border border-[var(--af-border)] transition-colors cursor-pointer"
        >
          <span className="w-6 h-6 rounded-full bg-[#F97316]/20 border border-[#F97316]/40 text-[#F97316] text-[11px] font-bold flex items-center justify-center">
            {avatarInitial}
          </span>
          <ChevronDown className="w-3 h-3 text-[var(--af-text-muted)]" />
        </button>

        {userMenuOpen && (
          <div className="absolute left-0 top-full mt-2 w-60 rounded-2xl bg-[var(--af-surface)] border border-[var(--af-border-strong)] shadow-2xl z-50 overflow-hidden">
            {/* User Identity Header */}
            <div className="px-3.5 py-3 border-b border-[var(--af-border)] space-y-0.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-[var(--af-text)] truncate">
                  {displayName}
                </span>
                {user.role === 'admin' && (
                  <span className="px-1.5 py-0.5 rounded-md bg-[#F97316]/15 text-[#F97316] text-[10px] font-bold shrink-0">
                    مدير
                  </span>
                )}
              </div>
              <div
                dir="ltr"
                className="text-[11px] font-mono text-[var(--af-text-muted)] truncate text-right"
              >
                {user.email}
              </div>
            </div>

            {/* Menu Items */}
            <div className="p-1.5 space-y-0.5">
              <button
                type="button"
                onClick={() => handleWalletAction('topup')}
                className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs text-[var(--af-text)] hover:bg-[var(--af-surface-2)] transition-colors cursor-pointer"
              >
                <Wallet className="w-3.5 h-3.5 text-[#F97316]" />
                <span>شحن الرصيد والباقات</span>
              </button>

              <button
                type="button"
                onClick={() => handleWalletAction('history')}
                className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs text-[var(--af-text)] hover:bg-[var(--af-surface-2)] transition-colors cursor-pointer"
              >
                <History className="w-3.5 h-3.5 text-[var(--af-text-muted)]" />
                <span>سجل العمليات</span>
              </button>

              {user.role === 'admin' && (
                <Link
                  href="/admin"
                  onClick={() => setUserMenuOpen(false)}
                  className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs text-[var(--af-text)] hover:bg-[var(--af-surface-2)] transition-colors"
                >
                  <Shield className="w-3.5 h-3.5 text-[#F97316]" />
                  <span>لوحة الإدارة</span>
                </Link>
              )}

              <div className="my-1 border-t border-[var(--af-border)]" />

              <button
                type="button"
                disabled={signingOut}
                onClick={() => void handleSignOut()}
                className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs text-rose-500 dark:text-rose-400 hover:bg-rose-500/10 transition-colors cursor-pointer disabled:opacity-60"
              >
                {signingOut ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <LogOut className="w-3.5 h-3.5" />
                )}
                <span>تسجيل الخروج</span>
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
