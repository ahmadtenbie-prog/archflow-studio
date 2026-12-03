'use client';

import React, { useRef } from 'react';
import { NodeResizer, type NodeProps } from '@xyflow/react';
import { CopyPlus, FolderKanban, Ungroup } from 'lucide-react';
import type { GroupFlowNode } from '@/types/workflow';
import { GROUP_TINTS } from '@/lib/constants';
import { useWorkflowStore } from '@/store/workflowStore';

export function GroupNode({ id, data, selected }: NodeProps<GroupFlowNode>) {
  const renameGroup = useWorkflowStore((s) => s.renameGroup);
  const duplicateGroup = useWorkflowStore((s) => s.duplicateGroup);
  const ungroupNodes = useWorkflowStore((s) => s.ungroupNodes);
  const updateNodeData = useWorkflowStore((s) => s.updateNodeData);
  const isStructureLocked = useWorkflowStore((s) => s.isStructureLocked);
  const recordedRenameHistory = useRef(false);

  const tint = GROUP_TINTS[data.tint] ?? GROUP_TINTS.ember;

  return (
    <div
      style={{
        minWidth: 320,
        minHeight: 220,
        width: '100%',
        height: '100%',
        backgroundColor: tint.bg,
        borderColor: selected ? tint.color : tint.border,
      }}
      className={`rounded-2xl border-2 border-dashed transition-colors ${
        selected ? 'shadow-2xl' : ''
      }`}
    >
      <NodeResizer
        isVisible={Boolean(selected) && !isStructureLocked}
        minWidth={320}
        minHeight={220}
        onResizeEnd={(_e, params) => {
          updateNodeData(id, {
            width: Math.round(params.width),
            height: Math.round(params.height),
          });
        }}
        lineStyle={{ borderColor: tint.color }}
        handleStyle={{
          width: 10,
          height: 10,
          borderRadius: 3,
          backgroundColor: tint.color,
          border: '1.5px solid var(--af-surface)',
        }}
      />
      {/* Draggable Top Header */}
      <div
        style={{ borderBottomColor: tint.border }}
        className="flex items-center justify-between gap-3 px-4 py-2.5 border-b rounded-t-2xl bg-[var(--af-surface)]/85 backdrop-blur-sm"
      >
        <div className="flex items-center gap-2 min-w-0 flex-1">
          <span
            className="w-2.5 h-2.5 rounded-full shrink-0"
            style={{ backgroundColor: tint.color }}
          />
          <FolderKanban
            className="w-3.5 h-3.5 shrink-0"
            style={{ color: tint.color }}
          />
          <input
            type="text"
            value={data.title}
            onFocus={() => {
              recordedRenameHistory.current = false;
            }}
            onChange={(e) => {
              const shouldRecord = !recordedRenameHistory.current;
              recordedRenameHistory.current = true;
              renameGroup(id, e.target.value, shouldRecord);
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === 'Escape') {
                (e.target as HTMLInputElement).blur();
              }
            }}
            aria-label="Group title"
            placeholder="Group name..."
            className="nodrag nowheel bg-transparent text-xs font-bold tracking-wide text-[var(--af-text)] focus:outline-none focus:underline min-w-[120px] flex-1 truncate"
          />
          <span className="px-2 py-0.5 rounded-full bg-[var(--af-surface-2)] border border-[var(--af-border)] text-[10px] font-semibold text-[var(--af-text-muted)] shrink-0">
            {data.memberIds.length}{' '}
            {data.memberIds.length === 1 ? 'node' : 'nodes'}
          </span>
        </div>

        <div className="flex items-center gap-1.5 shrink-0 nodrag">
          <button
            type="button"
            disabled={isStructureLocked}
            onClick={(e) => {
              e.stopPropagation();
              duplicateGroup(id);
            }}
            title="Duplicate entire group"
            className={`flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-semibold border transition-colors ${
              isStructureLocked
                ? 'border-[var(--af-border)] text-[var(--af-text-subtle)] cursor-not-allowed'
                : 'bg-[var(--af-surface-2)] hover:bg-[var(--af-surface)] border-[var(--af-border)] text-[var(--af-text)] hover:border-[var(--af-accent)] cursor-pointer'
            }`}
          >
            <CopyPlus className="w-3 h-3" style={{ color: tint.color }} />
            <span>Duplicate Group</span>
          </button>

          {!isStructureLocked && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                ungroupNodes(id);
              }}
              title="Ungroup (remove frame, keep nodes)"
              className="p-1 rounded-md text-[var(--af-text-muted)] hover:text-[var(--af-text)] hover:bg-[var(--af-surface-2)] transition-colors cursor-pointer"
            >
              <Ungroup className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
