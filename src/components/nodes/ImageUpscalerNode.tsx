'use client';

import React from 'react';
import { Position, type NodeProps } from '@xyflow/react';
import { AlertCircle, Maximize2, Sparkles } from 'lucide-react';
import type {
  ExecutionProvider,
  ImageUpscalerFlowNode,
  UpscaleScale,
} from '@/types/workflow';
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
  const configuredProviders = useWorkflowStore((s) => s.configuredProviders);

  const provider: ExecutionProvider = data.provider ?? 'mock';

  return (
    <NodeShell
      id={id}
      title={data.label || 'Image Upscaler'}
      icon={<Sparkles className="w-3.5 h-3.5" />}
      selected={selected}
      widthClass="min-w-[310px]"
      accentDotColor={PORT_COLORS.image}
    >
      {/* Provider Selector */}
      <div className="space-y-1">
        <label className="block text-[10px] font-semibold uppercase tracking-wider text-[var(--af-text-subtle)]">
          Execution Provider
        </label>
        <select
          value={provider}
          onChange={(e) =>
            updateNodeData(id, {
              provider: e.target.value as ExecutionProvider,
              errorMessage: null,
            })
          }
          className="nodrag nowheel w-full rounded-lg bg-[var(--af-surface-2)] border border-[var(--af-border)] px-2.5 py-1.5 text-xs text-[var(--af-text)] focus:outline-none focus:border-[var(--af-accent)] cursor-pointer"
        >
          <option value="mock">Mock Mode (Local)</option>
          <option value="fal">
            Fal.ai Clarity {configuredProviders.fal ? '● Live' : '(Mock Fallback)'}
          </option>
          <option value="runninghub">
            RunningHub ComfyUI{' '}
            {configuredProviders.runninghub ? '● Live' : '(Mock Fallback)'}
          </option>
        </select>
      </div>

      {provider === 'runninghub' && (
        <div className="space-y-1">
          <label className="block text-[10px] font-semibold uppercase tracking-wider text-[var(--af-text-subtle)]">
            RunningHub Workflow ID
          </label>
          <input
            type="text"
            value={data.workflowId ?? ''}
            onChange={(e) =>
              updateNodeData(id, { workflowId: e.target.value })
            }
            placeholder="e.g., 1894562310982"
            className="nodrag nowheel w-full rounded-lg bg-[var(--af-surface-2)] border border-[var(--af-border)] px-2.5 py-1.5 text-xs text-[var(--af-text)] placeholder:text-[var(--af-text-subtle)] focus:outline-none focus:border-[var(--af-accent)]"
          />
        </div>
      )}

      {/* Scale Selector */}
      <div className="space-y-1.5">
        <div className="flex items-center justify-between">
          <span className="text-[10px] font-semibold uppercase tracking-wider text-[var(--af-text-subtle)]">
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
                      ? 'bg-[var(--af-accent)]/15 border-[var(--af-accent)] text-[var(--af-accent)]'
                      : 'bg-[var(--af-surface-2)] border-[var(--af-border)] text-[var(--af-text-muted)] hover:text-[var(--af-text)]'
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
          <span className="text-[var(--af-text-subtle)]">Detail Creativity</span>
          <span className="text-[var(--af-text)] tabular-nums">{data.creativity}%</span>
        </div>
        <input
          type="range"
          min={0}
          max={100}
          value={data.creativity}
          onChange={(e) =>
            updateNodeData(id, { creativity: Number(e.target.value) })
          }
          className="nodrag nowheel w-full accent-[var(--af-accent)] cursor-pointer h-1.5 bg-[var(--af-surface-2)] rounded-lg"
        />
      </div>

      <NodeRunButton
        status={data.status}
        progress={data.progress}
        creditCost={data.creditCost}
        onRun={() => runNode(id)}
        label="Upscale"
      />

      {data.errorMessage && (
        <div className="flex items-start gap-1.5 rounded-lg bg-red-500/10 border border-red-500/30 px-2.5 py-2 text-[11px] text-red-400">
          <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
          <span className="leading-snug">{data.errorMessage}</span>
        </div>
      )}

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
        className={`relative rounded-lg overflow-hidden border border-[var(--af-border)] bg-[var(--af-surface-2)] flex-1 min-h-[150px] flex items-center justify-center ${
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
              className="nodrag absolute top-2 right-2 p-1.5 rounded-lg bg-black/75 border border-white/20 text-zinc-100 hover:text-[var(--af-accent)] hover:border-[var(--af-accent)] transition-colors cursor-pointer"
            >
              <Maximize2 className="w-3.5 h-3.5" />
            </button>
          </>
        ) : (
          <span className="text-[11px] text-[var(--af-text-subtle)] px-4 text-center">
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
