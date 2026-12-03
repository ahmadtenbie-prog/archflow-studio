'use client';

import React, { useState } from 'react';
import { KeyRound, Mail, Phone, User, X } from 'lucide-react';
import { useWorkflowStore } from '@/store/workflowStore';

interface StudentAuthModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export function StudentAuthModal({ isOpen, onClose }: StudentAuthModalProps) {
  const students = useWorkflowStore((s) => s.students);
  const loginStudent = useWorkflowStore((s) => s.loginStudent);

  const [name, setName] = useState(students[0]?.name ?? '');
  const [email, setEmail] = useState(students[0]?.email ?? '');
  const [phone, setPhone] = useState(students[0]?.phone ?? '');
  const [accessCode, setAccessCode] = useState(students[0]?.accessCode ?? 'ARCH-101');
  const [error, setError] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleQuickFill = (stu: (typeof students)[number]) => {
    setName(stu.name);
    setEmail(stu.email);
    setPhone(stu.phone);
    setAccessCode(stu.accessCode);
    setError(null);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const res = loginStudent({ name, email, phone, accessCode });
    if (!res.ok) {
      setError(res.error ?? 'تعذر تسجيل الدخول');
      return;
    }
    setError(null);
    onClose();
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
          <div>
            <h2 className="text-sm font-bold text-[var(--af-text)]">
              تسجيل دخول الطالب (النسخة التجريبية)
            </h2>
            <p className="text-[11px] text-[var(--af-text-muted)]">
              أدخل بياناتك وكود الدخول، أو اختر أحد الحسابات التجريبية الخمسة
            </p>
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
          {/* 5 Demo Students Quick-Fill */}
          <div className="space-y-1.5">
            <span className="block text-[10px] font-bold uppercase tracking-wider text-[var(--af-text-subtle)]">
              تعبئة سريعة (5 طلاب تجريبيين)
            </span>
            <div className="flex flex-wrap gap-1.5">
              {students.map((stu) => {
                const active = accessCode.toUpperCase() === stu.accessCode;
                return (
                  <button
                    key={stu.id}
                    type="button"
                    onClick={() => handleQuickFill(stu)}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border transition-colors cursor-pointer ${
                      active
                        ? 'bg-[var(--af-accent)]/15 border-[var(--af-accent)] text-[var(--af-accent)]'
                        : 'bg-[var(--af-surface-2)] border-[var(--af-border)] text-[var(--af-text-muted)] hover:text-[var(--af-text)]'
                    }`}
                  >
                    {stu.name.split(' ')[0]} • {stu.accessCode}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="space-y-2.5">
            <div className="relative">
              <User className="w-3.5 h-3.5 text-[var(--af-text-subtle)] absolute right-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="اسم الطالب"
                className="w-full rounded-lg bg-[var(--af-surface-2)] border border-[var(--af-border)] pr-9 pl-3 py-2 text-xs text-[var(--af-text)] focus:outline-none focus:border-[var(--af-accent)]"
              />
            </div>

            <div className="relative">
              <Mail className="w-3.5 h-3.5 text-[var(--af-text-subtle)] absolute right-3 top-1/2 -translate-y-1/2" />
              <input
                type="email"
                dir="ltr"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="student@arch.edu"
                className="w-full rounded-lg bg-[var(--af-surface-2)] border border-[var(--af-border)] pr-9 pl-3 py-2 text-xs text-[var(--af-text)] text-left focus:outline-none focus:border-[var(--af-accent)]"
              />
            </div>

            <div className="relative">
              <Phone className="w-3.5 h-3.5 text-[var(--af-text-subtle)] absolute right-3 top-1/2 -translate-y-1/2" />
              <input
                type="tel"
                dir="ltr"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+966 5X XXX XXXX"
                className="w-full rounded-lg bg-[var(--af-surface-2)] border border-[var(--af-border)] pr-9 pl-3 py-2 text-xs text-[var(--af-text)] text-left focus:outline-none focus:border-[var(--af-accent)]"
              />
            </div>

            <div className="relative">
              <KeyRound className="w-3.5 h-3.5 text-[var(--af-accent)] absolute right-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                dir="ltr"
                value={accessCode}
                onChange={(e) => setAccessCode(e.target.value)}
                placeholder="ARCH-101"
                className="w-full rounded-lg bg-[var(--af-surface-2)] border border-[var(--af-border)] pr-9 pl-3 py-2 text-xs font-bold tracking-wider text-[var(--af-text)] text-left uppercase focus:outline-none focus:border-[var(--af-accent)]"
              />
            </div>
          </div>

          {error && (
            <div className="rounded-lg bg-red-500/10 border border-red-500/30 px-3 py-2 text-[11px] text-red-400">
              {error}
            </div>
          )}
        </div>

        <div className="flex items-center justify-end gap-2 px-5 py-3 border-t border-[var(--af-border)] bg-[var(--af-surface-2)]">
          <button
            type="button"
            onClick={onClose}
            className="px-3 py-1.5 rounded-lg text-xs font-semibold text-[var(--af-text-muted)] cursor-pointer"
          >
            إلغاء
          </button>
          <button
            type="submit"
            className="px-4 py-1.5 rounded-lg bg-[var(--af-accent)] hover:bg-[var(--af-accent-hover)] text-[var(--af-accent-contrast)] text-xs font-bold cursor-pointer"
          >
            دخول إلى المساحة
          </button>
        </div>
      </form>
    </div>
  );
}
