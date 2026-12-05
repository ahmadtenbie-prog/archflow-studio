'use client';

import React from 'react';
import { NodeResizer } from '@xyflow/react';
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
  widthClass = 'w-[320px]',
  accentDotColor = '#F97316',
  children,
}: NodeShellProps) {
  const isStructureLocked = useWorkflowStore((s) => s.isStructureLocked);
  const deleteNode = useWorkflowStore((s) => s.deleteNode);

  return (
    <div
      className={`group/node relative h-full ${widthClass} rounded-xl bg-[var(--af-surface)] border transition-all duration-150 shadow-xl flex flex-col ${
        selected
          ? 'border-[var(--af-accent)] ring-2 ring-[var(--af-accent)]/30'
          : 'border-[var(--af-border)] hover:border-[var(--af-border-strong)]'
      }`}
    >
      <NodeResizer
        isVisible={Boolean(selected) && !isStructureLocked}
        minWidth={300}
        minHeight={160}
        lineStyle={{ borderColor: 'var(--af-accent)' }}
        handleStyle={{
          width: 8,
          height: 8,
          borderRadius: 3,
          backgroundColor: 'var(--af-accent)',
          border: '1.5px solid var(--af-surface)',
        }}
      />

      {/* Calm External Header Above Top Edge */}
      <div className="absolute -top-6 left-0 right-0 flex items-center justify-between gap-2 px-0.5 pointer-events-none">
        <div className="flex items-center gap-1.5 min-w-0">
          <span
            className="w-2 h-2 rounded-full shrink-0"
            style={{ backgroundColor: accentDotColor }}
          />
          <span className="text-zinc-400 shrink-0">{icon}</span>
          <span className="text-xs font-medium text-zinc-400 truncate">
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
            title="حذف العقدة"
            className="nodrag pointer-events-auto opacity-0 group-hover/node:opacity-100 focus:opacity-100 p-1 rounded-md text-zinc-400 hover:text-red-500 hover:bg-[var(--af-surface)] transition-all cursor-pointer"
          >
            <Trash2 className="w-3 h-3" />
          </button>
        )}
      </div>

      {/* Body */}
      <div className="p-3.5 space-y-2.5 flex-1 flex flex-col min-h-0 min-w-0">
        {children}
      </div>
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
    <div className="space-y-1.5 pt-1">
      <div className="flex items-center justify-end">
        <button
          type="button"
          disabled={isRunning}
          onClick={(e) => {
            e.stopPropagation();
            onRun();
          }}
          className={`nodrag inline-flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
            isRunning
              ? 'bg-[var(--af-accent)]/15 text-[var(--af-accent)] border border-[var(--af-accent)]/40 cursor-not-allowed'
              : 'bg-[var(--af-accent)] hover:bg-[var(--af-accent-hover)] active:scale-[0.98] text-[var(--af-accent-contrast)] shadow-md shadow-orange-500/15'
          }`}
        >
          {isRunning ? (
            <Loader2 className="w-3.5 h-3.5 animate-spin" />
          ) : (
            <Play className="w-3 h-3 fill-current" />
          )}
          <span>{isRunning ? 'جاري التنفيذ...' : label}</span>
          <span
            className={`px-1.5 py-0.5 rounded text-[10px] font-bold tabular-nums ${
              isRunning
                ? 'bg-[var(--af-accent)]/20 text-[var(--af-accent)]'
                : 'bg-black/15 text-[var(--af-accent-contrast)]'
            }`}
          >
            {creditCost}
          </span>
        </button>
      </div>

      {/* Progress Bar */}
      {(isRunning || (status === 'completed' && progress > 0)) && (
        <div className="w-full h-1 bg-[var(--af-surface-2)] rounded-full overflow-hidden">
          <div
            className={`h-full transition-all duration-75 rounded-full ${
              status === 'completed' ? 'bg-emerald-500' : 'bg-[var(--af-accent)]'
            }`}
            style={{ width: `${progress}%` }}
          />
        </div>
      )}
    </div>
  );
}
