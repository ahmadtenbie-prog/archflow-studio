'use client';

import React, { useRef, useState } from 'react';
import { Position, type NodeProps } from '@xyflow/react';
import { Columns2, Download, MoveHorizontal } from 'lucide-react';
import type { PreviewCompareFlowNode } from '@/types/workflow';
import { PORT_COLORS } from '@/lib/constants';
import { useWorkflowStore } from '@/store/workflowStore';
import { NodeShell } from './NodeShell';
import { TypedHandle } from './TypedHandle';

export function PreviewCompareNode({
  id,
  data,
  selected,
}: NodeProps<PreviewCompareFlowNode>) {
  const beforeUrl = useWorkflowStore((s) => s.getUpstreamImage(id, 'before-in'));
  const afterUrl = useWorkflowStore((s) => s.getUpstreamImage(id, 'after-in'));
  const setLightboxImage = useWorkflowStore((s) => s.setLightboxImage);
  const [splitPercent, setSplitPercent] = useState(50);
  const containerRef = useRef<HTMLDivElement>(null);
  const [isDragging, setIsDragging] = useState(false);

  const updateSplitFromClientX = (clientX: number) => {
    const rect = containerRef.current?.getBoundingClientRect();
    if (!rect || rect.width === 0) return;
    const pct = ((clientX - rect.left) / rect.width) * 100;
    setSplitPercent(Math.max(0, Math.min(100, Math.round(pct))));
  };

  const handleDownload = (e: React.MouseEvent) => {
    e.stopPropagation();
    const targetUrl = afterUrl || beforeUrl;
    if (!targetUrl) return;

    const link = document.createElement('a');
    link.href = targetUrl;
    link.download = `archflow-render-${Date.now()}.jpg`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const hasAnyImage = Boolean(beforeUrl || afterUrl);

  return (
    <NodeShell
      id={id}
      title={data.label || 'Preview Compare'}
      icon={<Columns2 className="w-3.5 h-3.5" />}
      selected={selected}
      widthClass="min-w-[380px]"
      accentDotColor={PORT_COLORS.image}
    >
      {/* Interactive Before / After Split Viewport */}
      <div
        ref={containerRef}
        onDoubleClick={(e) => {
          e.stopPropagation();
          const url = afterUrl || beforeUrl;
          if (url) {
            setLightboxImage({
              url,
              title: afterUrl
                ? 'Preview Compare — Enhanced Render'
                : 'Preview Compare — Original Render',
            });
          }
        }}
        title={hasAnyImage ? 'Double-click to open Lightbox' : undefined}
        onPointerDown={(e) => {
          if (!hasAnyImage) return;
          e.stopPropagation();
          setIsDragging(true);
          e.currentTarget.setPointerCapture(e.pointerId);
          updateSplitFromClientX(e.clientX);
        }}
        onPointerMove={(e) => {
          if (!isDragging) return;
          e.stopPropagation();
          updateSplitFromClientX(e.clientX);
        }}
        onPointerUp={(e) => {
          if (!isDragging) return;
          setIsDragging(false);
          e.currentTarget.releasePointerCapture(e.pointerId);
        }}
        className="nodrag nowheel relative w-full flex-1 min-h-[180px] rounded-lg overflow-hidden border border-[var(--af-border)] bg-[var(--af-surface-2)] select-none cursor-ew-resize"
      >
        {!hasAnyImage ? (
          <div className="w-full h-full flex items-center justify-center text-[11px] text-[var(--af-text-subtle)] px-6 text-center">
            Connect Original and Enhanced images to compare
          </div>
        ) : (
          <>
            {/* Base Layer: Enhanced (After) */}
            {afterUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={afterUrl}
                alt="Enhanced render"
                draggable={false}
                className="absolute inset-0 w-full h-full object-cover"
              />
            ) : (
              <div className="absolute inset-0 flex items-center justify-end pr-6 bg-[var(--af-surface-2)] text-[11px] text-[var(--af-text-subtle)]">
                Waiting for Enhanced image...
              </div>
            )}

            {/* Clipped Layer: Original (Before) */}
            <div
              className="absolute inset-0 overflow-hidden"
              style={{ clipPath: `inset(0 ${100 - splitPercent}% 0 0)` }}
            >
              {beforeUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={beforeUrl}
                  alt="Original render"
                  draggable={false}
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="w-full h-full flex items-center justify-start pl-6 bg-[var(--af-surface-2)] text-[11px] text-[var(--af-text-subtle)]">
                  Waiting for Original image...
                </div>
              )}
            </div>

            {/* Labels */}
            <span className="absolute top-2 left-2 px-1.5 py-0.5 rounded bg-black/75 border border-white/15 text-[10px] font-semibold uppercase tracking-wider text-zinc-200 pointer-events-none">
              Before
            </span>
            <span className="absolute top-2 right-2 px-1.5 py-0.5 rounded bg-black/75 border border-white/15 text-[10px] font-semibold uppercase tracking-wider text-[#F97316] pointer-events-none">
              After
            </span>

            {/* Vertical Divider + Handle */}
            <div
              style={{ left: `${splitPercent}%` }}
              className="absolute top-0 bottom-0 -translate-x-1/2 w-0.5 bg-[var(--af-accent)] shadow-[0_0_10px_rgba(249,115,22,0.8)] pointer-events-none"
            >
              <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-7 h-7 rounded-full bg-[var(--af-accent)] text-[var(--af-accent-contrast)] flex items-center justify-center shadow-lg border-2 border-[var(--af-surface)]">
                <MoveHorizontal className="w-3.5 h-3.5" />
              </div>
            </div>
          </>
        )}
      </div>

      {/* Footer Slider + Download */}
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2 flex-1">
          <span className="text-[10px] font-semibold uppercase tracking-wider text-[var(--af-text-subtle)]">
            Split
          </span>
          <input
            type="range"
            min={0}
            max={100}
            value={splitPercent}
            onChange={(e) => setSplitPercent(Number(e.target.value))}
            aria-label="Before and After split percentage"
            className="nodrag nowheel flex-1 accent-[var(--af-accent)] cursor-pointer h-1.5 bg-[var(--af-surface-2)] rounded-lg"
          />
          <span className="text-[10px] font-semibold tabular-nums text-[var(--af-text-muted)] w-8 text-right">
            {splitPercent}%
          </span>
        </div>

        <button
          type="button"
          disabled={!hasAnyImage}
          onClick={handleDownload}
          className={`nodrag flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
            hasAnyImage
              ? 'bg-[var(--af-surface-2)] hover:bg-[var(--af-border)] text-[var(--af-text)] border border-[var(--af-border-strong)]'
              : 'bg-[var(--af-surface-2)] text-[var(--af-text-subtle)] border border-[var(--af-border)] cursor-not-allowed opacity-60'
          }`}
        >
          <Download className="w-3.5 h-3.5" />
          <span>Download</span>
        </button>
      </div>

      <TypedHandle
        id="before-in"
        type="target"
        portType="image"
        position={Position.Left}
        label="Original"
        top="36%"
      />
      <TypedHandle
        id="after-in"
        type="target"
        portType="image"
        position={Position.Left}
        label="Enhanced"
        top="60%"
      />
    </NodeShell>
  );
}
