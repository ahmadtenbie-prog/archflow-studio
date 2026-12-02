'use client';

import React from 'react';
import { Position, type NodeProps } from '@xyflow/react';
import { Wand2 } from 'lucide-react';
import type { PromptEnhancerFlowNode } from '@/types/workflow';
import { PORT_COLORS } from '@/lib/constants';
import { useWorkflowStore } from '@/store/workflowStore';
import { NodeRunButton, NodeShell } from './NodeShell';
import { TypedHandle } from './TypedHandle';

export function PromptEnhancerNode({
  id,
  data,
  selected,
}: NodeProps<PromptEnhancerFlowNode>) {
  const runNode = useWorkflowStore((s) => s.runNode);
  const upstreamText = useWorkflowStore((s) => s.getUpstreamText(id, 'text-in'));

  return (
    <NodeShell
      id={id}
      title={data.label || 'Prompt Enhancer'}
      icon={<Wand2 className="w-3.5 h-3.5" />}
      selected={selected}
      widthClass="w-[300px]"
      accentDotColor={PORT_COLORS.text}
    >
      <div className="rounded-lg bg-[var(--af-surface-2)] border border-[var(--af-border)] p-2.5 space-y-1">
        <div className="text-[10px] font-semibold uppercase tracking-wider text-[var(--af-text-subtle)]">
          Incoming Prompt
        </div>
        <p className="text-[11px] text-[var(--af-text-muted)] line-clamp-2 leading-relaxed">
          {upstreamText || 'Connect a Text Prompt node to enhance...'}
        </p>
      </div>

      <NodeRunButton
        status={data.status}
        progress={data.progress}
        creditCost={data.creditCost}
        onRun={() => runNode(id)}
        label="Enhance"
      />

      {data.enhancedText && (
        <div className="rounded-lg bg-[var(--af-surface-2)] border border-[var(--af-border)] p-2.5 space-y-1">
          <div className="text-[10px] font-semibold uppercase tracking-wider text-blue-500">
            Enhanced Output
          </div>
          <p className="nodrag nowheel arch-scroll max-h-24 overflow-y-auto text-[11px] text-[var(--af-text)] leading-relaxed select-text">
            {data.enhancedText}
          </p>
        </div>
      )}

      <TypedHandle
        id="text-in"
        type="target"
        portType="text"
        position={Position.Left}
        label="Text"
        top="42%"
      />
      <TypedHandle
        id="text-out"
        type="source"
        portType="text"
        position={Position.Right}
        label="Enhanced"
        top="42%"
      />
    </NodeShell>
  );
}
