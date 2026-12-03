'use client';

import React from 'react';
import {
  Activity,
  Coins,
  PauseCircle,
  PlayCircle,
  Plus,
  Share2,
  Trash2,
  Users,
} from 'lucide-react';
import { useWorkflowStore } from '@/store/workflowStore';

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
