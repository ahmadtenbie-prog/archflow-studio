'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  AlertCircle,
  ArrowRight,
  Ban,
  BarChart3,
  Check,
  CheckCircle2,
  Coins,
  Copy,
  Cpu,
  DollarSign,
  Layers,
  Loader2,
  Menu,
  Moon,
  Package,
  PanelRightClose,
  PanelRightOpen,
  Plus,
  RefreshCw,
  Save,
  Search,
  Sliders,
  Sun,
  Ticket,
  Trash2,
  TrendingUp,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import { useWorkflowStore } from '@/store/workflowStore';
import type {
  AdminEngineConfig,
  AdminEngineUsageRow,
  AdminPeriod,
  AdminResolutionMultipliers,
  AdminUserItem,
  AdminVoucherItem,
  VoucherStatus,
} from './adminTypes';

type AdminTab = 'overview' | 'vouchers' | 'users' | 'engines' | 'packages';

interface LiveAdminOverview {
  revenueUsd: number;
  apiCostUsd: number;
  netProfitUsd: number;
  profitMarginPct: number;
  totalUsers: number;
  newUsersInPeriod: number;
  totalUnspentCreditsLiability: number;
  engines: AdminEngineUsageRow[];
}

interface LiveAdminPackage {
  id: string;
  slug: string;
  nameEn: string;
  nameAr: string;
  subtitleAr: string;
  baseCredits: number;
  bonusCredits: number;
  priceUsd: number;
  featuresAr: string[];
  isPopular: boolean;
  isActive: boolean;
  isNew?: boolean;
}

const NAV_ITEMS: Array<{
  id: AdminTab;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'overview', label: 'نظرة عامة', icon: BarChart3 },
  { id: 'vouchers', label: 'أكواد الشحن', icon: Ticket },
  { id: 'users', label: 'المستخدمون', icon: Users },
  { id: 'engines', label: 'المحركات والتسعير', icon: Cpu },
  { id: 'packages', label: 'الباقات', icon: Package },
];

const PERIOD_OPTIONS: Array<{ id: AdminPeriod; label: string }> = [
  { id: 'today', label: 'اليوم' },
  { id: '7d', label: 'آخر 7 أيام' },
  { id: '30d', label: 'آخر 30 يوماً' },
  { id: 'all', label: 'الكل' },
];

const VOUCHER_STATUS_META: Record<
  VoucherStatus,
  { labelAr: string; badgeClass: string }
> = {
  active: {
    labelAr: 'نشط',
    badgeClass:
      'bg-emerald-500/15 text-emerald-500 dark:text-emerald-300 border-emerald-500/30',
  },
  redeemed: {
    labelAr: 'مستخدم',
    badgeClass:
      'bg-sky-500/15 text-sky-500 dark:text-sky-300 border-sky-500/30',
  },
  revoked: {
    labelAr: 'ملغى',
    badgeClass:
      'bg-rose-500/15 text-rose-500 dark:text-rose-300 border-rose-500/30',
  },
  expired: {
    labelAr: 'منتهي',
    badgeClass:
      'bg-zinc-500/15 text-zinc-500 dark:text-zinc-400 border-zinc-500/30',
  },
};

const EMPTY_OVERVIEW: LiveAdminOverview = {
  revenueUsd: 0,
  apiCostUsd: 0,
  netProfitUsd: 0,
  profitMarginPct: 0,
  totalUsers: 0,
  newUsersInPeriod: 0,
  totalUnspentCreditsLiability: 0,
  engines: [],
};

export function AdminDashboardMvp() {
  const theme = useWorkflowStore((s) => s.theme);
  const toggleTheme = useWorkflowStore((s) => s.toggleTheme);
  const setTheme = useWorkflowStore((s) => s.setTheme);

  const [activeTab, setActiveTab] = useState<AdminTab>('overview');
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);
  const [toast, setToast] = useState<{
    kind: 'success' | 'error';
    text: string;
  } | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  // Tab 1: Overview
  const [period, setPeriod] = useState<AdminPeriod>('30d');
  const [overview, setOverview] = useState<LiveAdminOverview>(EMPTY_OVERVIEW);
  const [overviewLoading, setOverviewLoading] = useState(true);

  // Tab 2: Vouchers
  const [vouchers, setVouchers] = useState<AdminVoucherItem[]>([]);
  const [vouchersLoading, setVouchersLoading] = useState(false);
  const [voucherStatusFilter, setVoucherStatusFilter] = useState<
    'all' | VoucherStatus
  >('all');
  const [voucherSearch, setVoucherSearch] = useState('');
  const [genPackageId, setGenPackageId] = useState<string>('');
  const [genQuantity, setGenQuantity] = useState<number>(5);
  const [genExpiry, setGenExpiry] = useState<string>('');
  const [genNote, setGenNote] = useState<string>('');
  const [generatingVouchers, setGeneratingVouchers] = useState(false);
  const [generatedCodesModal, setGeneratedCodesModal] = useState<
    string[] | null
  >(null);

  // Tab 3: Users
  const [users, setUsers] = useState<AdminUserItem[]>([]);
  const [usersLoading, setUsersLoading] = useState(false);
  const [userSearch, setUserSearch] = useState('');
  const [adjustTargetUser, setAdjustTargetUser] =
    useState<AdminUserItem | null>(null);
  const [adjustMode, setAdjustMode] = useState<'add' | 'deduct'>('add');
  const [adjustAmount, setAdjustAmount] = useState<string>('50');
  const [adjustReason, setAdjustReason] = useState<string>('');
  const [adjustSubmitting, setAdjustSubmitting] = useState(false);
  const [adjustError, setAdjustError] = useState<string | null>(null);

  // Tab 4: Engines & Multipliers
  const [engines, setEngines] = useState<AdminEngineConfig[]>([]);
  const [multipliers, setMultipliers] = useState<AdminResolutionMultipliers>({
    '1K': 1.0,
    '2K': 1.5,
    '4K': 2.0,
  });
  const [enginesLoading, setEnginesLoading] = useState(false);
  const [savingEngineId, setSavingEngineId] = useState<string | null>(null);
  const [savingMultipliers, setSavingMultipliers] = useState(false);

  // Tab 5: Packages
  const [packages, setPackages] = useState<LiveAdminPackage[]>([]);
  const [packagesLoading, setPackagesLoading] = useState(false);
  const [savingPackageId, setSavingPackageId] = useState<string | null>(null);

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

  const showToast = useCallback(
    (text: string, kind: 'success' | 'error' = 'success') => {
      setToast({ kind, text });
      setTimeout(() => {
        setToast((prev) => (prev?.text === text ? null : prev));
      }, 4000);
    },
    []
  );

  const copyText = async (text: string, key: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      setTimeout(
        () => setCopiedKey((prev) => (prev === key ? null : prev)),
        1800
      );
    } catch {
      showToast('تعذر النسخ التلقائي — يرجى النسخ يدوياً', 'error');
    }
  };

  // ---------------- Live Data Loaders ----------------

  const loadOverview = useCallback(
    async (targetPeriod: AdminPeriod) => {
      setOverviewLoading(true);
      try {
        const res = await fetch(`/api/admin/overview?period=${targetPeriod}`, {
          cache: 'no-store',
        });
        const json = (await res.json()) as {
          ok?: boolean;
          error?: string;
        } & Partial<LiveAdminOverview>;
        if (!res.ok || !json.ok) {
          showToast(json.error || 'تعذر تحميل مؤشرات لوحة الإدارة', 'error');
          return;
        }
        setOverview({
          revenueUsd: Number(json.revenueUsd ?? 0),
          apiCostUsd: Number(json.apiCostUsd ?? 0),
          netProfitUsd: Number(json.netProfitUsd ?? 0),
          profitMarginPct: Number(json.profitMarginPct ?? 0),
          totalUsers: Number(json.totalUsers ?? 0),
          newUsersInPeriod: Number(json.newUsersInPeriod ?? 0),
          totalUnspentCreditsLiability: Number(
            json.totalUnspentCreditsLiability ?? 0
          ),
          engines: Array.isArray(json.engines) ? json.engines : [],
        });
      } catch {
        showToast('تعذر الاتصال بالخادم لتحميل المؤشرات', 'error');
      } finally {
        setOverviewLoading(false);
      }
    },
    [showToast]
  );

  const loadPackages = useCallback(async () => {
    setPackagesLoading(true);
    try {
      const res = await fetch('/api/admin/packages', { cache: 'no-store' });
      const json = (await res.json()) as {
        ok?: boolean;
        packages?: LiveAdminPackage[];
        error?: string;
      };
      if (!res.ok || !json.ok || !Array.isArray(json.packages)) {
        showToast(json.error || 'تعذر تحميل الباقات', 'error');
        return;
      }
      setPackages(json.packages);
      setGenPackageId((prev) => {
        if (prev && json.packages!.some((p) => p.id === prev)) return prev;
        const popular = json.packages!.find((p) => p.isPopular);
        return popular?.id ?? json.packages![0]?.id ?? '';
      });
    } catch {
      showToast('تعذر الاتصال بالخادم لتحميل الباقات', 'error');
    } finally {
      setPackagesLoading(false);
    }
  }, [showToast]);

  const loadVouchers = useCallback(async () => {
    setVouchersLoading(true);
    try {
      const res = await fetch('/api/admin/vouchers', { cache: 'no-store' });
      const json = (await res.json()) as {
        ok?: boolean;
        vouchers?: AdminVoucherItem[];
        error?: string;
      };
      if (!res.ok || !json.ok || !Array.isArray(json.vouchers)) {
        showToast(json.error || 'تعذر تحميل أكواد الشحن', 'error');
        return;
      }
      setVouchers(json.vouchers);
    } catch {
      showToast('تعذر الاتصال بالخادم لتحميل أكواد الشحن', 'error');
    } finally {
      setVouchersLoading(false);
    }
  }, [showToast]);

  const loadUsers = useCallback(async () => {
    setUsersLoading(true);
    try {
      const res = await fetch('/api/admin/users', { cache: 'no-store' });
      const json = (await res.json()) as {
        ok?: boolean;
        users?: AdminUserItem[];
        error?: string;
      };
      if (!res.ok || !json.ok || !Array.isArray(json.users)) {
        showToast(json.error || 'تعذر تحميل قائمة المستخدمين', 'error');
        return;
      }
      setUsers(json.users);
    } catch {
      showToast('تعذر الاتصال بالخادم لتحميل المستخدمين', 'error');
    } finally {
      setUsersLoading(false);
    }
  }, [showToast]);

  const loadEngines = useCallback(async () => {
    setEnginesLoading(true);
    try {
      const res = await fetch('/api/admin/engines', { cache: 'no-store' });
      const json = (await res.json()) as {
        ok?: boolean;
        engines?: AdminEngineConfig[];
        multipliers?: AdminResolutionMultipliers;
        error?: string;
      };
      if (!res.ok || !json.ok) {
        showToast(json.error || 'تعذر تحميل إعدادات المحركات', 'error');
        return;
      }
      if (Array.isArray(json.engines)) setEngines(json.engines);
      if (json.multipliers) setMultipliers(json.multipliers);
    } catch {
      showToast('تعذر الاتصال بالخادم لتحميل المحركات', 'error');
    } finally {
      setEnginesLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    if (activeTab === 'overview') {
      void loadOverview(period);
    } else if (activeTab === 'vouchers') {
      void loadVouchers();
      if (packages.length === 0) void loadPackages();
    } else if (activeTab === 'users') {
      void loadUsers();
    } else if (activeTab === 'engines') {
      void loadEngines();
    } else if (activeTab === 'packages') {
      void loadPackages();
    }
  }, [
    activeTab,
    period,
    packages.length,
    loadOverview,
    loadVouchers,
    loadPackages,
    loadUsers,
    loadEngines,
  ]);

  const refreshActiveTab = () => {
    if (activeTab === 'overview') void loadOverview(period);
    if (activeTab === 'vouchers') void loadVouchers();
    if (activeTab === 'users') void loadUsers();
    if (activeTab === 'engines') void loadEngines();
    if (activeTab === 'packages') void loadPackages();
  };

  // Filtered Vouchers
  const filteredVouchers = useMemo(() => {
    const q = voucherSearch.trim().toLowerCase();
    return vouchers.filter((v) => {
      if (voucherStatusFilter !== 'all' && v.status !== voucherStatusFilter) {
        return false;
      }
      if (!q) return true;
      return (
        v.code.toLowerCase().includes(q) ||
        v.batchNote.toLowerCase().includes(q) ||
        (v.redeemedByEmail?.toLowerCase().includes(q) ?? false) ||
        v.packageName.toLowerCase().includes(q)
      );
    });
  }, [vouchers, voucherStatusFilter, voucherSearch]);

  // Filtered Users
  const filteredUsers = useMemo(() => {
    const q = userSearch.trim().toLowerCase();
    if (!q) return users;
    return users.filter(
      (u) =>
        u.fullName.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q)
    );
  }, [users, userSearch]);

  // ---------------- Tab 2 Mutations ----------------
  const handleGenerateVouchers = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!genPackageId || generatingVouchers) return;

    setGeneratingVouchers(true);
    try {
      const res = await fetch('/api/admin/vouchers', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          packageId: genPackageId,
          quantity: Math.min(50, Math.max(1, Math.floor(genQuantity || 1))),
          expiresAt: genExpiry || null,
          batchNote: genNote.trim() || null,
        }),
      });
      const json = (await res.json()) as {
        ok?: boolean;
        codes?: string[];
        error?: string;
      };
      if (!res.ok || !json.ok || !Array.isArray(json.codes)) {
        showToast(json.error || 'تعذر توليد أكواد الشحن', 'error');
        return;
      }
      setGeneratedCodesModal(json.codes);
      setGenNote('');
      showToast(`تم توليد ${json.codes.length} كود شحن بنجاح`);
      void loadVouchers();
    } catch {
      showToast('تعذر الاتصال بالخادم لتوليد الأكواد', 'error');
    } finally {
      setGeneratingVouchers(false);
    }
  };

  const handleRevokeVoucher = async (id: string) => {
    try {
      const res = await fetch('/api/admin/vouchers', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id, action: 'revoke' }),
      });
      const json = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok || !json.ok) {
        showToast(json.error || 'تعذر إلغاء الكود', 'error');
        return;
      }
      setVouchers((prev) =>
        prev.map((v) => (v.id === id ? { ...v, status: 'revoked' } : v))
      );
      showToast('تم إلغاء كود الشحن');
    } catch {
      showToast('تعذر الاتصال بالخادم لإلغاء الكود', 'error');
    }
  };

  // ---------------- Tab 3 Mutations ----------------
  const handleConfirmCreditAdjust = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adjustTargetUser || adjustSubmitting) return;

    const numeric = Math.floor(Number(adjustAmount));
    if (!Number.isFinite(numeric) || numeric <= 0) {
      setAdjustError('يرجى إدخال قيمة كريديت صحيحة أكبر من صفر.');
      return;
    }
    if (adjustReason.trim().length < 3) {
      setAdjustError('سبب التعديل إلزامي لتوثيق العملية في سجل التدقيق.');
      return;
    }

    const delta = adjustMode === 'add' ? numeric : -numeric;
    setAdjustSubmitting(true);
    setAdjustError(null);
    try {
      const res = await fetch('/api/admin/users', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'adjust_credits',
          userId: adjustTargetUser.id,
          delta,
          reason: adjustReason.trim(),
        }),
      });
      const json = (await res.json()) as {
        ok?: boolean;
        balanceAfter?: number;
        error?: string;
      };
      if (!res.ok || !json.ok) {
        setAdjustError(json.error || 'تعذر تعديل الرصيد');
        return;
      }

      setUsers((prev) =>
        prev.map((u) =>
          u.id === adjustTargetUser.id
            ? {
                ...u,
                creditsBalance:
                  typeof json.balanceAfter === 'number'
                    ? json.balanceAfter
                    : Math.max(0, u.creditsBalance + delta),
              }
            : u
        )
      );

      showToast(
        `تم ${adjustMode === 'add' ? 'إضافة' : 'خصم'} ${numeric} كريديت لحساب ${adjustTargetUser.fullName}`
      );
      setAdjustTargetUser(null);
      setAdjustReason('');
    } catch {
      setAdjustError('تعذر الاتصال بالخادم لتنفيذ التعديل.');
    } finally {
      setAdjustSubmitting(false);
    }
  };

  const handleToggleSuspend = async (userItem: AdminUserItem) => {
    const nextSuspended = !userItem.isSuspended;
    try {
      const res = await fetch('/api/admin/users', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'toggle_suspend',
          userId: userItem.id,
          isSuspended: nextSuspended,
        }),
      });
      const json = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok || !json.ok) {
        showToast(json.error || 'تعذر تحديث حالة الحساب', 'error');
        return;
      }
      setUsers((prev) =>
        prev.map((u) =>
          u.id === userItem.id ? { ...u, isSuspended: nextSuspended } : u
        )
      );
      showToast(
        nextSuspended
          ? `تم تعليق حساب ${userItem.fullName}`
          : `تم إعادة تفعيل حساب ${userItem.fullName}`
      );
    } catch {
      showToast('تعذر الاتصال بالخادم لتحديث حالة الحساب', 'error');
    }
  };

  // ---------------- Tab 4 Mutations ----------------
  const handleSaveEngine = async (eng: AdminEngineConfig) => {
    setSavingEngineId(eng.id);
    try {
      const res = await fetch('/api/admin/engines', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          type: 'engine',
          id: eng.id,
          creditCost: eng.creditCost,
          apiCostUsd: eng.apiCostUsd,
          isActive: eng.isActive,
        }),
      });
      const json = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok || !json.ok) {
        showToast(json.error || 'تعذر حفظ إعدادات المحرك', 'error');
        return;
      }
      showToast(`تم حفظ إعدادات محرك ${eng.displayName}`);
    } catch {
      showToast('تعذر الاتصال بالخادم لحفظ المحرك', 'error');
    } finally {
      setSavingEngineId(null);
    }
  };

  const handleSaveMultipliers = async () => {
    setSavingMultipliers(true);
    try {
      const res = await fetch('/api/admin/engines', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          type: 'multipliers',
          multipliers,
        }),
      });
      const json = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok || !json.ok) {
        showToast(json.error || 'تعذر حفظ مضاعفات الدقة', 'error');
        return;
      }
      showToast('تم حفظ مضاعفات الدقة بنجاح');
    } catch {
      showToast('تعذر الاتصال بالخادم لحفظ المضاعفات', 'error');
    } finally {
      setSavingMultipliers(false);
    }
  };

  // ---------------- Tab 5 Mutations ----------------
  const handleAddPackageDraft = () => {
    const draft: LiveAdminPackage = {
      id: `draft-${Date.now()}`,
      slug: `pkg-${Date.now().toString().slice(-4)}`,
      nameEn: 'Custom',
      nameAr: 'باقة جديدة',
      subtitleAr: 'وصف مختصر للباقة الجديدة',
      baseCredits: 400,
      bonusCredits: 0,
      priceUsd: 8,
      featuresAr: ['رصيد دائم لا تنتهي صلاحيته أبداً'],
      isPopular: false,
      isActive: true,
      isNew: true,
    };
    setPackages((prev) => [...prev, draft]);
  };

  const handleSavePackage = async (pkg: LiveAdminPackage) => {
    setSavingPackageId(pkg.id);
    try {
      const method = pkg.isNew ? 'POST' : 'PATCH';
      const res = await fetch('/api/admin/packages', {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(pkg),
      });
      const json = (await res.json()) as {
        ok?: boolean;
        pkg?: LiveAdminPackage;
        error?: string;
      };
      if (!res.ok || !json.ok || !json.pkg) {
        showToast(json.error || 'تعذر حفظ الباقة', 'error');
        return;
      }
      setPackages((prev) =>
        prev.map((item) => (item.id === pkg.id ? json.pkg! : item))
      );
      showToast(`تم حفظ باقة ${json.pkg.nameEn} بنجاح`);
    } catch {
      showToast('تعذر الاتصال بالخادم لحفظ الباقة', 'error');
    } finally {
      setSavingPackageId(null);
    }
  };

  const sidebarContent = (isMobile = false) => (
    <div className="flex flex-col h-full justify-between">
      <div className="space-y-4">
        {/* Brand */}
        <div className="px-3 pt-4 pb-3 border-b border-[var(--af-border)] flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="w-8 h-8 rounded-xl bg-[#F97316] text-[#111214] flex items-center justify-center shrink-0">
              <Layers className="w-4 h-4 stroke-[2.25]" />
            </span>
            {(!sidebarCollapsed || isMobile) && (
              <div className="min-w-0">
                <div className="text-xs font-bold truncate">ArchFlow Studio</div>
                <div className="text-[10px] text-[#F97316] font-semibold">
                  لوحة الإدارة
                </div>
              </div>
            )}
          </div>

          {!isMobile ? (
            <button
              type="button"
              onClick={() => setSidebarCollapsed((v) => !v)}
              aria-label="طي أو توسيع القائمة الجانبية"
              className="p-1.5 rounded-lg text-[var(--af-text-muted)] hover:text-[var(--af-text)] hover:bg-[var(--af-surface-2)] cursor-pointer"
            >
              {sidebarCollapsed ? (
                <PanelRightOpen className="w-4 h-4" />
              ) : (
                <PanelRightClose className="w-4 h-4" />
              )}
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setMobileDrawerOpen(false)}
              aria-label="إغلاق القائمة"
              className="p-1.5 rounded-lg text-[var(--af-text-muted)] hover:text-[var(--af-text)] cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        {/* Back to Studio */}
        <div className="px-2.5">
          <Link
            href="/studio"
            className="w-full flex items-center gap-2 px-3 py-2 rounded-xl bg-[var(--af-surface-2)] hover:bg-[var(--af-surface-elevated)] border border-[var(--af-border)] text-xs font-semibold text-[var(--af-text)] transition-colors"
          >
            <ArrowRight className="w-3.5 h-3.5 text-[#F97316] shrink-0" />
            {(!sidebarCollapsed || isMobile) && (
              <span className="truncate">العودة إلى الاستوديو</span>
            )}
          </Link>
        </div>

        {/* 5 Tabs Navigation */}
        <nav className="px-2.5 space-y-1">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setActiveTab(item.id);
                  if (isMobile) setMobileDrawerOpen(false);
                }}
                title={sidebarCollapsed && !isMobile ? item.label : undefined}
                className={`w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-xs font-semibold transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#F97316] text-[#111214] shadow-md shadow-orange-500/20'
                    : 'text-[var(--af-text-muted)] hover:text-[var(--af-text)] hover:bg-[var(--af-surface-2)]'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                {(!sidebarCollapsed || isMobile) && (
                  <span className="truncate">{item.label}</span>
                )}
              </button>
            );
          })}
        </nav>
      </div>

      {/* Footer Theme Switch */}
      <div className="p-3 border-t border-[var(--af-border)]">
        <button
          type="button"
          onClick={toggleTheme}
          className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-xl bg-[var(--af-surface-2)] border border-[var(--af-border)] text-xs text-[var(--af-text-muted)] hover:text-[var(--af-text)] cursor-pointer"
        >
          {theme === 'dark' ? (
            <Sun className="w-3.5 h-3.5 text-amber-400" />
          ) : (
            <Moon className="w-3.5 h-3.5" />
          )}
          {(!sidebarCollapsed || isMobile) && (
            <span>{theme === 'dark' ? 'الوضع النهاري' : 'الوضع الليلي'}</span>
          )}
        </button>
      </div>
    </div>
  );

  return (
    <div
      dir="rtl"
      className="h-screen w-screen overflow-hidden flex bg-[#F7F7F8] dark:bg-[#0F0F11] text-[#111113] dark:text-[#F4F4F5] transition-colors"
    >
      {/* Desktop Right-Hand Sidebar */}
      <aside
        className={`hidden md:flex flex-col shrink-0 border-l border-[var(--af-border)] bg-[var(--af-surface)] transition-all duration-200 ${
          sidebarCollapsed ? 'w-16' : 'w-60'
        }`}
      >
        {sidebarContent(false)}
      </aside>

      {/* Mobile Drawer */}
      {mobileDrawerOpen && (
        <div
          onClick={() => setMobileDrawerOpen(false)}
          className="md:hidden fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex"
        >
          <aside
            onClick={(e) => e.stopPropagation()}
            className="w-64 max-w-[80vw] h-full bg-[var(--af-surface)] border-l border-[var(--af-border)] shadow-2xl"
          >
            {sidebarContent(true)}
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0 h-full overflow-hidden">
        {/* Top Mobile/Context Header */}
        <header className="shrink-0 h-14 px-4 sm:px-6 border-b border-[var(--af-border)] bg-[var(--af-surface)] flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileDrawerOpen(true)}
              aria-label="فتح القائمة"
              className="md:hidden p-2 rounded-lg bg-[var(--af-surface-2)] border border-[var(--af-border)] cursor-pointer"
            >
              <Menu className="w-4 h-4" />
            </button>
            <h1 className="text-sm sm:text-base font-bold truncate">
              {NAV_ITEMS.find((n) => n.id === activeTab)?.label}
            </h1>
          </div>

          <button
            type="button"
            onClick={refreshActiveTab}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[var(--af-surface-2)] hover:bg-[var(--af-surface-elevated)] border border-[var(--af-border)] text-xs font-medium text-[var(--af-text-muted)] hover:text-[var(--af-text)] cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>تحديث</span>
          </button>
        </header>

        {/* Scrollable Tab Body */}
        <main className="flex-1 overflow-y-auto arch-scroll p-4 sm:p-6 space-y-6">
          {/* ================= TAB 1: OVERVIEW ================= */}
          {activeTab === 'overview' && (
            <div className="max-w-6xl mx-auto space-y-6">
              {/* Period Filter */}
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-base font-bold">
                    المؤشرات المالية واستهلاك المحركات
                  </h2>
                  <p className="text-xs text-[var(--af-text-muted)]">
                    متابعة الإيرادات وتكلفة RunningHub وصافي الربح والتزامات
                    الكريديت
                  </p>
                </div>

                <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-[var(--af-surface)] border border-[var(--af-border)]">
                  {PERIOD_OPTIONS.map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setPeriod(opt.id)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                        period === opt.id
                          ? 'bg-[#F97316] text-[#111214]'
                          : 'text-[var(--af-text-muted)] hover:text-[var(--af-text)]'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              {overviewLoading ? (
                <div className="py-16 flex items-center justify-center gap-2 text-xs text-[var(--af-text-muted)]">
                  <Loader2 className="w-5 h-5 animate-spin text-[#F97316]" />
                  <span>جاري تحميل المؤشرات المالية...</span>
                </div>
              ) : (
                <>
                  {/* 5 KPI Cards */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3.5">
                    <div className="rounded-2xl bg-[var(--af-surface)] border border-[var(--af-border)] p-4 space-y-2">
                      <div className="flex items-center justify-between text-xs text-[var(--af-text-muted)]">
                        <span>إجمالي الإيرادات</span>
                        <DollarSign className="w-4 h-4 text-emerald-500" />
                      </div>
                      <div
                        dir="ltr"
                        className="text-2xl font-mono font-bold tabular-nums text-right"
                      >
                        ${overview.revenueUsd.toFixed(2)}
                      </div>
                      <div className="text-[11px] text-[var(--af-text-muted)]">
                        من أكواد الشحن المفعّلة
                      </div>
                    </div>

                    <div className="rounded-2xl bg-[var(--af-surface)] border border-[var(--af-border)] p-4 space-y-2">
                      <div className="flex items-center justify-between text-xs text-[var(--af-text-muted)]">
                        <span>تكلفة RunningHub</span>
                        <Cpu className="w-4 h-4 text-rose-400" />
                      </div>
                      <div
                        dir="ltr"
                        className="text-2xl font-mono font-bold tabular-nums text-right text-rose-500 dark:text-rose-400"
                      >
                        ${overview.apiCostUsd.toFixed(2)}
                      </div>
                      <div className="text-[11px] text-[var(--af-text-muted)]">
                        صافي التوليدات المكتملة
                      </div>
                    </div>

                    <div className="rounded-2xl bg-[var(--af-surface)] border border-[var(--af-border)] p-4 space-y-2">
                      <div className="flex items-center justify-between text-xs text-[var(--af-text-muted)]">
                        <span>صافي الربح</span>
                        <TrendingUp className="w-4 h-4 text-emerald-500" />
                      </div>
                      <div className="flex items-baseline justify-between gap-2">
                        <span
                          dir="ltr"
                          className="text-2xl font-mono font-bold tabular-nums text-emerald-500 dark:text-emerald-400"
                        >
                          ${overview.netProfitUsd.toFixed(2)}
                        </span>
                        <span
                          dir="ltr"
                          className="px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-500 dark:text-emerald-300 text-[11px] font-mono font-bold"
                        >
                          {overview.profitMarginPct.toFixed(1)}%
                        </span>
                      </div>
                      <div className="text-[11px] text-[var(--af-text-muted)]">
                        الإيرادات مطروحاً منها API
                      </div>
                    </div>

                    <div className="rounded-2xl bg-[var(--af-surface)] border border-[var(--af-border)] p-4 space-y-2">
                      <div className="flex items-center justify-between text-xs text-[var(--af-text-muted)]">
                        <span>إجمالي المستخدمين</span>
                        <Users className="w-4 h-4 text-sky-400" />
                      </div>
                      <div
                        dir="ltr"
                        className="text-2xl font-mono font-bold tabular-nums text-right"
                      >
                        {overview.totalUsers}
                      </div>
                      <div className="text-[11px] text-emerald-500 dark:text-emerald-400">
                        +
                        <span dir="ltr" className="font-mono">
                          {overview.newUsersInPeriod}
                        </span>{' '}
                        جديد في الفترة
                      </div>
                    </div>

                    <div className="rounded-2xl bg-[var(--af-surface)] border border-[var(--af-border)] p-4 space-y-2">
                      <div className="flex items-center justify-between text-xs text-[var(--af-text-muted)]">
                        <span>التزامات الأرصدة المتبقية</span>
                        <Coins className="w-4 h-4 text-amber-400" />
                      </div>
                      <div className="flex items-baseline gap-1.5">
                        <span
                          dir="ltr"
                          className="text-2xl font-mono font-bold tabular-nums text-amber-500 dark:text-amber-400"
                        >
                          {overview.totalUnspentCreditsLiability.toLocaleString(
                            'en-US'
                          )}
                        </span>
                        <span className="text-xs text-[var(--af-text-muted)]">
                          كريديت
                        </span>
                      </div>
                      <div className="text-[11px] text-[var(--af-text-muted)]">
                        إجمالي أرصدة الطلاب غير المستهلكة
                      </div>
                    </div>
                  </div>

                  {/* Engine Breakdown Table */}
                  <div className="rounded-2xl bg-[var(--af-surface)] border border-[var(--af-border)] overflow-hidden">
                    <div className="px-5 py-4 border-b border-[var(--af-border)]">
                      <h3 className="text-sm font-bold">
                        توزيع الاستهلاك حسب المحرك
                      </h3>
                    </div>
                    <div className="overflow-x-auto">
                      <table className="w-full text-right border-collapse text-xs">
                        <thead>
                          <tr className="bg-[var(--af-surface-2)] border-b border-[var(--af-border)] text-[11px] text-[var(--af-text-muted)]">
                            <th className="py-3 px-4 font-semibold">المحرك</th>
                            <th className="py-3 px-4 font-semibold">
                              عدد التوليدات
                            </th>
                            <th className="py-3 px-4 font-semibold">
                              الكريديت المستهلك
                            </th>
                            <th className="py-3 px-4 font-semibold">
                              تكلفة API ($)
                            </th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[var(--af-border)]">
                          {overview.engines.map((eng) => (
                            <tr
                              key={eng.id}
                              className="hover:bg-[var(--af-surface-2)]/50"
                            >
                              <td className="py-3 px-4">
                                <span
                                  dir="ltr"
                                  className="font-mono font-semibold"
                                >
                                  {eng.name}
                                </span>
                              </td>
                              <td className="py-3 px-4">
                                <span
                                  dir="ltr"
                                  className="font-mono tabular-nums"
                                >
                                  {eng.generations.toLocaleString('en-US')}
                                </span>
                              </td>
                              <td className="py-3 px-4">
                                <span
                                  dir="ltr"
                                  className="font-mono font-semibold tabular-nums text-[#F97316]"
                                >
                                  {eng.creditsSpent.toLocaleString('en-US')}
                                </span>{' '}
                                كريديت
                              </td>
                              <td className="py-3 px-4">
                                <span
                                  dir="ltr"
                                  className="font-mono font-semibold tabular-nums"
                                >
                                  ${eng.apiCostUsd.toFixed(4)}
                                </span>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </>
              )}
            </div>
          )}

          {/* ================= TAB 2: VOUCHERS ================= */}
          {activeTab === 'vouchers' && (
            <div className="max-w-6xl mx-auto space-y-6">
              {/* Batch Generator Form */}
              <form
                onSubmit={handleGenerateVouchers}
                className="rounded-2xl bg-[var(--af-surface)] border border-[var(--af-border)] p-5 space-y-4"
              >
                <div className="flex items-center gap-2">
                  <Ticket className="w-4 h-4 text-[#F97316]" />
                  <h2 className="text-sm font-bold">
                    توليد دفعة أكواد شحن جديدة
                  </h2>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
                  <div className="space-y-1.5">
                    <label className="block text-[11px] font-semibold text-[var(--af-text-muted)]">
                      الباقة
                    </label>
                    <select
                      value={genPackageId}
                      onChange={(e) => setGenPackageId(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl bg-[var(--af-surface-2)] border border-[var(--af-border)] text-xs focus:outline-none focus:border-[#F97316]"
                    >
                      {packages
                        .filter((p) => !p.isNew)
                        .map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.nameEn} — {p.baseCredits + p.bonusCredits} كريديت
                            (${p.priceUsd})
                          </option>
                        ))}
                    </select>
                  </div>

                  <div className="space-y-1.5">
                    <label className="block text-[11px] font-semibold text-[var(--af-text-muted)]">
                      الكمية (1–50)
                    </label>
                    <input
                      type="number"
                      dir="ltr"
                      min={1}
                      max={50}
                      value={genQuantity}
                      onChange={(e) => setGenQuantity(Number(e.target.value))}
                      className="w-full px-3 py-2 rounded-xl bg-[var(--af-surface-2)] border border-[var(--af-border)] font-mono text-xs text-left focus:outline-none focus:border-[#F97316]"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label className="block text-[11px] font-semibold text-[var(--af-text-muted)]">
                      تاريخ الانتهاء (اختياري)
                    </label>
                    <input
                      type="date"
                      dir="ltr"
                      value={genExpiry}
                      onChange={(e) => setGenExpiry(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl bg-[var(--af-surface-2)] border border-[var(--af-border)] font-mono text-xs text-left focus:outline-none focus:border-[#F97316]"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label className="block text-[11px] font-semibold text-[var(--af-text-muted)]">
                      ملاحظة إدارية (اختياري)
                    </label>
                    <input
                      type="text"
                      value={genNote}
                      onChange={(e) => setGenNote(e.target.value)}
                      placeholder="مثال: اسم الطالب أو رقم الحوالة"
                      className="w-full px-3 py-2 rounded-xl bg-[var(--af-surface-2)] border border-[var(--af-border)] text-xs focus:outline-none focus:border-[#F97316]"
                    />
                  </div>
                </div>

                <div className="flex justify-end">
                  <button
                    type="submit"
                    disabled={generatingVouchers || !genPackageId}
                    className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#F97316] hover:bg-[#FB923C] text-[#111214] text-xs font-bold shadow-md shadow-orange-500/20 cursor-pointer disabled:opacity-60"
                  >
                    {generatingVouchers ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <Plus className="w-4 h-4" />
                    )}
                    <span>توليد الأكواد</span>
                  </button>
                </div>
              </form>

              {/* Filters & Vouchers Table */}
              <div className="rounded-2xl bg-[var(--af-surface)] border border-[var(--af-border)] overflow-hidden">
                <div className="p-4 border-b border-[var(--af-border)] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-1.5">
                    {(
                      [
                        { id: 'all', label: 'الكل' },
                        { id: 'active', label: 'نشط' },
                        { id: 'redeemed', label: 'مستخدم' },
                        { id: 'revoked', label: 'ملغى' },
                        { id: 'expired', label: 'منتهي' },
                      ] as const
                    ).map((f) => (
                      <button
                        key={f.id}
                        type="button"
                        onClick={() => setVoucherStatusFilter(f.id)}
                        className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer transition-colors ${
                          voucherStatusFilter === f.id
                            ? 'bg-[#F97316] text-[#111214]'
                            : 'bg-[var(--af-surface-2)] text-[var(--af-text-muted)] hover:text-[var(--af-text)]'
                        }`}
                      >
                        {f.label}
                      </button>
                    ))}
                  </div>

                  <div className="relative w-full sm:w-64">
                    <Search className="w-3.5 h-3.5 text-[var(--af-text-muted)] absolute right-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={voucherSearch}
                      onChange={(e) => setVoucherSearch(e.target.value)}
                      placeholder="بحث بالكود أو الملاحظة..."
                      className="w-full pr-9 pl-3 py-1.5 rounded-xl bg-[var(--af-surface-2)] border border-[var(--af-border)] text-xs focus:outline-none focus:border-[#F97316]"
                    />
                  </div>
                </div>

                {vouchersLoading ? (
                  <div className="py-12 flex items-center justify-center gap-2 text-xs text-[var(--af-text-muted)]">
                    <Loader2 className="w-4 h-4 animate-spin text-[#F97316]" />
                    <span>جاري تحميل أكواد الشحن...</span>
                  </div>
                ) : filteredVouchers.length === 0 ? (
                  <div className="py-12 text-center text-xs text-[var(--af-text-muted)]">
                    لا توجد أكواد شحن مطابقة للبحث
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-right border-collapse text-xs">
                      <thead>
                        <tr className="bg-[var(--af-surface-2)] border-b border-[var(--af-border)] text-[11px] text-[var(--af-text-muted)]">
                          <th className="py-3 px-3.5 font-semibold">الكود</th>
                          <th className="py-3 px-3.5 font-semibold">الباقة</th>
                          <th className="py-3 px-3.5 font-semibold">
                            الكريديت
                          </th>
                          <th className="py-3 px-3.5 font-semibold">
                            القيمة ($)
                          </th>
                          <th className="py-3 px-3.5 font-semibold">الحالة</th>
                          <th className="py-3 px-3.5 font-semibold">
                            المستخدم / ملاحظة
                          </th>
                          <th className="py-3 px-3.5 font-semibold">إجراء</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[var(--af-border)]">
                        {filteredVouchers.map((v) => {
                          const meta = VOUCHER_STATUS_META[v.status];
                          return (
                            <tr
                              key={v.id}
                              className="hover:bg-[var(--af-surface-2)]/50"
                            >
                              <td className="py-3 px-3.5 whitespace-nowrap">
                                <div className="inline-flex items-center gap-1.5">
                                  <span
                                    dir="ltr"
                                    className="font-mono font-bold"
                                  >
                                    {v.code}
                                  </span>
                                  <button
                                    type="button"
                                    onClick={() => void copyText(v.code, v.id)}
                                    aria-label="نسخ الكود"
                                    className="p-1 rounded-md hover:bg-[var(--af-surface-2)] text-[var(--af-text-muted)] hover:text-[#F97316] cursor-pointer"
                                  >
                                    {copiedKey === v.id ? (
                                      <Check className="w-3.5 h-3.5 text-emerald-500" />
                                    ) : (
                                      <Copy className="w-3.5 h-3.5" />
                                    )}
                                  </button>
                                </div>
                              </td>
                              <td className="py-3 px-3.5 font-mono" dir="ltr">
                                {v.packageName}
                              </td>
                              <td className="py-3 px-3.5 whitespace-nowrap">
                                <span
                                  dir="ltr"
                                  className="font-mono font-semibold"
                                >
                                  {v.creditsAmount}
                                </span>{' '}
                                كريديت
                              </td>
                              <td className="py-3 px-3.5 font-mono" dir="ltr">
                                ${v.priceUsd}
                              </td>
                              <td className="py-3 px-3.5 whitespace-nowrap">
                                <span
                                  className={`inline-flex px-2 py-0.5 rounded-full border text-[10px] font-semibold ${meta.badgeClass}`}
                                >
                                  {meta.labelAr}
                                </span>
                              </td>
                              <td className="py-3 px-3.5 max-w-xs">
                                {v.redeemedByEmail ? (
                                  <div
                                    dir="ltr"
                                    className="font-mono text-[11px] truncate text-right"
                                  >
                                    {v.redeemedByEmail}
                                  </div>
                                ) : null}
                                <div className="text-[11px] text-[var(--af-text-muted)] truncate">
                                  {v.batchNote}
                                </div>
                              </td>
                              <td className="py-3 px-3.5 whitespace-nowrap">
                                {v.status === 'active' ? (
                                  <button
                                    type="button"
                                    onClick={() => void handleRevokeVoucher(v.id)}
                                    className="px-2.5 py-1 rounded-lg bg-rose-500/12 border border-rose-500/30 text-rose-500 dark:text-rose-400 hover:bg-rose-500/20 text-[11px] font-semibold cursor-pointer"
                                  >
                                    إلغاء
                                  </button>
                                ) : (
                                  <span className="text-[var(--af-text-subtle)]">
                                    —
                                  </span>
                                )}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* ================= TAB 3: USERS ================= */}
          {activeTab === 'users' && (
            <div className="max-w-6xl mx-auto space-y-4">
              <div className="rounded-2xl bg-[var(--af-surface)] border border-[var(--af-border)] overflow-hidden">
                <div className="p-4 border-b border-[var(--af-border)] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <h2 className="text-sm font-bold">
                      إدارة حسابات الطلاب والأرصدة
                    </h2>
                    <p className="text-[11px] text-[var(--af-text-muted)]">
                      إجمالي المسجلين:{' '}
                      <span dir="ltr" className="font-mono font-semibold">
                        {users.length}
                      </span>
                    </p>
                  </div>

                  <div className="relative w-full sm:w-72">
                    <Search className="w-3.5 h-3.5 text-[var(--af-text-muted)] absolute right-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={userSearch}
                      onChange={(e) => setUserSearch(e.target.value)}
                      placeholder="ابحث بالاسم أو البريد الإلكتروني..."
                      className="w-full pr-9 pl-3 py-2 rounded-xl bg-[var(--af-surface-2)] border border-[var(--af-border)] text-xs focus:outline-none focus:border-[#F97316]"
                    />
                  </div>
                </div>

                {usersLoading ? (
                  <div className="py-12 flex items-center justify-center gap-2 text-xs text-[var(--af-text-muted)]">
                    <Loader2 className="w-4 h-4 animate-spin text-[#F97316]" />
                    <span>جاري تحميل المستخدمين...</span>
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-right border-collapse text-xs">
                      <thead>
                        <tr className="bg-[var(--af-surface-2)] border-b border-[var(--af-border)] text-[11px] text-[var(--af-text-muted)]">
                          <th className="py-3 px-3.5 font-semibold">الاسم</th>
                          <th className="py-3 px-3.5 font-semibold">
                            البريد الإلكتروني
                          </th>
                          <th className="py-3 px-3.5 font-semibold">الرصيد</th>
                          <th className="py-3 px-3.5 font-semibold">
                            مستخرج البرومبت (اليوم)
                          </th>
                          <th className="py-3 px-3.5 font-semibold">الحالة</th>
                          <th className="py-3 px-3.5 font-semibold">
                            تاريخ التسجيل
                          </th>
                          <th className="py-3 px-3.5 font-semibold">إجراءات</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[var(--af-border)]">
                        {filteredUsers.map((u) => (
                          <tr
                            key={u.id}
                            className="hover:bg-[var(--af-surface-2)]/50"
                          >
                            <td className="py-3 px-3.5 font-semibold whitespace-nowrap">
                              {u.fullName}
                            </td>
                            <td className="py-3 px-3.5 whitespace-nowrap">
                              <span
                                dir="ltr"
                                className="font-mono text-[11px] text-[var(--af-text-muted)]"
                              >
                                {u.email}
                              </span>
                            </td>
                            <td className="py-3 px-3.5 whitespace-nowrap">
                              <span
                                dir="ltr"
                                className="font-mono font-bold tabular-nums text-[#F97316]"
                              >
                                {u.creditsBalance}
                              </span>{' '}
                              كريديت
                            </td>
                            <td className="py-3 px-3.5 whitespace-nowrap">
                              <span
                                dir="ltr"
                                className="font-mono tabular-nums"
                              >
                                {u.promptExtractorUsed}/{u.promptExtractorLimit}
                              </span>
                            </td>
                            <td className="py-3 px-3.5 whitespace-nowrap">
                              {u.isSuspended ? (
                                <span className="inline-flex px-2 py-0.5 rounded-full bg-rose-500/15 border border-rose-500/30 text-rose-500 dark:text-rose-300 text-[10px] font-semibold">
                                  معلق
                                </span>
                              ) : (
                                <span className="inline-flex px-2 py-0.5 rounded-full bg-emerald-500/15 border border-emerald-500/30 text-emerald-500 dark:text-emerald-300 text-[10px] font-semibold">
                                  نشط
                                </span>
                              )}
                            </td>
                            <td className="py-3 px-3.5 whitespace-nowrap text-[11px] text-[var(--af-text-muted)]">
                              {new Date(u.createdAt).toLocaleDateString(
                                'ar-EG',
                                {
                                  year: 'numeric',
                                  month: 'short',
                                  day: 'numeric',
                                }
                              )}
                            </td>
                            <td className="py-3 px-3.5 whitespace-nowrap">
                              <div className="inline-flex items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => {
                                    setAdjustTargetUser(u);
                                    setAdjustMode('add');
                                    setAdjustAmount('50');
                                    setAdjustReason('');
                                    setAdjustError(null);
                                  }}
                                  className="px-2.5 py-1 rounded-lg bg-[#F97316]/15 border border-[#F97316]/35 text-[#F97316] hover:bg-[#F97316]/25 text-[11px] font-semibold cursor-pointer"
                                >
                                  تعديل الرصيد
                                </button>
                                <button
                                  type="button"
                                  onClick={() => void handleToggleSuspend(u)}
                                  className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border text-[11px] font-semibold cursor-pointer ${
                                    u.isSuspended
                                      ? 'bg-emerald-500/15 border-emerald-500/35 text-emerald-500 dark:text-emerald-300'
                                      : 'bg-rose-500/12 border-rose-500/30 text-rose-500 dark:text-rose-400'
                                  }`}
                                >
                                  {u.isSuspended ? (
                                    <>
                                      <UserCheck className="w-3 h-3" />
                                      <span>تفعيل</span>
                                    </>
                                  ) : (
                                    <>
                                      <Ban className="w-3 h-3" />
                                      <span>تعليق</span>
                                    </>
                                  )}
                                </button>
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* ================= TAB 4: ENGINES & MULTIPLIERS ================= */}
          {activeTab === 'engines' && (
            <div className="max-w-5xl mx-auto space-y-6">
              {enginesLoading ? (
                <div className="py-12 flex items-center justify-center gap-2 text-xs text-[var(--af-text-muted)]">
                  <Loader2 className="w-4 h-4 animate-spin text-[#F97316]" />
                  <span>جاري تحميل المحركات...</span>
                </div>
              ) : (
                <>
                  {/* Engines List */}
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    {engines.map((eng) => (
                      <div
                        key={eng.id}
                        className="rounded-2xl bg-[var(--af-surface)] border border-[var(--af-border)] p-5 space-y-4"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <h3 dir="ltr" className="font-mono text-sm font-bold">
                            {eng.displayName}
                          </h3>
                          <label className="inline-flex items-center gap-1.5 text-[11px] cursor-pointer">
                            <input
                              type="checkbox"
                              checked={eng.isActive}
                              onChange={(e) =>
                                setEngines((prev) =>
                                  prev.map((item) =>
                                    item.id === eng.id
                                      ? { ...item, isActive: e.target.checked }
                                      : item
                                  )
                                )
                              }
                              className="accent-[#F97316]"
                            />
                            <span>{eng.isActive ? 'مفعّل' : 'متوقف'}</span>
                          </label>
                        </div>

                        <div className="space-y-3">
                          <div className="space-y-1">
                            <label className="block text-[11px] text-[var(--af-text-muted)]">
                              التكلفة الأساسية (كريديت / 1K)
                            </label>
                            <input
                              type="number"
                              dir="ltr"
                              min={1}
                              value={eng.creditCost}
                              onChange={(e) =>
                                setEngines((prev) =>
                                  prev.map((item) =>
                                    item.id === eng.id
                                      ? {
                                          ...item,
                                          creditCost: Math.max(
                                            1,
                                            Number(e.target.value)
                                          ),
                                        }
                                      : item
                                  )
                                )
                              }
                              className="w-full px-3 py-2 rounded-xl bg-[var(--af-surface-2)] border border-[var(--af-border)] font-mono text-xs text-left focus:outline-none focus:border-[#F97316]"
                            />
                          </div>

                          <div className="space-y-1">
                            <label className="block text-[11px] text-[var(--af-text-muted)]">
                              تكلفة RunningHub API ($)
                            </label>
                            <input
                              type="number"
                              dir="ltr"
                              step="0.001"
                              min={0}
                              value={eng.apiCostUsd}
                              onChange={(e) =>
                                setEngines((prev) =>
                                  prev.map((item) =>
                                    item.id === eng.id
                                      ? {
                                          ...item,
                                          apiCostUsd: Math.max(
                                            0,
                                            Number(e.target.value)
                                          ),
                                        }
                                      : item
                                  )
                                )
                              }
                              className="w-full px-3 py-2 rounded-xl bg-[var(--af-surface-2)] border border-[var(--af-border)] font-mono text-xs text-left focus:outline-none focus:border-[#F97316]"
                            />
                          </div>
                        </div>

                        <button
                          type="button"
                          disabled={savingEngineId === eng.id}
                          onClick={() => void handleSaveEngine(eng)}
                          className="w-full py-2 rounded-xl bg-[#F97316] hover:bg-[#FB923C] text-[#111214] text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-60"
                        >
                          {savingEngineId === eng.id ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          ) : (
                            <Save className="w-3.5 h-3.5" />
                          )}
                          <span>حفظ</span>
                        </button>
                      </div>
                    ))}
                  </div>

                  {/* Resolution Multipliers Strip */}
                  <div className="rounded-2xl bg-[var(--af-surface)] border border-[var(--af-border)] p-5 space-y-4">
                    <div className="flex items-center gap-2">
                      <Sliders className="w-4 h-4 text-[#F97316]" />
                      <div>
                        <h3 className="text-sm font-bold">
                          مضاعفات الدقة (Resolution Multipliers)
                        </h3>
                        <p className="text-[11px] text-[var(--af-text-muted)]">
                          تُحسب التكلفة النهائية بالمعادلة{' '}
                          <span dir="ltr" className="font-mono">
                            ceil(base_cost × batch × multiplier)
                          </span>{' '}
                          • قاعدة الأمان:{' '}
                          <span dir="ltr" className="font-mono">
                            1 Credit = $0.01
                          </span>
                        </p>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                      {(['1K', '2K', '4K'] as const).map((res) => (
                        <div key={res} className="space-y-1">
                          <label
                            dir="ltr"
                            className="block text-xs font-mono font-bold text-right"
                          >
                            {res}
                          </label>
                          <input
                            type="number"
                            dir="ltr"
                            step="0.1"
                            min={0.5}
                            value={multipliers[res]}
                            onChange={(e) =>
                              setMultipliers((prev) => ({
                                ...prev,
                                [res]: Math.max(0.5, Number(e.target.value)),
                              }))
                            }
                            className="w-full px-3 py-2 rounded-xl bg-[var(--af-surface-2)] border border-[var(--af-border)] font-mono text-xs text-left focus:outline-none focus:border-[#F97316]"
                          />
                        </div>
                      ))}
                    </div>

                    <div className="flex justify-end">
                      <button
                        type="button"
                        disabled={savingMultipliers}
                        onClick={() => void handleSaveMultipliers()}
                        className="inline-flex items-center gap-1.5 px-5 py-2 rounded-xl bg-[#F97316] hover:bg-[#FB923C] text-[#111214] text-xs font-bold cursor-pointer disabled:opacity-60"
                      >
                        {savingMultipliers ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <Save className="w-3.5 h-3.5" />
                        )}
                        <span>حفظ المضاعفات</span>
                      </button>
                    </div>
                  </div>
                </>
              )}
            </div>
          )}

          {/* ================= TAB 5: PACKAGES ================= */}
          {activeTab === 'packages' && (
            <div className="max-w-6xl mx-auto space-y-5">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <h2 className="text-sm font-bold">إدارة باقات الكريديت</h2>
                  <p className="text-[11px] text-[var(--af-text-muted)]">
                    تظهر الباقات المفعّلة للطلاب داخل نافذة المحفظة في الاستوديو
                    فقط
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleAddPackageDraft}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#F97316] hover:bg-[#FB923C] text-[#111214] text-xs font-bold cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>إضافة باقة</span>
                </button>
              </div>

              {packagesLoading ? (
                <div className="py-12 flex items-center justify-center gap-2 text-xs text-[var(--af-text-muted)]">
                  <Loader2 className="w-4 h-4 animate-spin text-[#F97316]" />
                  <span>جاري تحميل الباقات...</span>
                </div>
              ) : (
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
                  {packages.map((pkg) => (
                    <div
                      key={pkg.id}
                      className={`rounded-2xl bg-[var(--af-surface)] border p-5 space-y-3.5 ${
                        pkg.isPopular
                          ? 'border-[#F97316]'
                          : 'border-[var(--af-border)]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span
                          dir="ltr"
                          className="font-mono text-xs font-bold text-[#F97316]"
                        >
                          {pkg.nameEn}
                        </span>
                        <div className="flex items-center gap-3 text-[11px]">
                          <label className="inline-flex items-center gap-1 cursor-pointer">
                            <input
                              type="checkbox"
                              checked={pkg.isPopular}
                              onChange={(e) =>
                                setPackages((prev) =>
                                  prev.map((item) =>
                                    item.id === pkg.id
                                      ? { ...item, isPopular: e.target.checked }
                                      : item
                                  )
                                )
                              }
                              className="accent-[#F97316]"
                            />
                            <span>الأكثر طلباً</span>
                          </label>
                          <label className="inline-flex items-center gap-1 cursor-pointer">
                            <input
                              type="checkbox"
                              checked={pkg.isActive}
                              onChange={(e) =>
                                setPackages((prev) =>
                                  prev.map((item) =>
                                    item.id === pkg.id
                                      ? { ...item, isActive: e.target.checked }
                                      : item
                                  )
                                )
                              }
                              className="accent-[#F97316]"
                            />
                            <span>مفعّلة</span>
                          </label>
                        </div>
                      </div>

                      <div className="grid grid-cols-2 gap-2.5">
                        <div className="space-y-1">
                          <label className="block text-[10px] text-[var(--af-text-muted)]">
                            الاسم (EN)
                          </label>
                          <input
                            type="text"
                            dir="ltr"
                            value={pkg.nameEn}
                            onChange={(e) =>
                              setPackages((prev) =>
                                prev.map((item) =>
                                  item.id === pkg.id
                                    ? { ...item, nameEn: e.target.value }
                                    : item
                                )
                              )
                            }
                            className="w-full px-2.5 py-1.5 rounded-lg bg-[var(--af-surface-2)] border border-[var(--af-border)] font-mono text-xs text-left focus:outline-none focus:border-[#F97316]"
                          />
                        </div>
                        <div className="space-y-1">
                          <label className="block text-[10px] text-[var(--af-text-muted)]">
                            الاسم (AR)
                          </label>
                          <input
                            type="text"
                            value={pkg.nameAr}
                            onChange={(e) =>
                              setPackages((prev) =>
                                prev.map((item) =>
                                  item.id === pkg.id
                                    ? { ...item, nameAr: e.target.value }
                                    : item
                                )
                              )
                            }
                            className="w-full px-2.5 py-1.5 rounded-lg bg-[var(--af-surface-2)] border border-[var(--af-border)] text-xs focus:outline-none focus:border-[#F97316]"
                          />
                        </div>
                      </div>

                      <div className="space-y-1">
                        <label className="block text-[10px] text-[var(--af-text-muted)]">
                          الوصف المختصر
                        </label>
                        <input
                          type="text"
                          value={pkg.subtitleAr}
                          onChange={(e) =>
                            setPackages((prev) =>
                              prev.map((item) =>
                                item.id === pkg.id
                                  ? { ...item, subtitleAr: e.target.value }
                                  : item
                              )
                            )
                          }
                          className="w-full px-2.5 py-1.5 rounded-lg bg-[var(--af-surface-2)] border border-[var(--af-border)] text-xs focus:outline-none focus:border-[#F97316]"
                        />
                      </div>

                      <div className="grid grid-cols-3 gap-2">
                        <div className="space-y-1">
                          <label className="block text-[10px] text-[var(--af-text-muted)]">
                            أساسي (كريديت)
                          </label>
                          <input
                            type="number"
                            dir="ltr"
                            min={1}
                            value={pkg.baseCredits}
                            onChange={(e) =>
                              setPackages((prev) =>
                                prev.map((item) =>
                                  item.id === pkg.id
                                    ? {
                                        ...item,
                                        baseCredits: Math.max(
                                          1,
                                          Number(e.target.value)
                                        ),
                                      }
                                    : item
                                )
                              )
                            }
                            className="w-full px-2.5 py-1.5 rounded-lg bg-[var(--af-surface-2)] border border-[var(--af-border)] font-mono text-xs text-left focus:outline-none focus:border-[#F97316]"
                          />
                        </div>
                        <div className="space-y-1">
                          <label className="block text-[10px] text-[var(--af-text-muted)]">
                            إضافي مجاني
                          </label>
                          <input
                            type="number"
                            dir="ltr"
                            min={0}
                            value={pkg.bonusCredits}
                            onChange={(e) =>
                              setPackages((prev) =>
                                prev.map((item) =>
                                  item.id === pkg.id
                                    ? {
                                        ...item,
                                        bonusCredits: Math.max(
                                          0,
                                          Number(e.target.value)
                                        ),
                                      }
                                    : item
                                )
                              )
                            }
                            className="w-full px-2.5 py-1.5 rounded-lg bg-[var(--af-surface-2)] border border-[var(--af-border)] font-mono text-xs text-left focus:outline-none focus:border-[#F97316]"
                          />
                        </div>
                        <div className="space-y-1">
                          <label className="block text-[10px] text-[var(--af-text-muted)]">
                            السعر ($)
                          </label>
                          <input
                            type="number"
                            dir="ltr"
                            min={0}
                            step="1"
                            value={pkg.priceUsd}
                            onChange={(e) =>
                              setPackages((prev) =>
                                prev.map((item) =>
                                  item.id === pkg.id
                                    ? {
                                        ...item,
                                        priceUsd: Math.max(
                                          0,
                                          Number(e.target.value)
                                        ),
                                      }
                                    : item
                                )
                              )
                            }
                            className="w-full px-2.5 py-1.5 rounded-lg bg-[var(--af-surface-2)] border border-[var(--af-border)] font-mono text-xs text-left focus:outline-none focus:border-[#F97316]"
                          />
                        </div>
                      </div>

                      {/* Features Line-by-Line Editor */}
                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between">
                          <label className="text-[10px] text-[var(--af-text-muted)]">
                            المميزات (سطر لكل ميزة)
                          </label>
                          <button
                            type="button"
                            onClick={() =>
                              setPackages((prev) =>
                                prev.map((item) =>
                                  item.id === pkg.id
                                    ? {
                                        ...item,
                                        featuresAr: [...item.featuresAr, ''],
                                      }
                                    : item
                                )
                              )
                            }
                            className="text-[10px] font-semibold text-[#F97316] hover:underline cursor-pointer"
                          >
                            + إضافة سطر
                          </button>
                        </div>

                        <div className="space-y-1.5">
                          {pkg.featuresAr.map((feat, idx) => (
                            <div key={idx} className="flex items-center gap-1.5">
                              <input
                                type="text"
                                value={feat}
                                onChange={(e) =>
                                  setPackages((prev) =>
                                    prev.map((item) => {
                                      if (item.id !== pkg.id) return item;
                                      const nextFeats = [...item.featuresAr];
                                      nextFeats[idx] = e.target.value;
                                      return { ...item, featuresAr: nextFeats };
                                    })
                                  )
                                }
                                className="flex-1 px-2.5 py-1 rounded-lg bg-[var(--af-surface-2)] border border-[var(--af-border)] text-[11px] focus:outline-none focus:border-[#F97316]"
                              />
                              <button
                                type="button"
                                aria-label="حذف الميزة"
                                onClick={() =>
                                  setPackages((prev) =>
                                    prev.map((item) =>
                                      item.id === pkg.id
                                        ? {
                                            ...item,
                                            featuresAr: item.featuresAr.filter(
                                              (_, j) => j !== idx
                                            ),
                                          }
                                        : item
                                    )
                                  )
                                }
                                className="p-1 rounded-md text-[var(--af-text-muted)] hover:text-rose-400 cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          ))}
                        </div>
                      </div>

                      <button
                        type="button"
                        disabled={savingPackageId === pkg.id}
                        onClick={() => void handleSavePackage(pkg)}
                        className="w-full py-2 rounded-xl bg-[#F97316] hover:bg-[#FB923C] text-[#111214] text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-60"
                      >
                        {savingPackageId === pkg.id ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <Save className="w-3.5 h-3.5" />
                        )}
                        <span>{pkg.isNew ? 'إنشاء الباقة' : 'حفظ الباقة'}</span>
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </main>
      </div>

      {/* Generated Voucher Codes Result Modal */}
      {generatedCodesModal && (
        <div
          onClick={() => setGeneratedCodesModal(null)}
          className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-2xl bg-[var(--af-surface)] border border-[var(--af-border-strong)] shadow-2xl overflow-hidden"
          >
            <div className="px-5 py-4 border-b border-[var(--af-border)] flex items-center justify-between">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-500" />
                <h3 className="text-sm font-bold">
                  تم توليد {generatedCodesModal.length} كود شحن
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setGeneratedCodesModal(null)}
                className="p-1 rounded-lg hover:bg-[var(--af-surface-2)] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-4">
              <div
                dir="ltr"
                className="max-h-56 overflow-y-auto arch-scroll rounded-xl bg-[var(--af-surface-2)] border border-[var(--af-border)] p-3 font-mono text-xs space-y-1.5 text-left"
              >
                {generatedCodesModal.map((code) => (
                  <div key={code}>{code}</div>
                ))}
              </div>

              <button
                type="button"
                onClick={() =>
                  void copyText(generatedCodesModal.join('\n'), 'batch-copy')
                }
                className="w-full py-2.5 rounded-xl bg-[#F97316] hover:bg-[#FB923C] text-[#111214] text-xs font-bold inline-flex items-center justify-center gap-2 cursor-pointer"
              >
                {copiedKey === 'batch-copy' ? (
                  <>
                    <Check className="w-4 h-4" />
                    <span>تم نسخ جميع الأكواد</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-4 h-4" />
                    <span>نسخ جميع الأكواد</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Manual Credit Adjustment Modal (Tab 3) */}
      {adjustTargetUser && (
        <div
          onClick={() => setAdjustTargetUser(null)}
          className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <form
            onSubmit={handleConfirmCreditAdjust}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-2xl bg-[var(--af-surface)] border border-[var(--af-border-strong)] shadow-2xl overflow-hidden"
          >
            <div className="px-5 py-4 border-b border-[var(--af-border)] flex items-center justify-between">
              <div>
                <h3 className="text-sm font-bold">تعديل رصيد الكريديت</h3>
                <p className="text-[11px] text-[var(--af-text-muted)]">
                  {adjustTargetUser.fullName} — الرصيد الحالي:{' '}
                  <span
                    dir="ltr"
                    className="font-mono font-bold text-[#F97316]"
                  >
                    {adjustTargetUser.creditsBalance}
                  </span>{' '}
                  كريديت
                </p>
              </div>
              <button
                type="button"
                onClick={() => setAdjustTargetUser(null)}
                className="p-1 rounded-lg hover:bg-[var(--af-surface-2)] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-4">
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setAdjustMode('add')}
                  className={`py-2 rounded-xl text-xs font-bold border cursor-pointer ${
                    adjustMode === 'add'
                      ? 'bg-emerald-500/15 border-emerald-500 text-emerald-500 dark:text-emerald-300'
                      : 'bg-[var(--af-surface-2)] border-[var(--af-border)] text-[var(--af-text-muted)]'
                  }`}
                >
                  + إضافة كريديت
                </button>
                <button
                  type="button"
                  onClick={() => setAdjustMode('deduct')}
                  className={`py-2 rounded-xl text-xs font-bold border cursor-pointer ${
                    adjustMode === 'deduct'
                      ? 'bg-rose-500/15 border-rose-500 text-rose-500 dark:text-rose-300'
                      : 'bg-[var(--af-surface-2)] border-[var(--af-border)] text-[var(--af-text-muted)]'
                  }`}
                >
                  - خصم كريديت
                </button>
              </div>

              <div className="space-y-1">
                <label className="block text-xs font-semibold text-[var(--af-text-muted)]">
                  الكمية (كريديت)
                </label>
                <input
                  type="number"
                  dir="ltr"
                  min={1}
                  required
                  value={adjustAmount}
                  onChange={(e) => {
                    setAdjustAmount(e.target.value);
                    setAdjustError(null);
                  }}
                  className="w-full px-3 py-2 rounded-xl bg-[var(--af-surface-2)] border border-[var(--af-border)] font-mono text-sm text-left focus:outline-none focus:border-[#F97316]"
                />
              </div>

              <div className="space-y-1">
                <label className="block text-xs font-semibold text-[var(--af-text-muted)]">
                  سبب التعديل (إلزامي)
                </label>
                <textarea
                  rows={2}
                  required
                  value={adjustReason}
                  onChange={(e) => {
                    setAdjustReason(e.target.value);
                    setAdjustError(null);
                  }}
                  placeholder="مثال: تعويض يدوي أو مكافأة مسابقة..."
                  className="w-full px-3 py-2 rounded-xl bg-[var(--af-surface-2)] border border-[var(--af-border)] text-xs focus:outline-none focus:border-[#F97316] resize-none"
                />
              </div>

              {adjustError && (
                <div className="text-xs text-rose-500 dark:text-rose-400">
                  {adjustError}
                </div>
              )}

              <button
                type="submit"
                disabled={adjustSubmitting}
                className="w-full py-2.5 rounded-xl bg-[#F97316] hover:bg-[#FB923C] text-[#111214] text-xs font-bold inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
              >
                {adjustSubmitting && (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                )}
                <span>تأكيد التعديل</span>
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Admin Feedback Toast */}
      {toast && (
        <div
          className={`fixed bottom-5 left-1/2 -translate-x-1/2 z-50 px-4 py-2.5 rounded-xl border text-xs font-semibold shadow-2xl flex items-center gap-2 ${
            toast.kind === 'error'
              ? 'bg-rose-950/95 border-rose-500/50 text-rose-100'
              : 'bg-emerald-950/95 border-emerald-500/45 text-emerald-100'
          }`}
        >
          {toast.kind === 'error' ? (
            <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
          ) : (
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
          )}
          <span>{toast.text}</span>
        </div>
      )}
    </div>
  );
}
