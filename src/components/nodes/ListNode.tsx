'use client';

import React from 'react';
import { Position, type NodeProps } from '@xyflow/react';
import { Check, List, Plus, Trash2 } from 'lucide-react';
import type { ListFlowNode } from '@/types/workflow';
import { PORT_COLORS } from '@/lib/constants';
import { useWorkflowStore } from '@/store/workflowStore';
import { NodeShell } from './NodeShell';
import { TypedHandle } from './TypedHandle';

export function ListNode({ id, data, selected }: NodeProps<ListFlowNode>) {
  const updateNodeData = useWorkflowStore((s) => s.updateNodeData);
  const items = data.items ?? [];
  const activeIndex = data.activeIndex ?? 0;

  const handleUpdateItem = (index: number, value: string) => {
    const next = [...items];
    next[index] = value;
    updateNodeData(id, { items: next });
  };

  const handleAddItem = (e: React.MouseEvent) => {
    e.stopPropagation();
    const next = [...items, `Architectural variant ${items.length + 1}`];
    updateNodeData(id, { items: next, activeIndex: next.length - 1 });
  };

  const handleRemoveItem = (e: React.MouseEvent, index: number) => {
    e.stopPropagation();
    if (items.length <= 1) return;
    const next = items.filter((_, i) => i !== index);
    const nextActive = Math.min(activeIndex, next.length - 1);
    updateNodeData(id, { items: next, activeIndex: Math.max(0, nextActive) });
  };

  return (
    <NodeShell
      id={id}
      title={data.label || 'List Node'}
      icon={<List className="w-3.5 h-3.5" />}
      selected={selected}
      widthClass="min-w-[330px]"
      accentDotColor={PORT_COLORS.text}
    >
      <div className="flex items-center justify-between text-[10px] font-semibold uppercase tracking-wider text-[var(--af-text-subtle)]">
        <span>Variants ({items.length}) — Click to activate</span>
        <button
          type="button"
          onClick={handleAddItem}
          className="nodrag flex items-center gap-1 px-2 py-0.5 rounded-md bg-[var(--af-surface-2)] hover:border-[var(--af-accent)] border border-[var(--af-border)] text-[10px] font-semibold text-[var(--af-text)] transition-colors cursor-pointer"
        >
          <Plus className="w-3 h-3 text-[var(--af-accent)]" />
          <span>Add</span>
        </button>
      </div>

      <div className="nodrag nowheel arch-scroll flex-1 min-h-[100px] overflow-y-auto space-y-1.5 pr-0.5">
        {items.map((item, idx) => {
          const isActive = idx === activeIndex;
          return (
            <div
              key={idx}
              className={`flex items-center gap-1.5 rounded-lg border p-1.5 transition-colors ${
                isActive
                  ? 'bg-[var(--af-accent)]/10 border-[var(--af-accent)]/60'
                  : 'bg-[var(--af-surface-2)] border-[var(--af-border)]'
              }`}
            >
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  updateNodeData(id, { activeIndex: idx });
                }}
                title="Set as active output"
                className={`w-5 h-5 rounded flex items-center justify-center shrink-0 border transition-colors cursor-pointer ${
                  isActive
                    ? 'bg-[var(--af-accent)] border-[var(--af-accent)] text-[var(--af-accent-contrast)]'
                    : 'border-[var(--af-border-strong)] text-transparent hover:border-[var(--af-accent)]'
                }`}
              >
                <Check className="w-3 h-3 stroke-[3]" />
              </button>

              <input
                type="text"
                dir="auto"
                value={item}
                onFocus={() => updateNodeData(id, { activeIndex: idx })}
                onChange={(e) => handleUpdateItem(idx, e.target.value)}
                placeholder="Describe style or camera variant..."
                className="nodrag nowheel flex-1 min-w-0 bg-transparent text-[11px] text-[var(--af-text)] placeholder:text-[var(--af-text-subtle)] focus:outline-none select-text"
              />

              {items.length > 1 && (
                <button
                  type="button"
                  onClick={(e) => handleRemoveItem(e, idx)}
                  title="Remove item"
                  className="nodrag p-1 rounded text-[var(--af-text-subtle)] hover:text-red-500 cursor-pointer shrink-0"
                >
                  <Trash2 className="w-3 h-3" />
                </button>
              )}
            </div>
          );
        })}
      </div>

      <TypedHandle
        id="text-out"
        type="source"
        portType="text"
        position={Position.Right}
        label="Active"
        top="50%"
      />
    </NodeShell>
  );
}
