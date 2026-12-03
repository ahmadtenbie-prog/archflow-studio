'use client';

import React, { useState } from 'react';
import { Position, type NodeProps } from '@xyflow/react';
import { FileText, Loader2, Sparkles, Wand2 } from 'lucide-react';
import type { TextFlowNode } from '@/types/workflow';
import { ARCHITECTURAL_PRESETS } from '@/lib/presets';
import { PORT_COLORS } from '@/lib/constants';
import { useWorkflowStore } from '@/store/workflowStore';
import { NodeShell } from './NodeShell';
import { TypedHandle } from './TypedHandle';

export function TextNode({ id, data, selected }: NodeProps<TextFlowNode>) {
  const updateNodeData = useWorkflowStore((s) => s.updateNodeData);
  const configuredProviders = useWorkflowStore((s) => s.configuredProviders);
  const showToast = useWorkflowStore((s) => s.showToast);
  const [isEnhancing, setIsEnhancing] = useState(false);

  const handleSelectPreset = (presetId: string, prompt: string) => {
    updateNodeData(id, { text: prompt, activePresetId: presetId });
  };

  const handleInlineEnhance = async (e: React.MouseEvent) => {
    e.stopPropagation();
    const raw = data.text?.trim();
    if (!raw) {
      showToast('Enter or select a prompt first before enhancing', 'info');
      return;
    }
    if (isEnhancing) return;

    setIsEnhancing(true);
    try {
      const res = await fetch('/api/prompt', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          prompt: raw,
          provider: configuredProviders.openrouter ? 'openrouter' : 'mock',
        }),
      });
      const json = (await res.json()) as {
        ok: boolean;
        enhancedText?: string;
        fallbackReason?: string;
        error?: string;
      };
      if (!res.ok || !json.ok || !json.enhancedText) {
        throw new Error(json.error || 'Prompt enhancement failed');
      }
      updateNodeData(id, {
        text: json.enhancedText,
        activePresetId: undefined,
      });
      showToast(
        json.fallbackReason || 'Prompt enhanced with architectural details',
        'success'
      );
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Prompt enhancement failed',
        'error'
      );
    } finally {
      setIsEnhancing(false);
    }
  };

  return (
    <NodeShell
      id={id}
      title={data.label || 'Text Prompt'}
      icon={<FileText className="w-3.5 h-3.5" />}
      selected={selected}
      widthClass="min-w-[330px]"
      accentDotColor={PORT_COLORS.text}
    >
      {/* Preset Prompts Quick-Selector */}
      <div className="space-y-1.5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-[var(--af-text-muted)]">
            <Sparkles className="w-3 h-3 text-[var(--af-accent)]" />
            <span>Preset Prompts</span>
          </div>

          <button
            type="button"
            disabled={isEnhancing}
            onClick={handleInlineEnhance}
            title={
              configuredProviders.openrouter
                ? 'Enhance prompt via OpenRouter'
                : 'Enhance prompt (Mock Fallback)'
            }
            className="nodrag flex items-center gap-1 px-2 py-0.5 rounded-md bg-[var(--af-surface-2)] hover:border-[var(--af-accent)] border border-[var(--af-border)] text-[10px] font-semibold text-[var(--af-text)] transition-colors cursor-pointer disabled:opacity-50"
          >
            {isEnhancing ? (
              <Loader2 className="w-3 h-3 animate-spin text-[var(--af-accent)]" />
            ) : (
              <Wand2 className="w-3 h-3 text-blue-400" />
            )}
            <span>{isEnhancing ? 'Expanding...' : 'AI Expand'}</span>
          </button>
        </div>

        <div className="flex flex-wrap gap-1.5 nodrag">
          {ARCHITECTURAL_PRESETS.map((preset) => {
            const isActive = data.activePresetId === preset.id;
            return (
              <button
                key={preset.id}
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  handleSelectPreset(preset.id, preset.prompt);
                }}
                className={`px-2 py-1 rounded-md text-[11px] font-medium border transition-colors cursor-pointer ${
                  isActive
                    ? 'bg-[var(--af-accent)]/15 border-[var(--af-accent)]/60 text-[var(--af-accent)]'
                    : 'bg-[var(--af-surface-2)] border-[var(--af-border)] text-[var(--af-text)] hover:border-[var(--af-border-strong)]'
                }`}
              >
                {preset.tag}
              </button>
            );
          })}
        </div>
      </div>

      {/* Multiline Prompt Textarea */}
      <div className="space-y-1 flex-1 flex flex-col min-h-0">
        <label className="block text-[10px] font-semibold uppercase tracking-wider text-[var(--af-text-subtle)] shrink-0">
          Architectural Prompt
        </label>
        <textarea
          dir="auto"
          value={data.text}
          onChange={(e) =>
            updateNodeData(id, { text: e.target.value, activePresetId: undefined })
          }
          placeholder="Describe materials, lighting, massing, and camera lens..."
          className="nodrag nowheel arch-scroll flex-1 min-h-[110px] w-full rounded-lg bg-[var(--af-surface-2)] border border-[var(--af-border)] px-2.5 py-2 text-xs leading-relaxed text-[var(--af-text)] placeholder:text-[var(--af-text-subtle)] focus:outline-none focus:border-[var(--af-accent)] resize-none select-text"
        />
      </div>

      <TypedHandle
        id="text-out"
        type="source"
        portType="text"
        position={Position.Right}
        label="Text"
        top="50%"
      />
    </NodeShell>
  );
}
