'use client';

import React from 'react';
import { Loader2, Play, Trash2 } from 'lucide-react';
import { useWorkflowStore } from '@/store/workflowStore';
import type { NodeStatus } from '@/types/workflow';

interface NodeShellProps {
  id: string;
  title: string;
  icon: React.ReactNode;
  selected?: boolean;
  widthClass?: string;
  accentDotColor?: string;
  children: React.ReactNode;
}

export function NodeShell({
  id,
  title,
  icon,
  selected,
  widthClass = 'w-[310px]',
  accentDotColor = '#F97316',
  children,
}: NodeShellProps) {
  const isStructureLocked = useWorkflowStore((s) => s.isStructureLocked);
  const deleteNode = useWorkflowStore((s) => s.deleteNode);

  return (
    <div
      className={`relative ${widthClass} rounded-xl bg-[#18181B] border transition-all duration-150 shadow-2xl ${
        selected
          ? 'border-[#F97316] ring-2 ring-[#F97316]/30'
          : 'border-zinc-800 hover:border-zinc-700'
      }`}
    >
      {/* Header */}
      <div className="flex items-center justify-between px-3.5 py-2.5 border-b border-zinc-800/90 bg-zinc-900/60 rounded-t-xl">
        <div className="flex items-center gap-2 min-w-0">
          <span
            className="w-2 h-2 rounded-full shrink-0"
            style={{ backgroundColor: accentDotColor }}
          />
          <span className="text-zinc-400 shrink-0">{icon}</span>
          <span className="text-xs font-semibold tracking-wide text-zinc-100 truncate">
            {title}
          </span>
        </div>

        {!isStructureLocked && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              deleteNode(id);
            }}
            title="Delete node"
            className="nodrag p-1 rounded-md text-zinc-500 hover:text-red-400 hover:bg-zinc-800 transition-colors cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        )}
      </div>

      {/* Body */}
      <div className="p-3.5 space-y-3">{children}</div>
    </div>
  );
}

interface NodeRunButtonProps {
  status: NodeStatus;
  progress: number;
  creditCost: number;
  onRun: () => void;
  label?: string;
}

export function NodeRunButton({
  status,
  progress,
  creditCost,
  onRun,
  label = 'Run',
}: NodeRunButtonProps) {
  const isRunning = status === 'running';

  return (
    <div className="space-y-1.5">
      <button
        type="button"
        disabled={isRunning}
        onClick={(e) => {
          e.stopPropagation();
          onRun();
        }}
        className={`nodrag w-full flex items-center justify-between px-3 py-2 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
          isRunning
            ? 'bg-[#F97316]/20 text-[#F97316] border border-[#F97316]/40 cursor-not-allowed'
            : 'bg-[#F97316] hover:bg-orange-500 active:scale-[0.99] text-zinc-950 shadow-lg shadow-orange-500/15'
        }`}
      >
        <span className="flex items-center gap-1.5">
          {isRunning ? (
            <Loader2 className="w-3.5 h-3.5 animate-spin" />
          ) : (
            <Play className="w-3.5 h-3.5 fill-current" />
          )}
          <span>{isRunning ? 'Executing...' : label}</span>
        </span>
        <span
          className={`px-2 py-0.5 rounded-md text-[10px] font-bold ${
            isRunning
              ? 'bg-[#F97316]/20 text-[#F97316]'
              : 'bg-zinc-950/20 text-zinc-950'
          }`}
        >
          {creditCost} {creditCost === 1 ? 'Credit' : 'Credits'}
        </span>
      </button>

      {/* Progress Bar */}
      {(isRunning || (status === 'completed' && progress > 0)) && (
        <div className="w-full h-1.5 bg-zinc-800 rounded-full overflow-hidden">
          <div
            className={`h-full transition-all duration-75 rounded-full ${
              status === 'completed' ? 'bg-emerald-500' : 'bg-[#F97316]'
            }`}
            style={{ width: `${progress}%` }}
          />
        </div>
      )}
    </div>
  );
}
