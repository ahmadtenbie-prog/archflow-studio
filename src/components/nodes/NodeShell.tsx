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
  widthClass = 'min-w-[300px]',
  accentDotColor = '#F97316',
  children,
}: NodeShellProps) {
  const isStructureLocked = useWorkflowStore((s) => s.isStructureLocked);
  const deleteNode = useWorkflowStore((s) => s.deleteNode);

  return (
    <div
      className={`relative w-full h-full ${widthClass} rounded-xl bg-[var(--af-surface)] border transition-all duration-150 shadow-xl flex flex-col ${
        selected
          ? 'border-[var(--af-accent)] ring-2 ring-[var(--af-accent)]/30'
          : 'border-[var(--af-border)] hover:border-[var(--af-border-strong)]'
      }`}
    >
      <NodeResizer
        isVisible={Boolean(selected) && !isStructureLocked}
        minWidth={260}
        minHeight={160}
        lineStyle={{ borderColor: 'var(--af-accent)' }}
        handleStyle={{
          width: 9,
          height: 9,
          borderRadius: 3,
          backgroundColor: 'var(--af-accent)',
          border: '1.5px solid var(--af-surface)',
        }}
      />
      {/* Header */}
      <div className="flex items-center justify-between px-3.5 py-2.5 border-b border-[var(--af-border)] bg-[var(--af-surface-header)] rounded-t-xl">
        <div className="flex items-center gap-2 min-w-0">
          <span
            className="w-2 h-2 rounded-full shrink-0"
            style={{ backgroundColor: accentDotColor }}
          />
          <span className="text-[var(--af-text-muted)] shrink-0">{icon}</span>
          <span className="text-xs font-semibold tracking-wide text-[var(--af-text)] truncate">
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
            className="nodrag p-1 rounded-md text-[var(--af-text-subtle)] hover:text-red-500 hover:bg-[var(--af-surface-2)] transition-colors cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        )}
      </div>

      {/* Body */}
      <div className="p-3.5 space-y-3 flex-1 flex flex-col min-h-0">{children}</div>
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
            ? 'bg-[var(--af-accent)]/15 text-[var(--af-accent)] border border-[var(--af-accent)]/40 cursor-not-allowed'
            : 'bg-[var(--af-accent)] hover:bg-[var(--af-accent-hover)] active:scale-[0.99] text-[var(--af-accent-contrast)] shadow-lg shadow-orange-500/15'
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
              ? 'bg-[var(--af-accent)]/20 text-[var(--af-accent)]'
              : 'bg-black/15 text-[var(--af-accent-contrast)]'
          }`}
        >
          {creditCost} {creditCost === 1 ? 'Credit' : 'Credits'}
        </span>
      </button>

      {/* Progress Bar */}
      {(isRunning || (status === 'completed' && progress > 0)) && (
        <div className="w-full h-1.5 bg-[var(--af-surface-2)] rounded-full overflow-hidden">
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
