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
  status?: NodeStatus;
  children: React.ReactNode;
}

export function NodeShell({
  id,
  title,
  icon,
  selected,
  widthClass = 'w-[340px]',
  accentDotColor = '#38BDF8',
  status,
  children,
}: NodeShellProps) {
  const isStructureLocked = useWorkflowStore((s) => s.isStructureLocked);
  const deleteNode = useWorkflowStore((s) => s.deleteNode);

  const statusMeta =
    status === 'running'
      ? {
          label: 'جاري التنفيذ',
          pillClass: 'bg-[#38BDF8]/15 border-[#38BDF8]/35 text-[#38BDF8]',
        }
      : status === 'completed'
        ? {
            label: 'مكتمل',
            pillClass: 'bg-[#10B981]/15 border-[#10B981]/35 text-[#10B981]',
          }
        : status === 'error'
          ? {
              label: 'خطأ',
              pillClass: 'bg-rose-500/15 border-rose-500/35 text-rose-300',
            }
          : null;

  return (
    <div
      className={`group/node relative h-full ${widthClass} rounded-xl bg-[#151A22] border transition-all duration-150 shadow-[0_12px_32px_rgba(0,0,0,0.45)] flex flex-col text-[#F1F5F9] ${
        selected
          ? 'border-[#38BDF8] ring-2 ring-[#38BDF8]/25'
          : 'border-[#262E3B] hover:border-[#334155]'
      }`}
    >
      <NodeResizer
        isVisible={Boolean(selected) && !isStructureLocked}
        minWidth={300}
        minHeight={160}
        lineStyle={{ borderColor: '#38BDF8' }}
        handleStyle={{
          width: 8,
          height: 8,
          borderRadius: 3,
          backgroundColor: '#38BDF8',
          border: '1.5px solid #151A22',
        }}
      />

      {/* Compact Architectural Header Bar */}
      <div
        dir="rtl"
        className="px-3.5 py-2.5 border-b border-[#262E3B] bg-[#11161E] rounded-t-xl flex items-center justify-between gap-2"
      >
        <div className="flex items-center gap-2 min-w-0">
          <span
            className="w-2 h-2 rounded-full shrink-0"
            style={{ backgroundColor: accentDotColor }}
          />
          <span className="text-[#94A3B8] shrink-0">{icon}</span>
          <span className="text-xs font-semibold text-[#F1F5F9] truncate">
            {title}
          </span>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {statusMeta && (
            <span
              className={`px-2 py-0.5 rounded-full border text-[10px] font-semibold ${statusMeta.pillClass}`}
            >
              {statusMeta.label}
            </span>
          )}

          {!isStructureLocked && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                deleteNode(id);
              }}
              title="حذف العقدة"
              aria-label="حذف العقدة"
              className="nodrag opacity-60 group-hover/node:opacity-100 p-1 rounded-md text-[#94A3B8] hover:text-rose-400 hover:bg-[#1C2330] transition-all cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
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
  label = 'تشغيل',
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
          className={`nodrag inline-flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
            isRunning
              ? 'bg-[#38BDF8]/15 text-[#38BDF8] border border-[#38BDF8]/40 cursor-not-allowed'
              : 'bg-[#38BDF8] hover:bg-[#7DD3FC] active:scale-[0.98] text-[#0D1015] shadow-md shadow-sky-500/20'
          }`}
        >
          {isRunning ? (
            <Loader2 className="w-3.5 h-3.5 animate-spin" />
          ) : (
            <Play className="w-3 h-3 fill-current" />
          )}
          <span>{isRunning ? 'جاري التنفيذ...' : label}</span>
          <span
            dir="ltr"
            className={`px-1.5 py-0.5 rounded text-[10px] font-mono font-bold tabular-nums ${
              isRunning
                ? 'bg-[#38BDF8]/20 text-[#38BDF8]'
                : 'bg-black/15 text-[#0D1015]'
            }`}
          >
            {creditCost}
          </span>
        </button>
      </div>

      {/* Progress Bar */}
      {(isRunning || (status === 'completed' && progress > 0)) && (
        <div className="w-full h-1 bg-[#0D1015] rounded-full overflow-hidden">
          <div
            className={`h-full transition-all duration-75 rounded-full ${
              status === 'completed' ? 'bg-[#10B981]' : 'bg-[#38BDF8]'
            }`}
            style={{ width: `${progress}%` }}
          />
        </div>
      )}
    </div>
  );
}
