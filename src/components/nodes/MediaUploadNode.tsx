'use client';

import React, { useRef, useState } from 'react';
import { Position, type NodeProps } from '@xyflow/react';
import { ImagePlus, Loader2, Upload, X } from 'lucide-react';
import type { MediaUploadFlowNode } from '@/types/workflow';
import { PORT_COLORS } from '@/lib/constants';
import { compressImageToObjectUrl } from '@/lib/imageCompression';
import { useWorkflowStore } from '@/store/workflowStore';
import { NodeShell } from './NodeShell';
import { TypedHandle } from './TypedHandle';

export function MediaUploadNode({
  id,
  data,
  selected,
}: NodeProps<MediaUploadFlowNode>) {
  const updateNodeData = useWorkflowStore((s) => s.updateNodeData);
  const showToast = useWorkflowStore((s) => s.showToast);
  const setLightboxImage = useWorkflowStore((s) => s.setLightboxImage);
  const inputRef = useRef<HTMLInputElement>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [isCompressing, setIsCompressing] = useState(false);
  const [imgError, setImgError] = useState(false);
  const [naturalAspect, setNaturalAspect] = useState<string | null>(() => {
    const match = data.dimensions?.match(/^(\d+)\s*[×x]\s*(\d+)$/i);
    return match ? `${match[1]} / ${match[2]}` : null;
  });

  const processFile = async (file: File) => {
    if (!file.type.startsWith('image/')) {
      showToast('Please upload a valid image file (PNG, JPG, WebP)', 'error');
      return;
    }

    setIsCompressing(true);
    setImgError(false);
    try {
      const result = await compressImageToObjectUrl(file);
      setNaturalAspect(`${result.width} / ${result.height}`);
      updateNodeData(id, {
        imageUrl: result.objectUrl,
        fileName: file.name,
        dimensions: `${result.width}×${result.height}`,
        fileSizeLabel: result.sizeLabel,
      });
      showToast(`Compressed to ${result.width}×${result.height} (${result.sizeLabel})`, 'success');
    } catch {
      showToast('Failed to process image', 'error');
    } finally {
      setIsCompressing(false);
    }
  };

  const handleClear = (e: React.MouseEvent) => {
    e.stopPropagation();
    setImgError(false);
    setNaturalAspect(null);
    updateNodeData(id, {
      imageUrl: null,
      fileName: null,
      dimensions: undefined,
      fileSizeLabel: undefined,
    });
  };

  const parsedDimMatch = data.dimensions?.match(/^(\d+)\s*[×x]\s*(\d+)$/i);
  const resolvedAspect =
    naturalAspect ||
    (parsedDimMatch ? `${parsedDimMatch[1]} / ${parsedDimMatch[2]}` : '16 / 10');

  return (
    <NodeShell
      id={id}
      title={data.label || 'Media Upload'}
      icon={<ImagePlus className="w-3.5 h-3.5" />}
      selected={selected}
      widthClass="w-[380px]"
      accentDotColor={PORT_COLORS.image}
    >
      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        className="nodrag nowheel hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) processFile(file);
          e.target.value = '';
        }}
      />

      {data.imageUrl ? (
        <div className="space-y-2">
          <div
            onDoubleClick={(e) => {
              e.stopPropagation();
              if (!imgError && data.imageUrl) {
                setLightboxImage({
                  url: data.imageUrl,
                  title: data.fileName ?? 'Reference Image',
                });
              }
            }}
            title="Double-click to open Lightbox"
            style={!imgError ? { aspectRatio: resolvedAspect } : undefined}
            className="relative group rounded-lg overflow-hidden border border-[var(--af-border)] bg-[var(--af-surface-2)] max-h-[320px] w-full flex items-center justify-center cursor-zoom-in"
          >
            {imgError ? (
              <div className="w-full h-36 flex flex-col items-center justify-center px-3 text-center text-[11px] text-[var(--af-text-muted)]">
                <span>External image blocked hotlinking.</span>
                <span className="text-[10px] text-[var(--af-text-subtle)] mt-0.5">
                  Drop a local file or copy image data instead.
                </span>
              </div>
            ) : (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={data.imageUrl}
                alt={data.fileName ?? 'Uploaded reference'}
                referrerPolicy="no-referrer"
                onLoad={(e) => {
                  const nw = e.currentTarget.naturalWidth;
                  const nh = e.currentTarget.naturalHeight;
                  if (nw > 0 && nh > 0) {
                    setNaturalAspect(`${nw} / ${nh}`);
                    if (!data.dimensions || data.dimensions === 'External URL') {
                      updateNodeData(id, { dimensions: `${nw}×${nh}` });
                    }
                  }
                }}
                onError={() => setImgError(true)}
                className="w-full h-full object-contain"
              />
            )}
            <button
              type="button"
              onClick={handleClear}
              title="Remove image"
              className="nodrag absolute top-1.5 right-1.5 p-1 rounded-md bg-black/75 text-zinc-200 hover:text-white hover:bg-red-500/90 transition-colors cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
          <div className="flex items-center justify-between text-[10px] text-[var(--af-text-muted)]">
            <span className="truncate max-w-[150px] font-medium text-[var(--af-text)]">
              {data.fileName}
            </span>
            <span>
              {data.dimensions} • {data.fileSizeLabel}
            </span>
          </div>
        </div>
      ) : (
        <div
          onClick={(e) => {
            e.stopPropagation();
            inputRef.current?.click();
          }}
          onDragOver={(e) => {
            e.preventDefault();
            setIsDragging(true);
          }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={(e) => {
            e.preventDefault();
            setIsDragging(false);
            const file = e.dataTransfer.files?.[0];
            if (file) processFile(file);
          }}
          className={`nodrag flex flex-col items-center justify-center gap-2 h-32 rounded-lg border-2 border-dashed transition-colors cursor-pointer ${
            isDragging
              ? 'border-[var(--af-accent)] bg-[var(--af-accent)]/10'
              : 'border-[var(--af-border-strong)] bg-[var(--af-surface-2)] hover:border-[var(--af-text-subtle)]'
          }`}
        >
          {isCompressing ? (
            <>
              <Loader2 className="w-5 h-5 text-[var(--af-accent)] animate-spin" />
              <span className="text-[11px] text-[var(--af-text-muted)]">Resizing ≤1536px...</span>
            </>
          ) : (
            <>
              <Upload className="w-5 h-5 text-[var(--af-text-subtle)]" />
              <div className="text-center px-3">
                <p className="text-xs font-medium text-[var(--af-text)]">
                  Drop sketch or photo
                </p>
                <p className="text-[10px] text-[var(--af-text-subtle)] mt-0.5">
                  Auto-resized to max 1536px (Object URL)
                </p>
              </div>
            </>
          )}
        </div>
      )}

      <TypedHandle
        id="image-out"
        type="source"
        portType="image"
        position={Position.Right}
        label="Image"
        top="50%"
      />
    </NodeShell>
  );
}
