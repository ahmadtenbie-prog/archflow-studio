'use client';

import React from 'react';
import {
  CheckCircle2,
  Coins,
  Layers,
  Loader2,
  Lock,
  Play,
  Plus,
  Unlock,
} from 'lucide-react';
import { useWorkflowStore } from '@/store/workflowStore';

interface TopNavBarProps {
  onOpenSpotlight: () => void;
}

export function TopNavBar({ onOpenSpotlight }: TopNavBarProps) {
  const projectTitle = useWorkflowStore((s) => s.projectTitle);
  const setProjectTitle = useWorkflowStore((s) => s.setProjectTitle);
  const saveStatus = useWorkflowStore((s) => s.saveStatus);
  const credits = useWorkflowStore((s) => s.credits);
  const maxCredits = useWorkflowStore((s) => s.maxCredits);
  const isStructureLocked = useWorkflowStore((s) => s.isStructureLocked);
  const toggleStructureLock = useWorkflowStore((s) => s.toggleStructureLock);
  const runAll = useWorkflowStore((s) => s.runAll);
  const isRunningAll = useWorkflowStore((s) => s.isRunningAll);

  return (
    <header className="h-14 shrink-0 border-b border-zinc-800/90 bg-[#18181B]/95 backdrop-blur-md px-4 flex items-center justify-between gap-4 z-30">
      {/* Left: Brand + Editable Project Title + Auto-Saved */}
      <div className="flex items-center gap-3 min-w-0">
        <div className="flex items-center gap-2 shrink-0">
          <div className="w-8 h-8 rounded-lg bg-[#F97316] text-zinc-950 flex items-center justify-center shadow-lg shadow-orange-500/20">
            <Layers className="w-4 h-4 stroke-[2.5]" />
          </div>
          <span className="hidden sm:inline text-xs font-bold tracking-widest uppercase text-zinc-400">
            ArchFlow
          </span>
        </div>

        <span className="text-zinc-700">/</span>

        <input
          type="text"
          value={projectTitle}
          onChange={(e) => setProjectTitle(e.target.value)}
          aria-label="Project title"
          className="bg-transparent border border-transparent hover:border-zinc-700 focus:border-[#F97316] focus:bg-[#0F0F11] rounded-md px-2 py-1 text-sm font-semibold text-zinc-100 focus:outline-none transition-colors w-48 sm:w-64 truncate"
        />

        <div className="hidden md:flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-zinc-900 border border-zinc-800 text-[11px] font-medium text-zinc-400 shrink-0">
          {saveStatus === 'saving' ? (
            <>
              <Loader2 className="w-3 h-3 text-[#F97316] animate-spin" />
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

      {/* Right: Quick Add, Credits Badge, Lock Structure, Run All */}
      <div className="flex items-center gap-2.5 shrink-0">
        <button
          type="button"
          onClick={onOpenSpotlight}
          title="Quick-Add Node (Space)"
          className="hidden sm:flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-xs font-medium text-zinc-300 transition-colors cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5 text-[#F97316]" />
          <span>Add Node</span>
          <kbd className="ml-1 px-1.5 py-0.5 text-[10px] font-semibold bg-zinc-800 text-zinc-400 rounded">
            Space
          </kbd>
        </button>

        {/* Student Credits Badge */}
        <div
          title="Student Mock Credits"
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-zinc-900 border border-zinc-800 text-xs font-semibold text-zinc-200 tabular-nums"
        >
          <Coins className="w-3.5 h-3.5 text-[#F97316]" />
          <span>
            {credits} / {maxCredits} Credits
          </span>
        </div>

        {/* Lock Structure Toggle */}
        <button
          type="button"
          onClick={toggleStructureLock}
          aria-pressed={isStructureLocked}
          title="Lock Structure (prevents deleting nodes or wires while allowing edits)"
          className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border transition-all cursor-pointer ${
            isStructureLocked
              ? 'bg-[#F97316]/15 border-[#F97316] text-[#F97316]'
              : 'bg-zinc-900 hover:bg-zinc-800 border-zinc-800 text-zinc-300'
          }`}
        >
          {isStructureLocked ? (
            <Lock className="w-3.5 h-3.5" />
          ) : (
            <Unlock className="w-3.5 h-3.5" />
          )}
          <span className="hidden lg:inline">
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
              ? 'bg-[#F97316]/30 text-[#F97316] cursor-not-allowed'
              : 'bg-[#F97316] hover:bg-orange-500 text-zinc-950 shadow-lg shadow-orange-500/20'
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
