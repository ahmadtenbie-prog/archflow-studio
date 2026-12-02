'use client';

import React from 'react';
import { Position, type NodeProps } from '@xyflow/react';
import { Cpu, Maximize2 } from 'lucide-react';
import type {
  AspectRatio,
  GeneratorModel,
  ImageGeneratorFlowNode,
} from '@/types/workflow';
import { PORT_COLORS } from '@/lib/constants';
import { useWorkflowStore } from '@/store/workflowStore';
import { NodeRunButton, NodeShell } from './NodeShell';
import { TypedHandle } from './TypedHandle';

const ASPECT_RATIOS: AspectRatio[] = ['1:1', '16:9', '9:16', '4:3'];
const MODELS: GeneratorModel[] = ['Flux Dev', 'Flux Pro', 'Nano Banana'];

export function ImageGeneratorNode({
  id,
  data,
  selected,
}: NodeProps<ImageGeneratorFlowNode>) {
  const updateNodeData = useWorkflowStore((s) => s.updateNodeData);
  const runNode = useWorkflowStore((s) => s.runNode);
  const setLightboxImage = useWorkflowStore((s) => s.setLightboxImage);

  return (
    <NodeShell
      id={id}
      title={data.label || 'Image Generator'}
      icon={<Cpu className="w-3.5 h-3.5" />}
      selected={selected}
      widthClass="w-[330px]"
      accentDotColor={PORT_COLORS.image}
    >
      {/* Controls Grid */}
      <div className="grid grid-cols-2 gap-2.5">
        <div className="space-y-1">
          <label className="block text-[10px] font-semibold uppercase tracking-wider text-zinc-500">
            Aspect Ratio
          </label>
          <select
            value={data.aspectRatio}
            onChange={(e) =>
              updateNodeData(id, { aspectRatio: e.target.value as AspectRatio })
            }
            className="nodrag nowheel w-full rounded-lg bg-[#0F0F11] border border-zinc-800 px-2.5 py-1.5 text-xs text-zinc-100 focus:outline-none focus:border-[#F97316] cursor-pointer"
          >
            {ASPECT_RATIOS.map((ratio) => (
              <option key={ratio} value={ratio}>
                {ratio}
              </option>
            ))}
          </select>
        </div>

        <div className="space-y-1">
          <label className="block text-[10px] font-semibold uppercase tracking-wider text-zinc-500">
            Model
          </label>
          <select
            value={data.model}
            onChange={(e) =>
              updateNodeData(id, { model: e.target.value as GeneratorModel })
            }
            className="nodrag nowheel w-full rounded-lg bg-[#0F0F11] border border-zinc-800 px-2.5 py-1.5 text-xs text-zinc-100 focus:outline-none focus:border-[#F97316] cursor-pointer"
          >
            {MODELS.map((model) => (
              <option key={model} value={model}>
                {model}
              </option>
            ))}
          </select>
        </div>
      </div>

      <NodeRunButton
        status={data.status}
        progress={data.progress}
        creditCost={data.creditCost}
        onRun={() => runNode(id)}
        label="Generate"
      />

      {/* Preview */}
      <div className="relative rounded-lg overflow-hidden border border-zinc-800 bg-[#0F0F11] aspect-video flex items-center justify-center">
        {data.outputUrl ? (
          <>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={data.outputUrl}
              alt="Generated architectural render"
              className="w-full h-full object-cover"
            />
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setLightboxImage({
                  url: data.outputUrl!,
                  title: `${data.model} • ${data.aspectRatio} Architectural Render`,
                });
              }}
              title="Open fullscreen Lightbox"
              className="nodrag absolute top-2 right-2 p-1.5 rounded-lg bg-zinc-950/80 border border-zinc-700/70 text-zinc-200 hover:text-[#F97316] hover:border-[#F97316] transition-colors cursor-pointer"
            >
              <Maximize2 className="w-3.5 h-3.5" />
            </button>
          </>
        ) : (
          <span className="text-[11px] text-zinc-600 px-4 text-center">
            {data.status === 'running'
              ? 'Synthesizing architectural render...'
              : 'Click Run to synthesize render'}
          </span>
        )}
      </div>

      {/* Typed Ports */}
      <TypedHandle
        id="text-in"
        type="target"
        portType="text"
        position={Position.Left}
        label="Prompt"
        top="32%"
      />
      <TypedHandle
        id="image-ref-in"
        type="target"
        portType="image"
        position={Position.Left}
        label="Ref Image"
        top="56%"
      />
      <TypedHandle
        id="image-out"
        type="source"
        portType="image"
        position={Position.Right}
        label="Render"
        top="50%"
      />
    </NodeShell>
  );
}
