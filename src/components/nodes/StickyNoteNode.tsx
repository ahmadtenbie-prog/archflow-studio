'use client';

import React from 'react';
import type { NodeProps } from '@xyflow/react';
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
      className={`w-[320px] rounded-xl bg-amber-300/95 text-zinc-900 shadow-2xl border transition-all ${
        selected
          ? 'border-[#F97316] ring-2 ring-[#F97316]/50'
          : 'border-amber-400/80'
      }`}
    >
      <div className="flex items-center justify-between px-3.5 py-2 border-b border-amber-400/60">
        <div className="flex items-center gap-1.5">
          <StickyNote className="w-3.5 h-3.5 text-amber-900" />
          <span className="text-xs font-bold tracking-wide text-amber-950">
            {data.label || 'Sticky Note'}
          </span>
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

      <div className="p-3">
        <textarea
          dir="auto"
          rows={6}
          value={data.content}
          onChange={(e) => updateNodeData(id, { content: e.target.value })}
          className="nodrag nowheel arch-scroll w-full bg-transparent text-xs leading-relaxed font-medium text-zinc-900 placeholder:text-amber-800/60 focus:outline-none resize-none select-text"
          placeholder="Write architectural workflow notes..."
        />
      </div>
    </div>
  );
}
