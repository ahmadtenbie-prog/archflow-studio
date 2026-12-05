'use client';

import React, { useEffect, useState } from 'react';
import {
  Activity,
  Check,
  Coins,
  Copy,
  Loader2,
  PauseCircle,
  PlayCircle,
  Plus,
  Share2,
  Ticket,
  Trash2,
  Users,
} from 'lucide-react';
import { useWorkflowStore } from '@/store/workflowStore';

interface AdminCodeRecord {
  id: string;
  code_prefix: string;
  credits: number;
  plan_days: number;
  status: string;
  transfer_ref: string | null;
  created_at: string;
}

export function InstructorPanel({
  onOpenShare,
}: {
  onOpenShare: () => void;
}) {
  const students = useWorkflowStore((s) => s.students);
  const activityLog = useWorkflowStore((s) => s.activityLog);
  const sharedItems = useWorkflowStore((s) => s.sharedItems);
  const grantStudentCredits = useWorkflowStore((s) => s.grantStudentCredits);
  const toggleStudentStatus = useWorkflowStore((s) => s.toggleStudentStatus);
  const removeSharedItem = useWorkflowStore((s) => s.removeSharedItem);

  const [creditsAmount, setCreditsAmount] = useState(50);
  const [planDays, setPlanDays] = useState(30);
  const [transferRef, setTransferRef] = useState('');
  const [generating, setGenerating] = useState(false);
  const [generatedCode, setGeneratedCode] = useState<string | null>(null);
  const [codeError, setCodeError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [recentCodes, setRecentCodes] = useState<AdminCodeRecord[]>([]);

  const fetchCodes = async () => {
    try {
      const res = await fetch('/api/admin/codes', { cache: 'no-store' });
      if (!res.ok) return;
      const json = (await res.json()) as {
        ok?: boolean;
        codes?: AdminCodeRecord[];
      };
      if (json.ok && Array.isArray(json.codes)) {
        setRecentCodes(json.codes);
      }
    } catch {
      // ignore fetch error
    }
  };

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const res = await fetch('/api/admin/codes', { cache: 'no-store' });
        if (!res.ok || !active) return;
        const json = (await res.json()) as {
          ok?: boolean;
          codes?: AdminCodeRecord[];
        };
        if (active && json.ok && Array.isArray(json.codes)) {
          setRecentCodes(json.codes);
        }
      } catch {
        // ignore fetch error
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  const handleGenerateCode = async (e: React.FormEvent) => {
    e.preventDefault();
    setGenerating(true);
    setCodeError(null);
    setGeneratedCode(null);
    setCopied(false);
    try {
      const res = await fetch('/api/admin/codes', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          credits: creditsAmount,
          plan_days: planDays,
          transfer_ref: transferRef.trim() || undefined,
        }),
      });
      const json = (await res.json()) as {
        ok?: boolean;
        code?: string;
        error?: string;
      };
      if (!res.ok || !json.ok || !json.code) {
        setCodeError(json.error || 'تعذر توليد الكود');
        return;
      }
      setGeneratedCode(json.code);
      setTransferRef('');
      await fetchCodes();
    } catch {
      setCodeError('تعذر الاتصال بالخادم');
    } finally {
      setGenerating(false);
    }
  };

  const handleCopyCode = async () => {
    if (!generatedCode) return;
    await navigator.clipboard.writeText(generatedCode);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const totalRuns = students.reduce((sum, s) => sum + s.runsCount, 0);
  const totalCreditsLeft = students.reduce((sum, s) => sum + s.credits, 0);
  const activeCount = students.filter((s) => s.status === 'active').length;

  return (
    <div dir="rtl" className="space-y-6">
      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-2xl bg-[var(--af-surface)] border border-[var(--af-border)] p-4 space-y-1">
          <div className="flex items-center justify-between text-xs text-[var(--af-text-muted)]">
            <span>الطلاب التجريبيون</span>
            <Users className="w-4 h-4 text-[var(--af-accent)]" />
          </div>
          <div className="text-2xl font-bold text-[var(--af-text)] tabular-nums">
            {activeCount} / {students.length}
          </div>
          <div className="text-[11px] text-emerald-500 font-medium">حسابات نشطة</div>
        </div>

        <div className="rounded-2xl bg-[var(--af-surface)] border border-[var(--af-border)] p-4 space-y-1">
          <div className="flex items-center justify-between text-xs text-[var(--af-text-muted)]">
            <span>إجمالي التشغيلات</span>
            <Activity className="w-4 h-4 text-blue-400" />
          </div>
          <div className="text-2xl font-bold text-[var(--af-text)] tabular-nums">
            {totalRuns}
          </div>
          <div className="text-[11px] text-[var(--af-text-muted)]">عملية توليد وتحسين</div>
        </div>

        <div className="rounded-2xl bg-[var(--af-surface)] border border-[var(--af-border)] p-4 space-y-1">
          <div className="flex items-center justify-between text-xs text-[var(--af-text-muted)]">
            <span>مجموع الأرصدة المتاحة</span>
            <Coins className="w-4 h-4 text-amber-400" />
          </div>
          <div className="text-2xl font-bold text-[var(--af-text)] tabular-nums">
            {totalCreditsLeft}
          </div>
          <div className="text-[11px] text-[var(--af-text-muted)]">Credit متبقي للطلاب</div>
        </div>

        <div className="rounded-2xl bg-[var(--af-surface)] border border-[var(--af-border)] p-4 space-y-1">
          <div className="flex items-center justify-between text-xs text-[var(--af-text-muted)]">
            <span>مشاركات اللوحة الرئيسية</span>
            <Share2 className="w-4 h-4 text-emerald-400" />
          </div>
          <div className="text-2xl font-bold text-[var(--af-text)] tabular-nums">
            {sharedItems.length}
          </div>
          <button
            type="button"
            onClick={onOpenShare}
            className="text-[11px] font-semibold text-[var(--af-accent)] hover:underline cursor-pointer"
          >
            + مشاركة مسار أو برومبت جديد
          </button>
        </div>
      </div>

      {/* Admin Redeem Code Generator */}
      <div className="rounded-2xl bg-[var(--af-surface)] border border-[var(--af-border)] p-5 space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Ticket className="w-4 h-4 text-[var(--af-accent)]" />
            <h3 className="text-sm font-bold text-[var(--af-text)]">
              توليد أكواد شحن الرصيد (للأدمن فقط)
            </h3>
          </div>
          <span className="text-[11px] text-[var(--af-text-muted)]">
            يُحفظ الـ Hash فقط في قاعدة البيانات
          </span>
        </div>

        <form
          onSubmit={handleGenerateCode}
          className="grid grid-cols-1 sm:grid-cols-4 gap-3 items-end"
        >
          <div className="space-y-1">
            <label className="block text-[11px] font-semibold text-[var(--af-text-muted)]">
              عدد النقاط (Credits)
            </label>
            <input
              type="number"
              min={1}
              required
              value={creditsAmount}
              onChange={(e) => setCreditsAmount(Number(e.target.value))}
              className="w-full px-3 py-2 rounded-xl bg-[var(--af-surface-2)] border border-[var(--af-border)] text-xs text-[var(--af-text)] focus:outline-none focus:border-[var(--af-accent)]"
            />
          </div>
          <div className="space-y-1">
            <label className="block text-[11px] font-semibold text-[var(--af-text-muted)]">
              مدة الصلاحية (أيام)
            </label>
            <input
              type="number"
              min={1}
              required
              value={planDays}
              onChange={(e) => setPlanDays(Number(e.target.value))}
              className="w-full px-3 py-2 rounded-xl bg-[var(--af-surface-2)] border border-[var(--af-border)] text-xs text-[var(--af-text)] focus:outline-none focus:border-[var(--af-accent)]"
            />
          </div>
          <div className="space-y-1">
            <label className="block text-[11px] font-semibold text-[var(--af-text-muted)]">
              مرجع الحوالة (اختياري)
            </label>
            <input
              type="text"
              dir="ltr"
              value={transferRef}
              onChange={(e) => setTransferRef(e.target.value)}
              placeholder="TRX-2026-001"
              className="w-full px-3 py-2 rounded-xl bg-[var(--af-surface-2)] border border-[var(--af-border)] text-xs text-[var(--af-text)] focus:outline-none focus:border-[var(--af-accent)]"
            />
          </div>
          <button
            type="submit"
            disabled={generating}
            className="flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-[var(--af-accent)] hover:bg-[var(--af-accent-hover)] text-[var(--af-accent-contrast)] text-xs font-bold shadow-lg shadow-orange-500/20 cursor-pointer disabled:opacity-60"
          >
            {generating ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Plus className="w-3.5 h-3.5" />
            )}
            <span>توليد كود</span>
          </button>
        </form>

        {codeError && (
          <div className="px-3 py-2 rounded-xl bg-red-500/10 border border-red-500/30 text-xs text-red-400">
            {codeError}
          </div>
        )}

        {generatedCode && (
          <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 rounded-xl bg-emerald-500/10 border border-emerald-500/40">
            <div className="space-y-0.5">
              <div className="text-[11px] font-semibold text-emerald-400">
                تم توليد الكود (يظهر مرة واحدة فقط — انسخه وأرسله للطالب):
              </div>
              <div
                dir="ltr"
                className="font-mono text-sm font-bold text-[var(--af-text)] tracking-wider"
              >
                {generatedCode}
              </div>
            </div>
            <button
              type="button"
              onClick={handleCopyCode}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-300 text-xs font-bold cursor-pointer"
            >
              {copied ? (
                <>
                  <Check className="w-3.5 h-3.5" />
                  <span>تم النسخ</span>
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5" />
                  <span>نسخ الكود</span>
                </>
              )}
            </button>
          </div>
        )}

        {recentCodes.length > 0 && (
          <div className="overflow-x-auto border-t border-[var(--af-border)] pt-3">
            <table className="w-full text-right text-[11px]">
              <thead className="text-[var(--af-text-subtle)]">
                <tr>
                  <th className="py-1.5 font-semibold">البادئة</th>
                  <th className="py-1.5 font-semibold">النقاط</th>
                  <th className="py-1.5 font-semibold">المدة</th>
                  <th className="py-1.5 font-semibold">الحالة</th>
                  <th className="py-1.5 font-semibold">المرجع</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--af-border)]">
                {recentCodes.slice(0, 8).map((c) => (
                  <tr key={c.id}>
                    <td dir="ltr" className="py-1.5 text-right font-mono text-[var(--af-text)]">
                      {c.code_prefix}...
                    </td>
                    <td className="py-1.5 font-bold text-[var(--af-accent)] tabular-nums">
                      {c.credits}
                    </td>
                    <td className="py-1.5 text-[var(--af-text-muted)]">
                      {c.plan_days} يوم
                    </td>
                    <td className="py-1.5">
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                          c.status === 'active'
                            ? 'bg-emerald-500/15 text-emerald-400'
                            : c.status === 'redeemed'
                            ? 'bg-blue-500/15 text-blue-400'
                            : 'bg-red-500/15 text-red-400'
                        }`}
                      >
                        {c.status === 'active'
                          ? 'نشط'
                          : c.status === 'redeemed'
                          ? 'مستخدم'
                          : 'ملغى'}
                      </span>
                    </td>
                    <td dir="ltr" className="py-1.5 text-right text-[var(--af-text-muted)]">
                      {c.transfer_ref || '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* 5-Student Tracking Table */}
      <div className="rounded-2xl bg-[var(--af-surface)] border border-[var(--af-border)] overflow-hidden">
        <div className="px-5 py-3.5 border-b border-[var(--af-border)] flex items-center justify-between">
          <h3 className="text-sm font-bold text-[var(--af-text)]">
            متابعة الطلاب (5 حسابات تجريبية)
          </h3>
          <span className="text-[11px] text-[var(--af-text-muted)]">
            أكواد الدخول: ARCH-101 إلى ARCH-105
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-right text-xs">
            <thead className="bg-[var(--af-surface-2)] text-[var(--af-text-muted)] border-b border-[var(--af-border)]">
              <tr>
                <th className="px-4 py-3 font-semibold">الطالب</th>
                <th className="px-4 py-3 font-semibold">الإيميل والهاتف</th>
                <th className="px-4 py-3 font-semibold">الكود</th>
                <th className="px-4 py-3 font-semibold">المشروع الحالي</th>
                <th className="px-4 py-3 font-semibold">الرصيد</th>
                <th className="px-4 py-3 font-semibold">التشغيلات</th>
                <th className="px-4 py-3 font-semibold">إجراءات</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--af-border)]">
              {students.map((stu) => (
                <tr key={stu.id} className="hover:bg-[var(--af-surface-2)]/50">
                  <td className="px-4 py-3">
                    <div className="font-bold text-[var(--af-text)]">{stu.name}</div>
                    <div className="text-[10px] text-[var(--af-text-subtle)]">
                      {stu.lastActive}
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    <div dir="ltr" className="text-right text-[11px] text-[var(--af-text)]">
                      {stu.email}
                    </div>
                    <div dir="ltr" className="text-right text-[10px] text-[var(--af-text-muted)]">
                      {stu.phone}
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    <span className="px-2 py-0.5 rounded bg-[var(--af-surface-2)] border border-[var(--af-border)] font-mono text-[11px] font-bold text-[var(--af-accent)]">
                      {stu.accessCode}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-[11px] text-[var(--af-text-muted)] max-w-[180px] truncate">
                    {stu.currentProject}
                  </td>
                  <td className="px-4 py-3 font-bold tabular-nums text-[var(--af-text)]">
                    {stu.credits} / {stu.maxCredits}
                  </td>
                  <td className="px-4 py-3 tabular-nums text-[var(--af-text-muted)]">
                    {stu.runsCount}
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => grantStudentCredits(stu.id, 10)}
                        title="إضافة 10 رصيد"
                        className="flex items-center gap-1 px-2 py-1 rounded-md bg-[var(--af-accent)]/15 border border-[var(--af-accent)]/40 text-[10px] font-bold text-[var(--af-accent)] hover:bg-[var(--af-accent)]/25 cursor-pointer"
                      >
                        <Plus className="w-3 h-3" />
                        <span>10</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => toggleStudentStatus(stu.id)}
                        title={stu.status === 'active' ? 'إيقاف مؤقت' : 'تفعيل'}
                        className={`p-1.5 rounded-md border cursor-pointer ${
                          stu.status === 'active'
                            ? 'border-emerald-500/30 text-emerald-500 hover:bg-emerald-500/10'
                            : 'border-red-500/30 text-red-400 hover:bg-red-500/10'
                        }`}
                      >
                        {stu.status === 'active' ? (
                          <PauseCircle className="w-3.5 h-3.5" />
                        ) : (
                          <PlayCircle className="w-3.5 h-3.5" />
                        )}
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Activity Log & Shared Board Management */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="rounded-2xl bg-[var(--af-surface)] border border-[var(--af-border)] p-4 space-y-3">
          <h3 className="text-xs font-bold text-[var(--af-text)]">
            سجل النشاط المباشر
          </h3>
          <div className="space-y-2 max-h-56 overflow-y-auto arch-scroll">
            {activityLog.map((entry) => (
              <div
                key={entry.id}
                className="flex items-center justify-between px-3 py-2 rounded-xl bg-[var(--af-surface-2)] border border-[var(--af-border)] text-xs"
              >
                <div>
                  <span className="font-bold text-[var(--af-text)]">
                    {entry.studentName}
                  </span>{' '}
                  <span className="text-[var(--af-text-muted)]">
                    — {entry.action}
                  </span>
                </div>
                <span className="text-[10px] font-semibold text-[var(--af-accent)] shrink-0">
                  -{entry.creditsUsed} Cr • {entry.timestamp}
                </span>
              </div>
            ))}
          </div>
        </div>

        <div className="rounded-2xl bg-[var(--af-surface)] border border-[var(--af-border)] p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-bold text-[var(--af-text)]">
              المنشورات على اللوحة الرئيسية ({sharedItems.length})
            </h3>
            <button
              type="button"
              onClick={onOpenShare}
              className="text-[11px] font-semibold text-[var(--af-accent)] hover:underline cursor-pointer"
            >
              + إضافة مشاركة
            </button>
          </div>
          <div className="space-y-2 max-h-56 overflow-y-auto arch-scroll">
            {sharedItems.map((item) => (
              <div
                key={item.id}
                className="flex items-center justify-between px-3 py-2 rounded-xl bg-[var(--af-surface-2)] border border-[var(--af-border)] text-xs"
              >
                <div className="min-w-0">
                  <div className="font-bold text-[var(--af-text)] truncate">
                    {item.title}
                  </div>
                  <div className="text-[10px] text-[var(--af-text-muted)]">
                    {item.kind === 'flow' ? 'مسار عمل' : 'برومبت'} • {item.category}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => removeSharedItem(item.id)}
                  title="إزالة من اللوحة الرئيسية"
                  className="p-1.5 rounded-md text-[var(--af-text-subtle)] hover:text-red-500 cursor-pointer shrink-0"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
