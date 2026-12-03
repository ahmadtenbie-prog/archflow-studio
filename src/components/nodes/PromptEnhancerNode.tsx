'use client';

import React from 'react';
import { Position, type NodeProps } from '@xyflow/react';
import { AlertCircle, Wand2 } from 'lucide-react';
import type { PromptEnhancerFlowNode, PromptProvider } from '@/types/workflow';
import { PORT_COLORS } from '@/lib/constants';
import { useWorkflowStore } from '@/store/workflowStore';
import { NodeRunButton, NodeShell } from './NodeShell';
import { TypedHandle } from './TypedHandle';

const OPENROUTER_MODELS = [
  { id: 'openai/gpt-4o-mini', label: 'GPT-4o Mini' },
  { id: 'anthropic/claude-3.5-sonnet', label: 'Claude 3.5 Sonnet' },
  { id: 'google/gemini-2.0-flash-001', label: 'Gemini 2.0 Flash' },
];

export function PromptEnhancerNode({
  id,
  data,
  selected,
}: NodeProps<PromptEnhancerFlowNode>) {
  const runNode = useWorkflowStore((s) => s.runNode);
  const updateNodeData = useWorkflowStore((s) => s.updateNodeData);
  const configuredProviders = useWorkflowStore((s) => s.configuredProviders);
  const upstreamText = useWorkflowStore((s) => s.getUpstreamText(id, 'text-in'));

  const provider: PromptProvider = data.provider ?? 'mock';

  return (
    <NodeShell
      id={id}
      title={data.label || 'Prompt Enhancer'}
      icon={<Wand2 className="w-3.5 h-3.5" />}
      selected={selected}
      widthClass="min-w-[310px]"
      accentDotColor={PORT_COLORS.text}
    >
      {/* Provider & Model */}
      <div className="grid grid-cols-2 gap-2">
        <div className="space-y-1">
          <label className="block text-[10px] font-semibold uppercase tracking-wider text-[var(--af-text-subtle)]">
            Provider
          </label>
          <select
            value={provider}
            onChange={(e) =>
              updateNodeData(id, {
                provider: e.target.value as PromptProvider,
                errorMessage: null,
              })
            }
            className="nodrag nowheel w-full rounded-lg bg-[var(--af-surface-2)] border border-[var(--af-border)] px-2 py-1.5 text-xs text-[var(--af-text)] focus:outline-none focus:border-[var(--af-accent)] cursor-pointer"
          >
            <option value="mock">Mock Mode</option>
            <option value="openrouter">
              OpenRouter {configuredProviders.openrouter ? '●' : '(Fallback)'}
            </option>
          </select>
        </div>

        <div className="space-y-1">
          <label className="block text-[10px] font-semibold uppercase tracking-wider text-[var(--af-text-subtle)]">
            Model
          </label>
          <select
            disabled={provider === 'mock'}
            value={data.model || 'openai/gpt-4o-mini'}
            onChange={(e) => updateNodeData(id, { model: e.target.value })}
            className={`nodrag nowheel w-full rounded-lg bg-[var(--af-surface-2)] border border-[var(--af-border)] px-2 py-1.5 text-xs text-[var(--af-text)] focus:outline-none focus:border-[var(--af-accent)] ${
              provider === 'mock' ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'
            }`}
          >
            {OPENROUTER_MODELS.map((m) => (
              <option key={m.id} value={m.id}>
                {m.label}
              </option>
            ))}
          </select>
        </div>
      </div>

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

      {data.errorMessage && (
        <div className="flex items-start gap-1.5 rounded-lg bg-red-500/10 border border-red-500/30 px-2.5 py-2 text-[11px] text-red-400">
          <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
          <span className="leading-snug">{data.errorMessage}</span>
        </div>
      )}

      {data.enhancedText && (
        <div className="rounded-lg bg-[var(--af-surface-2)] border border-[var(--af-border)] p-2.5 space-y-1 flex-1 flex flex-col min-h-0">
          <div className="text-[10px] font-semibold uppercase tracking-wider text-blue-500 shrink-0">
            Enhanced Output
          </div>
          <p className="nodrag nowheel arch-scroll flex-1 min-h-[70px] overflow-y-auto text-[11px] text-[var(--af-text)] leading-relaxed select-text">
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
