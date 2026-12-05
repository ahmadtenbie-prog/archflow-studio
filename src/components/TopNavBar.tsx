'use client';

import React, { useEffect, useRef, useState } from 'react';
import {
  CheckCircle2,
  ChevronDown,
  Coins,
  CopyPlus,
  FolderPlus,
  Home,
  Layers,
  LayoutTemplate,
  Loader2,
  Lock,
  Moon,
  Play,
  Plug,
  Plus,
  Redo2,
  Share2,
  Sun,
  Ticket,
  Undo2,
  Unlock,
} from 'lucide-react';
import { useWorkflowStore } from '@/store/workflowStore';
import { useAuthStore } from '@/store/authStore';

interface TopNavBarProps {
  onOpenSpotlight: () => void;
  onOpenGroupModal: () => void;
  onOpenTemplates: () => void;
  onOpenShare: () => void;
  onOpenApiSettings: () => void;
  onOpenRedeem: () => void;
}

export function TopNavBar({
  onOpenSpotlight,
  onOpenGroupModal,
  onOpenTemplates,
  onOpenShare,
  onOpenApiSettings,
  onOpenRedeem,
}: TopNavBarProps) {
  const setView = useWorkflowStore((s) => s.setView);
  const projectTitle = useWorkflowStore((s) => s.projectTitle);
  const setProjectTitle = useWorkflowStore((s) => s.setProjectTitle);
  const saveStatus = useWorkflowStore((s) => s.saveStatus);
  const theme = useWorkflowStore((s) => s.theme);
  const toggleTheme = useWorkflowStore((s) => s.toggleTheme);
  const credits = useWorkflowStore((s) => s.credits);
  const maxCredits = useWorkflowStore((s) => s.maxCredits);
  const isStructureLocked = useWorkflowStore((s) => s.isStructureLocked);
  const toggleStructureLock = useWorkflowStore((s) => s.toggleStructureLock);
  const runAll = useWorkflowStore((s) => s.runAll);
  const isRunningAll = useWorkflowStore((s) => s.isRunningAll);
  const pastCount = useWorkflowStore((s) => s.past.length);
  const futureCount = useWorkflowStore((s) => s.future.length);
  const undo = useWorkflowStore((s) => s.undo);
  const redo = useWorkflowStore((s) => s.redo);
  const nodes = useWorkflowStore((s) => s.nodes);
  const duplicateBranch = useWorkflowStore((s) => s.duplicateBranch);
  const spaces = useWorkflowStore((s) => s.spaces);
  const activeSpaceId = useWorkflowStore((s) => s.activeSpaceId);
  const createNewSpace = useWorkflowStore((s) => s.createNewSpace);
  const switchSpace = useWorkflowStore((s) => s.switchSpace);
  const apiSettings = useWorkflowStore((s) => s.apiSettings);
  const configuredProviders = useWorkflowStore((s) => s.configuredProviders);
  const authUser = useAuthStore((s) => s.user);
  const availableCredits = useAuthStore((s) => s.availableCredits);
  const isAdmin = useAuthStore((s) => s.isAdmin);

  const isApiLive =
    Boolean(apiSettings.runninghubKey.trim()) ||
    Boolean(apiSettings.falKey.trim()) ||
    Boolean(apiSettings.openrouterKey.trim()) ||
    configuredProviders.runninghub ||
    configuredProviders.fal ||
    configuredProviders.openrouter;

  const [spacesOpen, setSpacesOpen] = useState(false);
  const spacesRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!spacesOpen) return;
    const onPointerDown = (e: PointerEvent) => {
      if (!spacesRef.current?.contains(e.target as Node)) {
        setSpacesOpen(false);
      }
    };
    window.addEventListener('pointerdown', onPointerDown);
    return () => window.removeEventListener('pointerdown', onPointerDown);
  }, [spacesOpen]);

  const selectedNodeIds = nodes
    .filter((n) => n.selected && n.type !== 'groupNode')
    .map((n) => n.id);

  return (
    <header className="h-14 shrink-0 border-b border-[var(--af-border)] bg-[var(--af-surface-header)] backdrop-blur-md px-4 flex items-center justify-between gap-3 z-30 transition-colors">
      {/* Left: Home + Brand + Spaces Switcher + Editable Project Title + Auto-Saved */}
      <div className="flex items-center gap-2 min-w-0">
        <button
          type="button"
          onClick={() => setView('home')}
          title="Back to Home Dashboard"
          aria-label="Back to Home Dashboard"
          className="p-2 rounded-lg bg-[var(--af-surface-2)] hover:bg-[var(--af-surface)] border border-[var(--af-border)] text-[var(--af-text-muted)] hover:text-[var(--af-accent)] transition-colors cursor-pointer shrink-0"
        >
          <Home className="w-4 h-4" />
        </button>
        <div ref={spacesRef} className="relative shrink-0">
          <button
            type="button"
            onClick={() => setSpacesOpen((v) => !v)}
            title="Switch or create Space"
            className="flex items-center gap-2 rounded-lg pr-2 py-1 hover:bg-[var(--af-surface-2)] transition-colors cursor-pointer"
          >
            <div className="w-8 h-8 rounded-lg bg-[var(--af-accent)] text-[var(--af-accent-contrast)] flex items-center justify-center shadow-lg shadow-orange-500/20">
              <Layers className="w-4 h-4 stroke-[2.5]" />
            </div>
            <span className="hidden sm:inline text-xs font-bold tracking-widest uppercase text-[var(--af-text-muted)]">
              Spaces
            </span>
            <ChevronDown className="w-3.5 h-3.5 text-[var(--af-text-subtle)]" />
          </button>

          {spacesOpen && (
            <div className="absolute left-0 top-full mt-2 w-64 rounded-xl bg-[var(--af-surface)] border border-[var(--af-border-strong)] shadow-2xl p-1.5 z-50">
              <div className="px-2.5 py-1.5 text-[10px] font-bold uppercase tracking-wider text-[var(--af-text-subtle)]">
                My Spaces ({spaces.length})
              </div>
              <div className="max-h-48 overflow-y-auto arch-scroll space-y-0.5">
                {spaces.map((sp) => {
                  const isActive = sp.id === activeSpaceId;
                  return (
                    <button
                      key={sp.id}
                      type="button"
                      onClick={() => {
                        switchSpace(sp.id);
                        setSpacesOpen(false);
                      }}
                      className={`w-full flex items-center justify-between px-2.5 py-2 rounded-lg text-xs text-left transition-colors cursor-pointer ${
                        isActive
                          ? 'bg-[var(--af-accent)]/15 text-[var(--af-accent)] font-semibold'
                          : 'text-[var(--af-text)] hover:bg-[var(--af-surface-2)]'
                      }`}
                    >
                      <span className="truncate">
                        {isActive ? projectTitle : sp.title}
                      </span>
                      {isActive && (
                        <span className="w-1.5 h-1.5 rounded-full bg-[var(--af-accent)] shrink-0" />
                      )}
                    </button>
                  );
                })}
              </div>
              <div className="my-1 border-t border-[var(--af-border)]" />
              <button
                type="button"
                onClick={() => {
                  createNewSpace();
                  setSpacesOpen(false);
                }}
                className="w-full flex items-center gap-2 px-2.5 py-2 rounded-lg text-xs font-semibold text-[var(--af-accent)] hover:bg-[var(--af-accent)]/10 transition-colors cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>New Space</span>
              </button>
            </div>
          )}
        </div>

        <span className="text-[var(--af-border-strong)]">/</span>

        <input
          type="text"
          value={projectTitle}
          onChange={(e) => setProjectTitle(e.target.value)}
          aria-label="Project title"
          className="bg-transparent border border-transparent hover:border-[var(--af-border-strong)] focus:border-[var(--af-accent)] focus:bg-[var(--af-surface-2)] rounded-md px-2 py-1 text-sm font-semibold text-[var(--af-text)] focus:outline-none transition-colors w-40 sm:w-52 truncate"
        />

        <div className="hidden xl:flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[var(--af-surface-2)] border border-[var(--af-border)] text-[11px] font-medium text-[var(--af-text-muted)] shrink-0">
          {saveStatus === 'saving' ? (
            <>
              <Loader2 className="w-3 h-3 text-[var(--af-accent)] animate-spin" />
              <span>Saving...</span>
            </>
          ) : (
            <>
              <CheckCircle2 className="w-3 h-3 text-emerald-500" />
              <span>Auto-Saved</span>
            </>
          )}
        </div>
      </div>

      {/* Right: Templates, Group, Duplicate, Undo/Redo, Theme, Quick Add, Credits, Lock, Run All */}
      <div className="flex items-center gap-2 shrink-0">
        <button
          type="button"
          onClick={onOpenTemplates}
          title="Spaces Templates & Quick Guide"
          className="hidden sm:flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[var(--af-surface-2)] hover:bg-[var(--af-surface)] border border-[var(--af-border)] text-xs font-medium text-[var(--af-text)] transition-colors cursor-pointer"
        >
          <LayoutTemplate className="w-3.5 h-3.5 text-[var(--af-accent)]" />
          <span className="hidden lg:inline">Templates</span>
        </button>

        <button
          type="button"
          onClick={onOpenShare}
          title="Share Flow or Prompt to Home Board for Students"
          className="hidden sm:flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[var(--af-surface-2)] hover:border-[var(--af-accent)] border border-[var(--af-border)] text-xs font-medium text-[var(--af-text)] transition-colors cursor-pointer"
        >
          <Share2 className="w-3.5 h-3.5 text-[var(--af-accent)]" />
          <span className="hidden xl:inline">Share to Board</span>
        </button>

        {!isStructureLocked && (
          <button
            type="button"
            onClick={onOpenGroupModal}
            title="Select & Group nodes"
            className="hidden sm:flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[var(--af-surface-2)] hover:bg-[var(--af-surface)] border border-[var(--af-border)] text-xs font-medium text-[var(--af-text)] transition-colors cursor-pointer"
          >
            <FolderPlus className="w-3.5 h-3.5 text-[var(--af-accent)]" />
            <span>
              {selectedNodeIds.length > 0
                ? `Group (${selectedNodeIds.length})`
                : 'Group'}
            </span>
          </button>
        )}

        {selectedNodeIds.length > 0 && !isStructureLocked && (
          <button
            type="button"
            onClick={() => duplicateBranch(selectedNodeIds)}
            title="Duplicate selected branch (Ctrl+D)"
            className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[var(--af-accent)]/15 border border-[var(--af-accent)]/50 text-xs font-semibold text-[var(--af-accent)] hover:bg-[var(--af-accent)]/25 transition-colors cursor-pointer"
          >
            <CopyPlus className="w-3.5 h-3.5" />
            <span className="hidden md:inline">Duplicate Branch</span>
          </button>
        )}

        <div className="hidden sm:flex items-center rounded-lg bg-[var(--af-surface-2)] border border-[var(--af-border)] overflow-hidden">
          <button
            type="button"
            disabled={pastCount === 0}
            onClick={undo}
            title="Undo (Ctrl+Z)"
            className={`p-1.5 transition-colors ${
              pastCount === 0
                ? 'text-[var(--af-border-strong)] cursor-not-allowed'
                : 'text-[var(--af-text-muted)] hover:text-[var(--af-text)] hover:bg-[var(--af-surface)] cursor-pointer'
            }`}
          >
            <Undo2 className="w-3.5 h-3.5" />
          </button>
          <span className="w-px h-4 bg-[var(--af-border)]" />
          <button
            type="button"
            disabled={futureCount === 0}
            onClick={redo}
            title="Redo (Ctrl+Y)"
            className={`p-1.5 transition-colors ${
              futureCount === 0
                ? 'text-[var(--af-border-strong)] cursor-not-allowed'
                : 'text-[var(--af-text-muted)] hover:text-[var(--af-text)] hover:bg-[var(--af-surface)] cursor-pointer'
            }`}
          >
            <Redo2 className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Theme Toggle */}
        <button
          type="button"
          onClick={toggleTheme}
          aria-label="Toggle Light or Dark theme"
          title={`Switch to ${theme === 'dark' ? 'Light' : 'Dark'} Mode (Ctrl+Shift+L)`}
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
          onClick={onOpenSpotlight}
          title="Quick-Add Node (Space)"
          className="hidden sm:flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[var(--af-surface-2)] hover:bg-[var(--af-surface)] border border-[var(--af-border)] text-xs font-medium text-[var(--af-text)] transition-colors cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5 text-[var(--af-accent)]" />
          <span>Add Node</span>
          <kbd className="ml-1 px-1.5 py-0.5 text-[10px] font-semibold bg-[var(--af-surface)] border border-[var(--af-border)] text-[var(--af-text-muted)] rounded">
            Space
          </kbd>
        </button>

        {/* API Settings Button (Admin Only) */}
        {isAdmin && (
          <button
            type="button"
            onClick={onOpenApiSettings}
            title="ربط الـ API (RunningHub / Fal / OpenRouter)"
            className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-xs font-semibold transition-colors cursor-pointer ${
              isApiLive
                ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-400 hover:bg-emerald-500/25'
                : 'bg-[var(--af-surface-2)] hover:bg-[var(--af-surface)] border-[var(--af-border)] text-[var(--af-text-muted)] hover:text-[var(--af-text)]'
            }`}
          >
            <Plug className="w-3.5 h-3.5" />
            <span className="hidden md:inline">
              {isApiLive ? 'API: Live' : 'API: Mock'}
            </span>
          </button>
        )}

        {/* Credits Badge */}
        <div
          title={authUser ? 'رصيد محفظتك' : 'الرصيد التجريبي'}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[var(--af-surface-2)] border border-[var(--af-border)] text-xs font-semibold text-[var(--af-text)] tabular-nums"
        >
          <Coins className="w-3.5 h-3.5 text-[var(--af-accent)]" />
          <span>
            {authUser ? `${availableCredits} Credits` : `${credits} / ${maxCredits} Credits`}
          </span>
        </div>

        {/* Redeem Code Button */}
        <button
          type="button"
          onClick={onOpenRedeem}
          title="شحن رصيد بكود"
          className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[var(--af-accent)]/15 hover:bg-[var(--af-accent)]/25 border border-[var(--af-accent)]/40 text-xs font-bold text-[var(--af-accent)] transition-colors cursor-pointer"
        >
          <Ticket className="w-3.5 h-3.5" />
          <span className="hidden xl:inline">شحن رصيد بكود</span>
        </button>

        {/* Lock Structure Toggle */}
        <button
          type="button"
          onClick={toggleStructureLock}
          aria-pressed={isStructureLocked}
          title="Lock Structure (prevents deleting nodes or wires while allowing edits)"
          className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border transition-all cursor-pointer ${
            isStructureLocked
              ? 'bg-[var(--af-accent)]/15 border-[var(--af-accent)] text-[var(--af-accent)]'
              : 'bg-[var(--af-surface-2)] hover:bg-[var(--af-surface)] border-[var(--af-border)] text-[var(--af-text)]'
          }`}
        >
          {isStructureLocked ? (
            <Lock className="w-3.5 h-3.5" />
          ) : (
            <Unlock className="w-3.5 h-3.5" />
          )}
          <span className="hidden xl:inline">
            {isStructureLocked ? 'Structure Locked' : 'Lock Structure'}
          </span>
        </button>

        {/* Run All */}
        <button
          type="button"
          disabled={isRunningAll}
          onClick={runAll}
          className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
            isRunningAll
              ? 'bg-[var(--af-accent)]/30 text-[var(--af-accent)] cursor-not-allowed'
              : 'bg-[var(--af-accent)] hover:bg-[var(--af-accent-hover)] text-[var(--af-accent-contrast)] shadow-lg shadow-orange-500/20'
          }`}
        >
          {isRunningAll ? (
            <Loader2 className="w-3.5 h-3.5 animate-spin" />
          ) : (
            <Play className="w-3.5 h-3.5 fill-current" />
          )}
          <span>{isRunningAll ? 'Running...' : 'Run All'}</span>
        </button>
      </div>
    </header>
  );
}
