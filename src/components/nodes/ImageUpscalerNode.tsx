'use client';

import React from 'react';
import { Position, type NodeProps } from '@xyflow/react';
import { Sparkles, Maximize2 } from 'lucide-react';
import type { ImageUpscalerFlowNode, UpscaleScale } from '@/types/workflow';
import { PORT_COLORS } from '@/lib/constants';
import { useWorkflowStore } from '@/store/workflowStore';
import { NodeRunButton, NodeShell } from './NodeShell';
import { TypedHandle } from './TypedHandle';

const SCALES: UpscaleScale[] = ['2x', '4x'];

export function ImageUpscalerNode({
  id,
  data,
  selected,
}: NodeProps<ImageUpscalerFlowNode>) {
  const updateNodeData = useWorkflowStore((s) => s.updateNodeData);
  const runNode = useWorkflowStore((s) => s.runNode);
  const setLightboxImage = useWorkflowStore((s) => s.setLightboxImage);

  return (
    <NodeShell
      id={id}
      title={data.label || 'Image Upscaler'}
      icon={<Sparkles className="w-3.5 h-3.5" />}
      selected={selected}
      widthClass="w-[310px]"
      accentDotColor={PORT_COLORS.image}
    >
      {/* Scale Selector */}
      <div className="space-y-1.5">
        <div className="flex items-center justify-between">
          <span className="text-[10px] font-semibold uppercase tracking-wider text-zinc-500">
            Scale Factor
          </span>
          <div className="flex gap-1 nodrag">
            {SCALES.map((scale) => {
              const active = data.scale === scale;
              return (
                <button
                  key={scale}
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    updateNodeData(id, { scale });
                  }}
                  className={`px-2.5 py-1 rounded-md text-xs font-semibold border transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#F97316]/15 border-[#F97316] text-[#F97316]'
                      : 'bg-[#0F0F11] border-zinc-800 text-zinc-400 hover:text-zinc-200'
                  }`}
                >
                  {scale}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Creativity Slider */}
      <div className="space-y-1.5">
        <div className="flex items-center justify-between text-[10px] font-semibold uppercase tracking-wider">
          <span className="text-zinc-500">Detail Creativity</span>
          <span className="text-zinc-200 tabular-nums">{data.creativity}%</span>
        </div>
        <input
          type="range"
          min={0}
          max={100}
          value={data.creativity}
          onChange={(e) =>
            updateNodeData(id, { creativity: Number(e.target.value) })
          }
          className="nodrag nowheel w-full accent-[#F97316] cursor-pointer h-1.5 bg-zinc-800 rounded-lg"
        />
      </div>

      <NodeRunButton
        status={data.status}
        progress={data.progress}
        creditCost={data.creditCost}
        onRun={() => runNode(id)}
        label="Upscale"
      />

      {/* Inline Preview */}
      <div
        onDoubleClick={(e) => {
          e.stopPropagation();
          if (data.outputUrl) {
            setLightboxImage({
              url: data.outputUrl,
              title: `Upscaled (${data.scale} • Creativity ${data.creativity}%)`,
            });
          }
        }}
        title={data.outputUrl ? 'Double-click to open Lightbox' : undefined}
        className={`relative rounded-lg overflow-hidden border border-zinc-800 bg-[#0F0F11] aspect-video flex items-center justify-center ${
          data.outputUrl ? 'cursor-zoom-in' : ''
        }`}
      >
        {data.outputUrl ? (
          <>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={data.outputUrl}
              alt="Upscaled architectural render"
              className="w-full h-full object-cover"
            />
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setLightboxImage({
                  url: data.outputUrl!,
                  title: `Upscaled (${data.scale} • Creativity ${data.creativity}%)`,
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
              ? `Refining ${data.scale} PBR details...`
              : 'Connect an image and click Run'}
          </span>
        )}
      </div>

      <TypedHandle
        id="image-in"
        type="target"
        portType="image"
        position={Position.Left}
        label="Image"
        top="48%"
      />
      <TypedHandle
        id="image-out"
        type="source"
        portType="image"
        position={Position.Right}
        label="Upscaled"
        top="48%"
      />
    </NodeShell>
  );
}
