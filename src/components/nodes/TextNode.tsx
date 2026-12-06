'use client';

import React from 'react';
import { Position, type NodeProps } from '@xyflow/react';
import { Type } from 'lucide-react';
import type { TextFlowNode } from '@/types/workflow';
import { useWorkflowStore } from '@/store/workflowStore';
import { MediaNodeTitle } from './media-card/MediaCardParts';
import { TypedHandle } from './TypedHandle';

export function TextNode({ id, data, selected }: NodeProps<TextFlowNode>) {
  const updateNodeData = useWorkflowStore((s) => s.updateNodeData);

  return (
    <div className="relative w-[320px]" dir="ltr">
      <MediaNodeTitle
        icon={<Type className="w-3.5 h-3.5" />}
        value={data.label || 'Text #1'}
        onChange={(label) => updateNodeData(id, { label })}
      />

      <div
        className={`relative w-[320px] min-h-[220px] rounded-2xl border-2 bg-white dark:bg-[#1B1B1F] shadow-2xl transition-colors flex flex-col ${
          selected ? 'border-[var(--af-accent)]' : 'border-[var(--af-border)]'
        }`}
      >
        <textarea
          dir="auto"
          value={data.text ?? ''}
          onChange={(e) =>
            updateNodeData(id, { text: e.target.value, activePresetId: undefined })
          }
          placeholder="اكتب البرومبت أو الوصف المعماري هنا..."
          className="nodrag nowheel arch-scroll flex-1 min-h-[200px] w-full rounded-2xl bg-transparent p-4 text-sm leading-relaxed text-zinc-900 dark:text-zinc-100 placeholder:text-zinc-400 dark:placeholder:text-zinc-500 focus:outline-none resize-none select-text"
        />

        <TypedHandle
          id="text-out"
          type="source"
          portType="text"
          position={Position.Right}
          label="Text"
          top="50%"
          variant="orb"
          icon={<Type className="w-3.5 h-3.5" />}
        />
      </div>
    </div>
  );
}
