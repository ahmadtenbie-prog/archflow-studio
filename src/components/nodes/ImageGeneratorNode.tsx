'use client';

import React, { useEffect, useRef, useState } from 'react';
import { Position, type NodeProps } from '@xyflow/react';
import { AlertCircle, ChevronDown, Cpu, Maximize2 } from 'lucide-react';
import type {
  AspectRatio,
  ExecutionProvider,
  GeneratorModel,
  ImageGeneratorFlowNode,
} from '@/types/workflow';
import { PORT_COLORS } from '@/lib/constants';
import { useWorkflowStore } from '@/store/workflowStore';
import { NodeRunButton, NodeShell } from './NodeShell';
import { TypedHandle } from './TypedHandle';

const ASPECT_RATIO_OPTIONS: {
  value: AspectRatio;
  label: string;
  w: number;
  h: number;
}[] = [
  { value: '16:9', label: '16:9', w: 16, h: 9 },
  { value: '4:3', label: '4:3', w: 14, h: 11 },
  { value: '1:1', label: '1:1', w: 12, h: 12 },
  { value: '3:4', label: '3:4', w: 11, h: 14 },
  { value: '9:16', label: '9:16', w: 9, h: 16 },
];

const MODELS: GeneratorModel[] = ['Flux Dev', 'Flux Pro', 'Nano Banana'];

function AspectRatioFrameIcon({ ratio }: { ratio: AspectRatio }) {
  const opt =
    ASPECT_RATIO_OPTIONS.find((o) => o.value === ratio) ??
    ASPECT_RATIO_OPTIONS[0];
  return (
    <span className="inline-flex items-center justify-center w-4 h-4 shrink-0">
      <span
        className="rounded-[2px] border-[1.5px] border-current"
        style={{ width: opt.w, height: opt.h }}
      />
    </span>
  );
}

export function ImageGeneratorNode({
  id,
  data,
  selected,
}: NodeProps<ImageGeneratorFlowNode>) {
  const updateNodeData = useWorkflowStore((s) => s.updateNodeData);
  const runNode = useWorkflowStore((s) => s.runNode);
  const setLightboxImage = useWorkflowStore((s) => s.setLightboxImage);
  const configuredProviders = useWorkflowStore((s) => s.configuredProviders);
  const [ratioMenuOpen, setRatioMenuOpen] = useState(false);
  const ratioMenuRef = useRef<HTMLDivElement>(null);

  const provider: ExecutionProvider = data.provider ?? 'mock';

  useEffect(() => {
    if (!ratioMenuOpen) return;
    const onPointerDown = (e: PointerEvent) => {
      if (!ratioMenuRef.current?.contains(e.target as Node)) {
        setRatioMenuOpen(false);
      }
    };
    window.addEventListener('pointerdown', onPointerDown);
    return () => window.removeEventListener('pointerdown', onPointerDown);
  }, [ratioMenuOpen]);

  const openLightbox = () => {
    if (!data.outputUrl) return;
    setLightboxImage({
      url: data.outputUrl,
      title: `${data.model} • ${data.aspectRatio} Architectural Render`,
    });
  };

  return (
    <NodeShell
      id={id}
      title={data.label || 'Image Generator'}
      icon={<Cpu className="w-3.5 h-3.5" />}
      selected={selected}
      widthClass="min-w-[330px]"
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
            Fal.ai {configuredProviders.fal ? '● Live' : '(Mock Fallback)'}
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

      {/* Controls Grid */}
      <div className="grid grid-cols-2 gap-2.5">
        <div ref={ratioMenuRef} className="relative space-y-1">
          <label className="block text-[10px] font-semibold uppercase tracking-wider text-[var(--af-text-subtle)]">
            Aspect Ratio
          </label>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setRatioMenuOpen((v) => !v);
            }}
            className="nodrag nowheel w-full flex items-center justify-between rounded-lg bg-[var(--af-surface-2)] border border-[var(--af-border)] hover:border-[var(--af-border-strong)] px-2.5 py-1.5 text-xs text-[var(--af-text)] focus:outline-none focus:border-[var(--af-accent)] cursor-pointer"
          >
            <span className="flex items-center gap-2 text-[var(--af-text)]">
              <AspectRatioFrameIcon ratio={data.aspectRatio} />
              <span>{data.aspectRatio}</span>
            </span>
            <ChevronDown className="w-3.5 h-3.5 text-[var(--af-text-subtle)]" />
          </button>

          {ratioMenuOpen && (
            <div className="nodrag nowheel absolute left-0 right-0 top-full mt-1 z-30 rounded-lg bg-[var(--af-surface)] border border-[var(--af-border-strong)] shadow-2xl py-1">
              {ASPECT_RATIO_OPTIONS.map((opt) => {
                const active = data.aspectRatio === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      updateNodeData(id, { aspectRatio: opt.value });
                      setRatioMenuOpen(false);
                    }}
                    className={`w-full flex items-center gap-2.5 px-2.5 py-1.5 text-xs transition-colors cursor-pointer ${
                      active
                        ? 'bg-[var(--af-accent)]/15 text-[var(--af-accent)] font-semibold'
                        : 'text-[var(--af-text)] hover:bg-[var(--af-surface-2)]'
                    }`}
                  >
                    <AspectRatioFrameIcon ratio={opt.value} />
                    <span>{opt.label}</span>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        <div className="space-y-1">
          <label className="block text-[10px] font-semibold uppercase tracking-wider text-[var(--af-text-subtle)]">
            Model
          </label>
          <select
            value={data.model}
            onChange={(e) =>
              updateNodeData(id, { model: e.target.value as GeneratorModel })
            }
            className="nodrag nowheel w-full rounded-lg bg-[var(--af-surface-2)] border border-[var(--af-border)] px-2.5 py-1.5 text-xs text-[var(--af-text)] focus:outline-none focus:border-[var(--af-accent)] cursor-pointer"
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

      {data.errorMessage && (
        <div className="flex items-start gap-1.5 rounded-lg bg-red-500/10 border border-red-500/30 px-2.5 py-2 text-[11px] text-red-400">
          <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
          <span className="leading-snug">{data.errorMessage}</span>
        </div>
      )}

      {/* Preview */}
      <div
        onDoubleClick={(e) => {
          e.stopPropagation();
          openLightbox();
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
              alt="Generated architectural render"
              className="w-full h-full object-cover"
            />
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                openLightbox();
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
