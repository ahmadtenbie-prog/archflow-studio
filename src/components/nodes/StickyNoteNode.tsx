'use client';

import React from 'react';
import { NodeResizer, type NodeProps } from '@xyflow/react';
import { StickyNote, Trash2 } from 'lucide-react';
import type { StickyNoteFlowNode } from '@/types/workflow';
import { useWorkflowStore } from '@/store/workflowStore';

export function StickyNoteNode({
  id,
  data,
  selected,
}: NodeProps<StickyNoteFlowNode>) {
  const updateNodeData = useWorkflowStore((s) => s.updateNodeData);
  const deleteNode = useWorkflowStore((s) => s.deleteNode);
  const isStructureLocked = useWorkflowStore((s) => s.isStructureLocked);

  return (
    <div
      className={`w-full h-full min-w-[260px] min-h-[160px] rounded-xl bg-[var(--af-sticky-bg)] text-[var(--af-sticky-text)] shadow-xl border transition-all flex flex-col ${
        selected
          ? 'border-[var(--af-accent)] ring-2 ring-[var(--af-accent)]/50'
          : 'border-[var(--af-sticky-border)]'
      }`}
    >
      <NodeResizer
        isVisible={Boolean(selected) && !isStructureLocked}
        minWidth={220}
        minHeight={140}
        lineStyle={{ borderColor: 'var(--af-accent)' }}
        handleStyle={{
          width: 9,
          height: 9,
          borderRadius: 3,
          backgroundColor: 'var(--af-accent)',
          border: '1.5px solid var(--af-surface)',
        }}
      />
      <div className="flex items-center justify-between px-3.5 py-2 border-b border-amber-500/40">
        <div className="flex items-center gap-1.5 flex-1 min-w-0">
          <StickyNote className="w-3.5 h-3.5 text-amber-900 shrink-0" />
          <input
            type="text"
            value={data.label}
            onChange={(e) => updateNodeData(id, { label: e.target.value })}
            aria-label="Note or branch label"
            className="nodrag nowheel w-full bg-transparent text-xs font-bold tracking-wide text-amber-950 focus:outline-none focus:underline truncate"
            placeholder="Variant / Note title..."
          />
        </div>
        {!isStructureLocked && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              deleteNode(id);
            }}
            title="Delete note"
            className="nodrag p-1 rounded-md text-amber-900/70 hover:text-red-700 hover:bg-amber-400/50 transition-colors cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        )}
      </div>

      <div className="p-3 flex-1 flex flex-col min-h-0">
        <textarea
          dir="auto"
          value={data.content}
          onChange={(e) => updateNodeData(id, { content: e.target.value })}
          className="nodrag nowheel arch-scroll flex-1 min-h-[110px] w-full bg-transparent text-xs leading-relaxed font-medium text-amber-950 placeholder:text-amber-800/60 focus:outline-none resize-none select-text"
          placeholder="Write architectural workflow notes or branch label..."
        />
      </div>
    </div>
  );
}
