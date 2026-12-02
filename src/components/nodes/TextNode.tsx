'use client';

import React from 'react';
import { Position, type NodeProps } from '@xyflow/react';
import { FileText, Sparkles } from 'lucide-react';
import type { TextFlowNode } from '@/types/workflow';
import { ARCHITECTURAL_PRESETS } from '@/lib/presets';
import { PORT_COLORS } from '@/lib/constants';
import { useWorkflowStore } from '@/store/workflowStore';
import { NodeShell } from './NodeShell';
import { TypedHandle } from './TypedHandle';

export function TextNode({ id, data, selected }: NodeProps<TextFlowNode>) {
  const updateNodeData = useWorkflowStore((s) => s.updateNodeData);

  const handleSelectPreset = (presetId: string, prompt: string) => {
    updateNodeData(id, { text: prompt, activePresetId: presetId });
  };

  return (
    <NodeShell
      id={id}
      title={data.label || 'Text Prompt'}
      icon={<FileText className="w-3.5 h-3.5" />}
      selected={selected}
      widthClass="w-[330px]"
      accentDotColor={PORT_COLORS.text}
    >
      {/* Preset Prompts Quick-Selector */}
      <div className="space-y-1.5">
        <div className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-zinc-400">
          <Sparkles className="w-3 h-3 text-[#F97316]" />
          <span>Preset Prompts</span>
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
                    ? 'bg-[#F97316]/15 border-[#F97316]/60 text-[#F97316]'
                    : 'bg-zinc-900 border-zinc-800 text-zinc-300 hover:border-zinc-600 hover:text-white'
                }`}
              >
                {preset.tag}
              </button>
            );
          })}
        </div>
      </div>

      {/* Multiline Prompt Textarea */}
      <div className="space-y-1">
        <label className="block text-[10px] font-semibold uppercase tracking-wider text-zinc-500">
          Architectural Prompt
        </label>
        <textarea
          dir="auto"
          rows={5}
          value={data.text}
          onChange={(e) =>
            updateNodeData(id, { text: e.target.value, activePresetId: undefined })
          }
          placeholder="Describe materials, lighting, massing, and camera lens..."
          className="nodrag nowheel arch-scroll w-full rounded-lg bg-[#0F0F11] border border-zinc-800 px-2.5 py-2 text-xs leading-relaxed text-zinc-100 placeholder:text-zinc-600 focus:outline-none focus:border-[#F97316] resize-none select-text"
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
