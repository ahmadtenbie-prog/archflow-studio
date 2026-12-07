'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  AlertTriangle,
  ArrowRight,
  Check,
  Coins,
  Copy,
  Cpu,
  DollarSign,
  Layers,
  Loader2,
  MessageCircle,
  Package,
  RefreshCw,
  Save,
  Search,
  ShieldCheck,
  Ticket,
  TrendingUp,
  Users,
  X,
} from 'lucide-react';
import {
  CREDIT_VALUE_USD,
  EXPECTED_CREDIT_COST_USD,
  type EconomyEngine,
  type EconomyPackage,
  type ResolutionMultipliers,
} from '@/lib/credits/economy';

interface AdminKpis {
  totalRevenueUsd: number;
  totalApiCostUsd: number;
  netProfitUsd: number;
  netMarginPct: number;
  totalStudents: number;
  totalOutstandingCredits: number;
}

interface AdminStudent {
  id: string;
  full_name: string;
  email: string;
  whatsapp: string;
  credits_balance: number;
  role: string;
  total_generations: number;
  created_at: string;
}

interface AdminVoucher {
  id: string;
  code: string;
  credits_amount: number;
  price_paid_usd: number;
  package_slug: string | null;
  status: string;
  redeemed_by: string | null;
  redeemed_by_name: string | null;
  redeemed_at: string | null;
  created_at: string;
}

type AdminTab = 'students' | 'vouchers' | 'engines' | 'packages';

export function AdminDashboardClient({ adminEmail }: { adminEmail: string }) {
  const [tab, setTab] = useState<AdminTab>('students');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const [kpis, setKpis] = useState<AdminKpis>({
    totalRevenueUsd: 0,
    totalApiCostUsd: 0,
    netProfitUsd: 0,
    netMarginPct: 0,
    totalStudents: 0,
    totalOutstandingCredits: 0,
  });
  const [students, setStudents] = useState<AdminStudent[]>([]);
  const [vouchers, setVouchers] = useState<AdminVoucher[]>([]);
  const [engines, setEngines] = useState<EconomyEngine[]>([]);
  const [packages, setPackages] = useState<EconomyPackage[]>([]);
  const [multipliers, setMultipliers] = useState<ResolutionMultipliers>({
    '1K': 1.0,
    '2K': 1.5,
    '4K': 2.0,
  });

  // Tab 1: Students search & manual adjust modal
  const [studentQuery, setStudentQuery] = useState('');
  const [adjustTarget, setAdjustTarget] = useState<AdminStudent | null>(null);
  const [adjustDelta, setAdjustDelta] = useState('50');
  const [adjustReason, setAdjustReason] = useState('');
  const [adjustSaving, setAdjustSaving] = useState(false);

  // Tab 2: Voucher generator
  const [voucherPreset, setVoucherPreset] = useState<'starter' | 'pro' | 'studio' | 'custom'>('pro');
  const [voucherCount, setVoucherCount] = useState(5);
  const [customCredits, setCustomCredits] = useState(100);
  const [customPrice, setCustomPrice] = useState(0);
  const [generatingVouchers, setGeneratingVouchers] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // Tab 3 & 4 saving flags
  const [savingKey, setSavingKey] = useState<string | null>(null);

  const notify = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 2800);
  };

  const fetchOverview = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/admin/overview', { cache: 'no-store' });
      const json = (await res.json()) as {
        ok?: boolean;
        error?: string;
        kpis?: AdminKpis;
        students?: AdminStudent[];
        vouchers?: AdminVoucher[];
        engines?: EconomyEngine[];
        packages?: EconomyPackage[];
        multipliers?: ResolutionMultipliers;
      };
      if (!res.ok || !json.ok) {
        setError(json.error || 'تعذر تحميل بيانات لوحة الإدارة');
        return;
      }
      if (json.kpis) setKpis(json.kpis);
      if (Array.isArray(json.students)) setStudents(json.students);
      if (Array.isArray(json.vouchers)) setVouchers(json.vouchers);
      if (Array.isArray(json.engines)) setEngines(json.engines);
      if (Array.isArray(json.packages)) setPackages(json.packages);
      if (json.multipliers) setMultipliers(json.multipliers);
    } catch {
      setError('تعذر الاتصال بالخادم');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void fetchOverview();
  }, [fetchOverview]);

  const filteredStudents = useMemo(() => {
    const q = studentQuery.trim().toLowerCase();
    if (!q) return students;
    return students.filter(
      (s) =>
        s.full_name.toLowerCase().includes(q) ||
        s.email.toLowerCase().includes(q) ||
        s.whatsapp.toLowerCase().includes(q)
    );
  }, [students, studentQuery]);

  const handleAdjustSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adjustTarget) return;
    const delta = Math.trunc(Number(adjustDelta));
    if (!Number.isFinite(delta) || delta === 0) return;

    setAdjustSaving(true);
    try {
      const res = await fetch('/api/admin/students/adjust', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId: adjustTarget.id,
          delta,
          reason: adjustReason.trim(),
        }),
      });
      const json = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok || !json.ok) {
        notify(json.error || 'تعذر تعديل الرصيد');
        return;
      }
      setAdjustTarget(null);
      setAdjustReason('');
      notify('تم تعديل رصيد الطالب بنجاح');
      await fetchOverview();
    } finally {
      setAdjustSaving(false);
    }
  };

  const handleGenerateVouchers = async (e: React.FormEvent) => {
    e.preventDefault();
    setGeneratingVouchers(true);
    try {
      let creditsAmount = customCredits;
      let pricePaidUsd = customPrice;
      if (voucherPreset !== 'custom') {
        const pkg = packages.find((p) => p.slug === voucherPreset);
        if (pkg) {
          creditsAmount = pkg.base_credits + pkg.bonus_credits;
          pricePaidUsd = pkg.price_usd;
        } else if (voucherPreset === 'starter') {
          creditsAmount = 250;
          pricePaidUsd = 5;
        } else if (voucherPreset === 'pro') {
          creditsAmount = 650;
          pricePaidUsd = 12;
        } else if (voucherPreset === 'studio') {
          creditsAmount = 1800;
          pricePaidUsd = 29;
        }
      }

      const res = await fetch('/api/admin/vouchers', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          count: voucherCount,
          packageSlug: voucherPreset,
          creditsAmount,
          pricePaidUsd,
        }),
      });
      const json = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok || !json.ok) {
        notify(json.error || 'تعذر توليد الأكواد');
        return;
      }
      notify(`تم توليد ${voucherCount} كود شحن بنجاح`);
      await fetchOverview();
    } finally {
      setGeneratingVouchers(false);
    }
  };

  const handleCopyVoucher = async (v: AdminVoucher) => {
    const text = [
      '🎉 كود شحن ArchFlow Studio جاهز للتفعيل:',
      `الكود: ${v.code}`,
      `الرصيد: ${v.credits_amount} كريديت (دائم لا تنتهي صلاحيته)`,
      'ادخل إلى الاستوديو واضغط "+ شحن" ثم الصق الكود.',
    ].join('\n');
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(v.id);
      notify(`تم نسخ الكود ${v.code} بصيغة واتساب`);
      setTimeout(() => setCopiedId(null), 1800);
    } catch {
      notify('تعذر النسخ إلى الحافظة');
    }
  };

  const handleToggleVoucher = async (v: AdminVoucher) => {
    if (v.status === 'redeemed') return;
    const nextStatus = v.status === 'active' ? 'disabled' : 'active';
    const res = await fetch('/api/admin/vouchers', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: v.id, status: nextStatus }),
    });
    if (res.ok) {
      notify(nextStatus === 'active' ? 'تم تفعيل الكود' : 'تم تعطيل الكود');
      await fetchOverview();
    }
  };

  const handleSaveEngine = async (eng: EconomyEngine) => {
    setSavingKey(`eng:${eng.slug}`);
    try {
      const res = await fetch('/api/admin/pricing', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ kind: 'engine', engine: eng }),
      });
      if (res.ok) notify(`تم حفظ إعدادات محرك ${eng.name}`);
      else notify('تعذر حفظ إعدادات المحرك');
    } finally {
      setSavingKey(null);
    }
  };

  const handleSaveMultipliers = async () => {
    setSavingKey('multipliers');
    try {
      const res = await fetch('/api/admin/pricing', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ kind: 'multipliers', multipliers }),
      });
      if (res.ok) notify('تم حفظ مضاعفات الدقة (1K / 2K / 4K)');
      else notify('تعذر حفظ المضاعفات');
    } finally {
      setSavingKey(null);
    }
  };

  const handleSavePackage = async (pkg: EconomyPackage) => {
    setSavingKey(`pkg:${pkg.slug}`);
    try {
      const res = await fetch('/api/admin/pricing', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ kind: 'package', pkg }),
      });
      if (res.ok) notify(`تم حفظ باقة ${pkg.name_ar}`);
      else notify('تعذر حفظ الباقة');
    } finally {
      setSavingKey(null);
    }
  };

  return (
    <div
      dir="rtl"
      className="min-h-screen h-screen overflow-y-auto arch-scroll bg-[#141416] text-[#F4F4F5] font-sans"
    >
      {/* Top Bar */}
      <header className="sticky top-0 z-30 h-14 bg-[#141416]/95 backdrop-blur-md border-b border-[#28282D] px-4 sm:px-8 flex items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-lg bg-[#F97316] text-[#111214] flex items-center justify-center">
            <Layers className="w-4 h-4 stroke-[2.25]" />
          </div>
          <div>
            <h1 className="text-sm font-bold leading-tight">
              لوحة إدارة ArchFlow Studio
            </h1>
            <div className="text-[11px] text-[#A1A1AA]" dir="ltr">
              {adminEmail}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => void fetchOverview()}
            disabled={loading}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#1B1B1F] hover:bg-[#232329] border border-[#28282D] text-xs font-medium cursor-pointer disabled:opacity-60"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>تحديث</span>
          </button>
          <Link
            href="/studio"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#F97316] hover:bg-[#FB923C] text-[#111214] text-xs font-bold"
          >
            <ArrowRight className="w-3.5 h-3.5" />
            <span>العودة للاستوديو</span>
          </Link>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-8 py-6 space-y-6">
        {toast && (
          <div className="fixed bottom-5 left-1/2 -translate-x-1/2 z-50 px-4 py-2.5 rounded-xl bg-emerald-950/95 border border-emerald-700/70 text-emerald-100 text-xs font-medium shadow-2xl">
            {toast}
          </div>
        )}

        {error && (
          <div className="p-4 rounded-2xl bg-red-500/10 border border-red-500/30 text-xs text-red-400">
            {error}
          </div>
        )}

        {/* Top KPI Cards */}
        <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="rounded-2xl bg-[#1B1B1F] border border-[#28282D] p-4 space-y-2">
            <div className="flex items-center justify-between text-xs text-[#A1A1AA]">
              <span>إجمالي المبيعات المحصّلة</span>
              <DollarSign className="w-4 h-4 text-emerald-400" />
            </div>
            <div className="text-2xl font-extrabold font-mono text-emerald-400" dir="ltr">
              ${kpis.totalRevenueUsd.toFixed(2)}
            </div>
          </div>

          <div className="rounded-2xl bg-[#1B1B1F] border border-[#28282D] p-4 space-y-2">
            <div className="flex items-center justify-between text-xs text-[#A1A1AA]">
              <span>تكلفة التشغيل الفعلية RunningHub</span>
              <Cpu className="w-4 h-4 text-amber-400" />
            </div>
            <div className="text-2xl font-extrabold font-mono text-amber-400" dir="ltr">
              ${kpis.totalApiCostUsd.toFixed(3)}
            </div>
          </div>

          <div className="rounded-2xl bg-[#1B1B1F] border border-[#28282D] p-4 space-y-2">
            <div className="flex items-center justify-between text-xs text-[#A1A1AA]">
              <span>صافي الربح الفعلي والهامش</span>
              <TrendingUp className="w-4 h-4 text-[#F97316]" />
            </div>
            <div className="flex items-baseline justify-between gap-2" dir="ltr">
              <span className="text-2xl font-extrabold font-mono text-white">
                ${kpis.netProfitUsd.toFixed(2)}
              </span>
              <span className="px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-400 text-xs font-mono font-bold">
                {kpis.netMarginPct.toFixed(1)}%
              </span>
            </div>
          </div>

          <div className="rounded-2xl bg-[#1B1B1F] border border-[#28282D] p-4 space-y-2">
            <div className="flex items-center justify-between text-xs text-[#A1A1AA]">
              <span>الطلاب والالتزامات بالكريديت</span>
              <Users className="w-4 h-4 text-sky-400" />
            </div>
            <div className="flex items-baseline justify-between gap-2">
              <span className="text-2xl font-extrabold font-mono" dir="ltr">
                {kpis.totalStudents}
              </span>
              <span className="text-xs text-[#A1A1AA]">
                الرصيد المتبقي:{' '}
                <strong className="font-mono text-[#F97316]" dir="ltr">
                  {kpis.totalOutstandingCredits.toLocaleString()}
                </strong>
              </span>
            </div>
          </div>
        </section>

        {/* Navigation Tabs */}
        <nav className="flex flex-wrap items-center gap-2 border-b border-[#28282D] pb-3">
          {(
            [
              { id: 'students', label: 'إدارة الطلاب والأرصدة', icon: Users },
              { id: 'vouchers', label: 'مولّد أكواد الشحن', icon: Ticket },
              { id: 'engines', label: 'المحركات والتسعير', icon: Cpu },
              { id: 'packages', label: 'إدارة الباقات', icon: Package },
            ] as const
          ).map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#F97316] text-[#111214]'
                    : 'bg-[#1B1B1F] text-[#A1A1AA] hover:text-white border border-[#28282D]'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        {/* TAB 1: STUDENTS */}
        {tab === 'students' && (
          <section className="rounded-2xl bg-[#1B1B1F] border border-[#28282D] overflow-hidden">
            <div className="p-4 border-b border-[#28282D] flex flex-wrap items-center justify-between gap-3">
              <div className="relative w-full sm:w-80">
                <Search className="w-4 h-4 text-[#71717A] absolute right-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={studentQuery}
                  onChange={(e) => setStudentQuery(e.target.value)}
                  placeholder="ابحث بالاسم، البريد، أو رقم الواتساب..."
                  className="w-full pr-9 pl-3 py-2 rounded-xl bg-[#141416] border border-[#28282D] text-xs focus:outline-none focus:border-[#F97316]"
                />
              </div>
              <div className="text-xs text-[#A1A1AA]">
                عرض <strong className="text-white">{filteredStudents.length}</strong> طالب
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-xs text-right">
                <thead className="bg-[#141416] text-[#A1A1AA] border-b border-[#28282D]">
                  <tr>
                    <th className="py-3 px-4 font-semibold">الطالب</th>
                    <th className="py-3 px-4 font-semibold">الواتساب</th>
                    <th className="py-3 px-4 font-semibold">الرصيد الحالي</th>
                    <th className="py-3 px-4 font-semibold">التوليدات</th>
                    <th className="py-3 px-4 font-semibold">تاريخ الانضمام</th>
                    <th className="py-3 px-4 font-semibold">إجراء</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#28282D]">
                  {filteredStudents.map((st) => {
                    const waDigits = st.whatsapp.replace(/[^\d]/g, '');
                    return (
                      <tr key={st.id} className="hover:bg-white/[0.02]">
                        <td className="py-3 px-4">
                          <div className="font-semibold text-white">
                            {st.full_name || 'بدون اسم'}
                          </div>
                          <div className="text-[11px] text-[#A1A1AA]" dir="ltr">
                            {st.email}
                          </div>
                        </td>
                        <td className="py-3 px-4">
                          {waDigits ? (
                            <a
                              href={`https://wa.me/${waDigits}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              dir="ltr"
                              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-emerald-500/15 text-emerald-400 hover:bg-emerald-500/25 font-mono text-[11px]"
                            >
                              <MessageCircle className="w-3.5 h-3.5" />
                              <span>{st.whatsapp}</span>
                            </a>
                          ) : (
                            <span className="text-[#71717A]">—</span>
                          )}
                        </td>
                        <td className="py-3 px-4">
                          <span
                            dir="ltr"
                            className="inline-flex items-center gap-1 font-mono font-bold text-[#F97316]"
                          >
                            <Coins className="w-3.5 h-3.5" />
                            {st.credits_balance}
                          </span>
                        </td>
                        <td className="py-3 px-4 font-mono" dir="ltr">
                          {st.total_generations}
                        </td>
                        <td className="py-3 px-4 text-[#A1A1AA]">
                          {st.created_at
                            ? new Date(st.created_at).toLocaleDateString('ar-EG')
                            : '—'}
                        </td>
                        <td className="py-3 px-4">
                          <button
                            type="button"
                            onClick={() => {
                              setAdjustTarget(st);
                              setAdjustDelta('50');
                              setAdjustReason('');
                            }}
                            className="px-3 py-1.5 rounded-lg bg-[#232329] hover:bg-[#F97316] hover:text-[#111214] border border-[#32323B] text-[11px] font-bold transition-colors cursor-pointer"
                          >
                            ± تعديل الرصيد
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                  {filteredStudents.length === 0 && (
                    <tr>
                      <td colSpan={6} className="py-10 text-center text-[#71717A]">
                        لا يوجد طلاب مطابقون للبحث
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </section>
        )}

        {/* TAB 2: VOUCHER GENERATOR */}
        {tab === 'vouchers' && (
          <section className="space-y-4">
            <form
              onSubmit={handleGenerateVouchers}
              className="rounded-2xl bg-[#1B1B1F] border border-[#28282D] p-5 flex flex-wrap items-end gap-4"
            >
              <div className="space-y-1.5">
                <label className="block text-[11px] font-semibold text-[#A1A1AA]">
                  الباقة
                </label>
                <select
                  value={voucherPreset}
                  onChange={(e) =>
                    setVoucherPreset(
                      e.target.value as 'starter' | 'pro' | 'studio' | 'custom'
                    )
                  }
                  className="px-3 py-2 rounded-xl bg-[#141416] border border-[#28282D] text-xs cursor-pointer"
                >
                  <option value="starter">Starter (250 كريديت / $5)</option>
                  <option value="pro">Pro (650 كريديت / $12)</option>
                  <option value="studio">Studio (1,800 كريديت / $29)</option>
                  <option value="custom">مخصص (Custom)</option>
                </select>
              </div>

              <div className="space-y-1.5">
                <label className="block text-[11px] font-semibold text-[#A1A1AA]">
                  عدد الأكواد (1 - 50)
                </label>
                <input
                  type="number"
                  dir="ltr"
                  min={1}
                  max={50}
                  value={voucherCount}
                  onChange={(e) =>
                    setVoucherCount(Math.min(50, Math.max(1, Number(e.target.value) || 1)))
                  }
                  className="w-24 px-3 py-2 rounded-xl bg-[#141416] border border-[#28282D] text-xs font-mono"
                />
              </div>

              {voucherPreset === 'custom' && (
                <>
                  <div className="space-y-1.5">
                    <label className="block text-[11px] font-semibold text-[#A1A1AA]">
                      عدد الكريديت
                    </label>
                    <input
                      type="number"
                      dir="ltr"
                      min={1}
                      value={customCredits}
                      onChange={(e) => setCustomCredits(Math.max(1, Number(e.target.value) || 1))}
                      className="w-28 px-3 py-2 rounded-xl bg-[#141416] border border-[#28282D] text-xs font-mono"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="block text-[11px] font-semibold text-[#A1A1AA]">
                      السعر المحصّل ($)
                    </label>
                    <input
                      type="number"
                      dir="ltr"
                      min={0}
                      step="0.5"
                      value={customPrice}
                      onChange={(e) => setCustomPrice(Math.max(0, Number(e.target.value) || 0))}
                      className="w-28 px-3 py-2 rounded-xl bg-[#141416] border border-[#28282D] text-xs font-mono"
                    />
                  </div>
                </>
              )}

              <button
                type="submit"
                disabled={generatingVouchers}
                className="inline-flex items-center gap-1.5 px-5 py-2 rounded-xl bg-[#F97316] hover:bg-[#FB923C] text-[#111214] text-xs font-bold cursor-pointer disabled:opacity-60"
              >
                {generatingVouchers ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Ticket className="w-3.5 h-3.5" />
                )}
                <span>توليد الأكواد</span>
              </button>
            </form>

            <div className="rounded-2xl bg-[#1B1B1F] border border-[#28282D] overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-xs text-right">
                  <thead className="bg-[#141416] text-[#A1A1AA] border-b border-[#28282D]">
                    <tr>
                      <th className="py-3 px-4 font-semibold">الكود</th>
                      <th className="py-3 px-4 font-semibold">الحالة</th>
                      <th className="py-3 px-4 font-semibold">الكريديت</th>
                      <th className="py-3 px-4 font-semibold">القيمة ($)</th>
                      <th className="py-3 px-4 font-semibold">المستخدم</th>
                      <th className="py-3 px-4 font-semibold">التاريخ</th>
                      <th className="py-3 px-4 font-semibold">إجراءات</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#28282D]">
                    {vouchers.map((v) => (
                      <tr key={v.id} className="hover:bg-white/[0.02]">
                        <td className="py-3 px-4 font-mono font-bold text-white" dir="ltr">
                          {v.code}
                        </td>
                        <td className="py-3 px-4">
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                              v.status === 'active'
                                ? 'bg-emerald-500/15 text-emerald-400'
                                : v.status === 'redeemed'
                                ? 'bg-sky-500/15 text-sky-400'
                                : 'bg-zinc-500/20 text-zinc-400'
                            }`}
                          >
                            {v.status === 'active'
                              ? 'نشط'
                              : v.status === 'redeemed'
                              ? 'مستخدم'
                              : 'معطّل'}
                          </span>
                        </td>
                        <td className="py-3 px-4 font-mono font-bold text-[#F97316]" dir="ltr">
                          {v.credits_amount}
                        </td>
                        <td className="py-3 px-4 font-mono" dir="ltr">
                          ${v.price_paid_usd.toFixed(2)}
                        </td>
                        <td className="py-3 px-4 text-[#A1A1AA]">
                          {v.redeemed_by_name || '—'}
                        </td>
                        <td className="py-3 px-4 text-[#A1A1AA]">
                          {v.created_at
                            ? new Date(v.created_at).toLocaleDateString('ar-EG')
                            : '—'}
                        </td>
                        <td className="py-3 px-4">
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => void handleCopyVoucher(v)}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#232329] hover:bg-[#32323B] text-[11px] font-medium cursor-pointer"
                            >
                              {copiedId === v.id ? (
                                <Check className="w-3 h-3 text-emerald-400" />
                              ) : (
                                <Copy className="w-3 h-3" />
                              )}
                              <span>نسخ</span>
                            </button>
                            {v.status !== 'redeemed' && (
                              <button
                                type="button"
                                onClick={() => void handleToggleVoucher(v)}
                                className="px-2.5 py-1 rounded-lg bg-[#232329] hover:bg-red-500/20 text-[11px] text-[#A1A1AA] hover:text-red-300 cursor-pointer"
                              >
                                {v.status === 'active' ? 'تعطيل' : 'تفعيل'}
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))}
                    {vouchers.length === 0 && (
                      <tr>
                        <td colSpan={7} className="py-10 text-center text-[#71717A]">
                          لم يتم توليد أي أكواد شحن بعد
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </section>
        )}

        {/* TAB 3: ENGINES & COST SAFETY */}
        {tab === 'engines' && (
          <section className="space-y-4">
            {/* Resolution Multipliers Card */}
            <div className="rounded-2xl bg-[#1B1B1F] border border-[#28282D] p-5 flex flex-wrap items-end justify-between gap-4">
              <div className="space-y-1">
                <h2 className="text-sm font-bold">مضاعفات الدقة (Resolution Multipliers)</h2>
                <p className="text-xs text-[#A1A1AA]">
                  الصيغة: التكلفة النهائية = كريديت المحرك × عدد الصور × مضاعف الدقة (مقرّب للأعلى).
                </p>
              </div>
              <div className="flex flex-wrap items-end gap-3">
                {(['1K', '2K', '4K'] as const).map((res) => (
                  <div key={res} className="space-y-1">
                    <label className="block text-[11px] font-mono text-[#A1A1AA]">{res}</label>
                    <input
                      type="number"
                      dir="ltr"
                      step="0.1"
                      min="0.5"
                      value={multipliers[res]}
                      onChange={(e) =>
                        setMultipliers((prev) => ({
                          ...prev,
                          [res]: Number(e.target.value) || 1.0,
                        }))
                      }
                      className="w-20 px-2.5 py-1.5 rounded-xl bg-[#141416] border border-[#28282D] text-xs font-mono"
                    />
                  </div>
                ))}
                <button
                  type="button"
                  disabled={savingKey === 'multipliers'}
                  onClick={() => void handleSaveMultipliers()}
                  className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-xl bg-[#F97316] hover:bg-[#FB923C] text-[#111214] text-xs font-bold cursor-pointer disabled:opacity-60"
                >
                  <Save className="w-3.5 h-3.5" />
                  <span>حفظ المضاعفات</span>
                </button>
              </div>
            </div>

            {/* Engines Safety Table */}
            <div className="rounded-2xl bg-[#1B1B1F] border border-[#28282D] overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-xs text-right">
                  <thead className="bg-[#141416] text-[#A1A1AA] border-b border-[#28282D]">
                    <tr>
                      <th className="py-3 px-4 font-semibold">المحرك</th>
                      <th className="py-3 px-4 font-semibold">تكلفة API الفعلية ($)</th>
                      <th className="py-3 px-4 font-semibold">سعر الطالب (كريديت)</th>
                      <th className="py-3 px-4 font-semibold">مؤشر الأمان ($0.01 / كريديت)</th>
                      <th className="py-3 px-4 font-semibold">مفعّل</th>
                      <th className="py-3 px-4 font-semibold">حفظ</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#28282D]">
                    {engines.map((eng, idx) => {
                      const ceilingUsd = eng.credit_cost * CREDIT_VALUE_USD;
                      const isFreeTool = eng.slug === 'extract-prompt';
                      const unsafe = !isFreeTool && eng.api_cost_usd > ceilingUsd;
                      const marginUsd = ceilingUsd - eng.api_cost_usd;

                      return (
                        <tr
                          key={eng.slug}
                          className={unsafe ? 'bg-red-500/10' : 'hover:bg-white/[0.02]'}
                        >
                          <td className="py-3 px-4">
                            <div className="font-bold text-white">{eng.name}</div>
                            <div className="text-[10px] font-mono text-[#71717A]" dir="ltr">
                              {eng.slug}
                            </div>
                          </td>
                          <td className="py-3 px-4">
                            <input
                              type="number"
                              dir="ltr"
                              step="0.001"
                              min="0"
                              value={eng.api_cost_usd}
                              onChange={(e) => {
                                const val = Number(e.target.value) || 0;
                                setEngines((prev) =>
                                  prev.map((item, i) =>
                                    i === idx ? { ...item, api_cost_usd: val } : item
                                  )
                                );
                              }}
                              className="w-24 px-2.5 py-1.5 rounded-lg bg-[#141416] border border-[#28282D] font-mono text-xs"
                            />
                          </td>
                          <td className="py-3 px-4">
                            <input
                              type="number"
                              dir="ltr"
                              min="0"
                              value={eng.credit_cost}
                              onChange={(e) => {
                                const val = Math.max(0, Math.trunc(Number(e.target.value) || 0));
                                setEngines((prev) =>
                                  prev.map((item, i) =>
                                    i === idx ? { ...item, credit_cost: val } : item
                                  )
                                );
                              }}
                              className="w-20 px-2.5 py-1.5 rounded-lg bg-[#141416] border border-[#28282D] font-mono text-xs"
                            />
                          </td>
                          <td className="py-3 px-4">
                            {isFreeTool ? (
                              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-sky-500/15 text-sky-400 text-[11px] font-semibold">
                                أداة مجانية محمية (15/يوم)
                              </span>
                            ) : unsafe ? (
                              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-red-500/20 text-red-400 text-[11px] font-bold">
                                <AlertTriangle className="w-3.5 h-3.5" />
                                <span>
                                  خطر خسارة! (السقف ${ceilingUsd.toFixed(3)})
                                </span>
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-500/15 text-emerald-400 text-[11px] font-semibold">
                                <ShieldCheck className="w-3.5 h-3.5" />
                                <span dir="ltr">+${marginUsd.toFixed(3)} / run</span>
                              </span>
                            )}
                          </td>
                          <td className="py-3 px-4">
                            <input
                              type="checkbox"
                              checked={eng.is_active}
                              onChange={(e) => {
                                const checked = e.target.checked;
                                setEngines((prev) =>
                                  prev.map((item, i) =>
                                    i === idx ? { ...item, is_active: checked } : item
                                  )
                                );
                              }}
                              className="accent-[#F97316] w-4 h-4 cursor-pointer"
                            />
                          </td>
                          <td className="py-3 px-4">
                            <button
                              type="button"
                              disabled={savingKey === `eng:${eng.slug}`}
                              onClick={() => void handleSaveEngine(eng)}
                              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#232329] hover:bg-[#F97316] hover:text-[#111214] text-[11px] font-bold cursor-pointer disabled:opacity-60"
                            >
                              <Save className="w-3 h-3" />
                              <span>حفظ</span>
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          </section>
        )}

        {/* TAB 4: PACKAGES PROFITABILITY */}
        {tab === 'packages' && (
          <section className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            {packages.map((pkg, idx) => {
              const totalCredits = pkg.base_credits + pkg.bonus_credits;
              const worstCaseCost = totalCredits * CREDIT_VALUE_USD;
              const worstCaseProfit = pkg.price_usd - worstCaseCost;
              const worstCaseMargin =
                pkg.price_usd > 0 ? (worstCaseProfit / pkg.price_usd) * 100 : 0;

              const expectedCost = totalCredits * EXPECTED_CREDIT_COST_USD;
              const expectedProfit = pkg.price_usd - expectedCost;
              const expectedMargin =
                pkg.price_usd > 0 ? (expectedProfit / pkg.price_usd) * 100 : 0;

              return (
                <div
                  key={pkg.slug}
                  className="rounded-2xl bg-[#1B1B1F] border border-[#28282D] p-5 space-y-4"
                >
                  <div className="flex items-center justify-between">
                    <div>
                      <h3 className="text-sm font-bold text-white">{pkg.name_ar}</h3>
                      <div className="text-[11px] font-mono text-[#71717A]" dir="ltr">
                        {pkg.slug}
                      </div>
                    </div>
                    <label className="flex items-center gap-1.5 text-xs text-[#A1A1AA] cursor-pointer">
                      <input
                        type="checkbox"
                        checked={pkg.is_active}
                        onChange={(e) => {
                          const checked = e.target.checked;
                          setPackages((prev) =>
                            prev.map((item, i) =>
                              i === idx ? { ...item, is_active: checked } : item
                            )
                          );
                        }}
                        className="accent-[#F97316]"
                      />
                      <span>مفعّلة</span>
                    </label>
                  </div>

                  <div className="grid grid-cols-3 gap-2">
                    <div className="space-y-1">
                      <label className="block text-[10px] text-[#A1A1AA]">السعر ($)</label>
                      <input
                        type="number"
                        dir="ltr"
                        step="0.5"
                        min="0"
                        value={pkg.price_usd}
                        onChange={(e) => {
                          const val = Math.max(0, Number(e.target.value) || 0);
                          setPackages((prev) =>
                            prev.map((item, i) =>
                              i === idx ? { ...item, price_usd: val } : item
                            )
                          );
                        }}
                        className="w-full px-2.5 py-1.5 rounded-lg bg-[#141416] border border-[#28282D] font-mono text-xs"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="block text-[10px] text-[#A1A1AA]">الأساسي</label>
                      <input
                        type="number"
                        dir="ltr"
                        min="1"
                        value={pkg.base_credits}
                        onChange={(e) => {
                          const val = Math.max(1, Math.trunc(Number(e.target.value) || 1));
                          setPackages((prev) =>
                            prev.map((item, i) =>
                              i === idx ? { ...item, base_credits: val } : item
                            )
                          );
                        }}
                        className="w-full px-2.5 py-1.5 rounded-lg bg-[#141416] border border-[#28282D] font-mono text-xs"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="block text-[10px] text-[#A1A1AA]">الهدية (+)</label>
                      <input
                        type="number"
                        dir="ltr"
                        min="0"
                        value={pkg.bonus_credits}
                        onChange={(e) => {
                          const val = Math.max(0, Math.trunc(Number(e.target.value) || 0));
                          setPackages((prev) =>
                            prev.map((item, i) =>
                              i === idx ? { ...item, bonus_credits: val } : item
                            )
                          );
                        }}
                        className="w-full px-2.5 py-1.5 rounded-lg bg-[#141416] border border-[#28282D] font-mono text-xs"
                      />
                    </div>
                  </div>

                  {/* Live Profitability Simulation */}
                  <div className="rounded-xl bg-[#141416] border border-[#28282D] p-3 space-y-2 text-[11px]">
                    <div className="flex items-center justify-between">
                      <span className="text-[#A1A1AA]">إجمالي الكريديت:</span>
                      <span className="font-mono font-bold text-[#F97316]" dir="ltr">
                        {totalCredits.toLocaleString()} cr
                      </span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-[#A1A1AA]">
                        الربح في أسوأ سيناريو ($0.01/cr):
                      </span>
                      <span
                        dir="ltr"
                        className={`font-mono font-bold ${
                          worstCaseProfit < 0 ? 'text-red-400' : 'text-amber-300'
                        }`}
                      >
                        ${worstCaseProfit.toFixed(2)} ({worstCaseMargin.toFixed(1)}%)
                      </span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-[#A1A1AA]">
                        الربح المتوقع ($0.008725/cr):
                      </span>
                      <span
                        dir="ltr"
                        className={`font-mono font-bold ${
                          expectedProfit < 0 ? 'text-red-400' : 'text-emerald-400'
                        }`}
                      >
                        ${expectedProfit.toFixed(2)} ({expectedMargin.toFixed(1)}%)
                      </span>
                    </div>
                  </div>

                  <button
                    type="button"
                    disabled={savingKey === `pkg:${pkg.slug}`}
                    onClick={() => void handleSavePackage(pkg)}
                    className="w-full py-2 rounded-xl bg-[#F97316] hover:bg-[#FB923C] text-[#111214] text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-60"
                  >
                    <Save className="w-3.5 h-3.5" />
                    <span>حفظ الباقة</span>
                  </button>
                </div>
              );
            })}
          </section>
        )}
      </main>

      {/* Manual Balance Adjustment Modal */}
      {adjustTarget && (
        <div
          onClick={() => setAdjustTarget(null)}
          className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <form
            dir="rtl"
            onSubmit={handleAdjustSubmit}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-2xl bg-[#1B1B1F] border border-[#28282D] shadow-2xl overflow-hidden"
          >
            <div className="px-5 py-3.5 border-b border-[#28282D] flex items-center justify-between">
              <h3 className="text-sm font-bold">
                تعديل رصيد: {adjustTarget.full_name || adjustTarget.email}
              </h3>
              <button
                type="button"
                onClick={() => setAdjustTarget(null)}
                className="p-1 text-[#A1A1AA] hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 space-y-4">
              <div className="text-xs text-[#A1A1AA]">
                الرصيد الحالي:{' '}
                <strong className="font-mono text-[#F97316]" dir="ltr">
                  {adjustTarget.credits_balance}
                </strong>{' '}
                كريديت
              </div>
              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-[#A1A1AA]">
                  مقدار التعديل (موجب للإضافة أو سالب للخصم)
                </label>
                <input
                  type="number"
                  dir="ltr"
                  required
                  value={adjustDelta}
                  onChange={(e) => setAdjustDelta(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-[#141416] border border-[#28282D] font-mono text-sm"
                />
              </div>
              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-[#A1A1AA]">
                  ملاحظة / سبب التعديل
                </label>
                <input
                  type="text"
                  value={adjustReason}
                  onChange={(e) => setAdjustReason(e.target.value)}
                  placeholder="مثال: تعويض يدوي أو هدية ورشة عمل"
                  className="w-full px-3 py-2 rounded-xl bg-[#141416] border border-[#28282D] text-xs"
                />
              </div>
              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setAdjustTarget(null)}
                  className="px-4 py-2 rounded-xl text-xs text-[#A1A1AA] hover:text-white cursor-pointer"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  disabled={adjustSaving}
                  className="inline-flex items-center gap-1.5 px-5 py-2 rounded-xl bg-[#F97316] hover:bg-[#FB923C] text-[#111214] text-xs font-bold cursor-pointer disabled:opacity-60"
                >
                  {adjustSaving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  <span>تأكيد التعديل</span>
                </button>
              </div>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
