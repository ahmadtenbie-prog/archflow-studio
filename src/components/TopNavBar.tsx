'use client';

import React, { useEffect, useRef, useState } from 'react';
import {
  CopyPlus,
  FolderPlus,
  Home,
  Layers,
  LayoutGrid,
  LayoutTemplate,
  Loader2,
  Lock,
  Moon,
  MoreHorizontal,
  Play,
  Plug,
  Share2,
  Sun,
  Unlock,
} from 'lucide-react';
import { useWorkflowStore } from '@/store/workflowStore';
import { useAuthStore } from '@/store/authStore';
import { CreditBalancePopover } from './CreditBalancePopover';

interface TopNavBarProps {
  onOpenGroupModal: () => void;
  onOpenTemplates: () => void;
  onOpenShare: () => void;
  onOpenApiSettings: () => void;
  onOpenRedeem: () => void;
  onAutoLayout: () => void;
}

export function TopNavBar({
  onOpenGroupModal,
  onOpenTemplates,
  onOpenShare,
  onOpenApiSettings,
  onOpenRedeem,
  onAutoLayout,
}: TopNavBarProps) {
  const setView = useWorkflowStore((s) => s.setView);
  const projectTitle = useWorkflowStore((s) => s.projectTitle);
  const setProjectTitle = useWorkflowStore((s) => s.setProjectTitle);
  const saveStatus = useWorkflowStore((s) => s.saveStatus);
  const theme = useWorkflowStore((s) => s.theme);
  const toggleTheme = useWorkflowStore((s) => s.toggleTheme);
  const credits = useWorkflowStore((s) => s.credits);
  const isStructureLocked = useWorkflowStore((s) => s.isStructureLocked);
  const toggleStructureLock = useWorkflowStore((s) => s.toggleStructureLock);
  const runAll = useWorkflowStore((s) => s.runAll);
  const isRunningAll = useWorkflowStore((s) => s.isRunningAll);
  const nodes = useWorkflowStore((s) => s.nodes);
  const duplicateBranch = useWorkflowStore((s) => s.duplicateBranch);

  const authUser = useAuthStore((s) => s.user);
  const availableCredits = useAuthStore((s) => s.availableCredits);
  const isAdmin = useAuthStore((s) => s.isAdmin);

  const [moreOpen, setMoreOpen] = useState(false);
  const moreRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!moreOpen) return;
    const onPointerDown = (e: PointerEvent) => {
      if (!moreRef.current?.contains(e.target as Node)) {
        setMoreOpen(false);
      }
    };
    window.addEventListener('pointerdown', onPointerDown);
    return () => window.removeEventListener('pointerdown', onPointerDown);
  }, [moreOpen]);

  const selectedNodeIds = nodes
    .filter((n) => n.selected && n.type !== 'groupNode')
    .map((n) => n.id);

  const displayCredits = authUser ? availableCredits : credits;

  return (
    <header
      dir="rtl"
      className="h-13 shrink-0 border-b border-[var(--af-border)] bg-[var(--af-surface-header)] backdrop-blur-md px-4 flex items-center justify-between gap-3 z-30 transition-colors font-sans"
    >
      {/* Right (RTL Start): Home + ArchFlow Logo + Project Title + Small Saved Dot */}
      <div className="flex items-center gap-2.5 min-w-0">
        <button
          type="button"
          onClick={() => setView('home')}
          title="العودة للرئيسية"
          aria-label="العودة للرئيسية"
          className="p-1.5 rounded-lg bg-[var(--af-surface-2)] hover:bg-[var(--af-surface)] border border-[var(--af-border)] text-[var(--af-text-muted)] hover:text-[var(--af-accent)] transition-colors cursor-pointer shrink-0"
        >
          <Home className="w-4 h-4" />
        </button>

        <div className="hidden sm:flex items-center gap-2 shrink-0">
          <div className="w-7 h-7 rounded-lg bg-[#F97316] text-[#111214] flex items-center justify-center">
            <Layers className="w-3.5 h-3.5 stroke-[2.5]" />
          </div>
          <span className="text-xs font-bold tracking-tight text-[var(--af-text)]">
            ArchFlow
          </span>
        </div>

        <span className="hidden sm:block w-px h-4 bg-[var(--af-border)] shrink-0" />

        <div className="flex items-center gap-2 min-w-0">
          <input
            type="text"
            dir="auto"
            value={projectTitle}
            onChange={(e) => setProjectTitle(e.target.value)}
            aria-label="اسم المشروع"
            className="w-36 sm:w-52 bg-transparent text-xs font-semibold text-[var(--af-text)] font-sans focus:outline-none focus:bg-[var(--af-surface-2)] px-2 py-1 rounded-md truncate"
          />
          <span
            title={saveStatus === 'saving' ? 'جاري الحفظ...' : 'تم الحفظ'}
            className={`w-2 h-2 rounded-full shrink-0 transition-colors ${
              saveStatus === 'saving'
                ? 'bg-amber-400 animate-pulse'
                : 'bg-emerald-500'
            }`}
          />
        </div>
      </div>

      {/* Center: Templates + Auto Layout + More (•••) */}
      <div className="flex items-center gap-1.5">
        <button
          type="button"
          onClick={onOpenTemplates}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[var(--af-surface-2)] hover:bg-[var(--af-surface)] border border-[var(--af-border)] text-xs font-medium text-[var(--af-text)] transition-colors cursor-pointer"
        >
          <LayoutTemplate className="w-3.5 h-3.5 text-[var(--af-accent)]" />
          <span>القوالب</span>
        </button>

        <button
          type="button"
          onClick={onAutoLayout}
          title="ترتيب العُقد تلقائياً"
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[var(--af-surface-2)] hover:bg-[var(--af-surface)] border border-[var(--af-border)] text-xs font-medium text-[var(--af-text)] transition-colors cursor-pointer"
        >
          <LayoutGrid className="w-3.5 h-3.5 text-[var(--af-text-muted)]" />
          <span className="hidden md:inline">ترتيب تلقائي</span>
        </button>

        <div ref={moreRef} className="relative">
          <button
            type="button"
            onClick={() => setMoreOpen((v) => !v)}
            title="خيارات إضافية"
            aria-label="خيارات إضافية"
            className="p-1.5 rounded-lg bg-[var(--af-surface-2)] hover:bg-[var(--af-surface)] border border-[var(--af-border)] text-[var(--af-text-muted)] hover:text-[var(--af-text)] transition-colors cursor-pointer"
          >
            <MoreHorizontal className="w-4 h-4" />
          </button>

          {moreOpen && (
            <div className="absolute left-0 top-full mt-2 w-52 rounded-xl bg-[var(--af-surface)] border border-[var(--af-border-strong)] shadow-2xl p-1.5 z-50 space-y-0.5">
              <button
                type="button"
                onClick={() => {
                  setMoreOpen(false);
                  onOpenShare();
                }}
                className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-xs text-[var(--af-text)] hover:bg-[var(--af-surface-2)] cursor-pointer"
              >
                <Share2 className="w-3.5 h-3.5 text-[var(--af-accent)]" />
                <span>مشاركة على اللوحة</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setMoreOpen(false);
                  onOpenGroupModal();
                }}
                className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-xs text-[var(--af-text)] hover:bg-[var(--af-surface-2)] cursor-pointer"
              >
                <FolderPlus className="w-3.5 h-3.5 text-[var(--af-text-muted)]" />
                <span>تجميع العقد المحددة</span>
              </button>

              {selectedNodeIds.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    setMoreOpen(false);
                    duplicateBranch(selectedNodeIds);
                  }}
                  className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-xs text-[var(--af-text)] hover:bg-[var(--af-surface-2)] cursor-pointer"
                >
                  <CopyPlus className="w-3.5 h-3.5 text-[var(--af-text-muted)]" />
                  <span>تكرار الفرع ({selectedNodeIds.length})</span>
                </button>
              )}

              <button
                type="button"
                onClick={() => {
                  toggleStructureLock();
                  setMoreOpen(false);
                }}
                className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-xs text-[var(--af-text)] hover:bg-[var(--af-surface-2)] cursor-pointer"
              >
                {isStructureLocked ? (
                  <Lock className="w-3.5 h-3.5 text-[var(--af-accent)]" />
                ) : (
                  <Unlock className="w-3.5 h-3.5 text-[var(--af-text-muted)]" />
                )}
                <span>
                  {isStructureLocked ? 'إلغاء قفل البنية' : 'قفل البنية'}
                </span>
              </button>

              {isAdmin && (
                <>
                  <a
                    href="/admin"
                    className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-xs text-[var(--af-text)] hover:bg-[var(--af-surface-2)] cursor-pointer"
                  >
                    <Layers className="w-3.5 h-3.5 text-[#F97316]" />
                    <span>لوحة الإدارة (/admin)</span>
                  </a>
                  <button
                    type="button"
                    onClick={() => {
                      setMoreOpen(false);
                      onOpenApiSettings();
                    }}
                    className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-xs text-[var(--af-text)] hover:bg-[var(--af-surface-2)] cursor-pointer"
                  >
                    <Plug className="w-3.5 h-3.5 text-emerald-400" />
                    <span>إعدادات API</span>
                  </button>
                </>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Left (RTL End): Interactive Credit Balance Popover + Theme Toggle + Run All */}
      <div className="flex items-center gap-2">
        <CreditBalancePopover
          onOpenTopUp={onOpenRedeem}
          fallbackCredits={displayCredits}
        />

        <button
          type="button"
          onClick={toggleTheme}
          aria-label="تبديل الوضع الليلي والنهاري"
          className="p-1.5 rounded-lg bg-[var(--af-surface-2)] hover:bg-[var(--af-surface)] border border-[var(--af-border)] text-[var(--af-text-muted)] hover:text-[var(--af-accent)] transition-colors cursor-pointer"
        >
          {theme === 'dark' ? (
            <Sun className="w-4 h-4" />
          ) : (
            <Moon className="w-4 h-4" />
          )}
        </button>

        <button
          type="button"
          disabled={isRunningAll}
          onClick={runAll}
          className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
            isRunningAll
              ? 'bg-[#F97316]/30 text-[#F97316] cursor-not-allowed'
              : 'bg-[#F97316] hover:bg-[#FB923C] text-[#111214] shadow-md shadow-orange-500/20'
          }`}
        >
          {isRunningAll ? (
            <Loader2 className="w-3.5 h-3.5 animate-spin" />
          ) : (
            <Play className="w-3.5 h-3.5 fill-current" />
          )}
          <span>{isRunningAll ? 'جاري التشغيل...' : 'تشغيل الكل'}</span>
        </button>
      </div>
    </header>
  );
}
