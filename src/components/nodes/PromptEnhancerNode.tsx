'use client';

import React, { useRef } from 'react';
import { Position, type NodeProps } from '@xyflow/react';
import { AlertCircle, ImagePlus, Upload, Wand2, X } from 'lucide-react';
import type { PromptEnhancerFlowNode } from '@/types/workflow';
import { PORT_COLORS } from '@/lib/constants';
import { compressImageToObjectUrl } from '@/lib/imageCompression';
import { useWorkflowStore } from '@/store/workflowStore';
import { useAuthStore } from '@/store/authStore';
import { NodeRunButton, NodeShell } from './NodeShell';
import { TypedHandle } from './TypedHandle';

const PROMPT_MODELS = [
  { key: 'gpt-4o-mini', label: 'GPT-4o Mini • 1 نقطة', cost: 1 },
  { key: 'gpt-4o', label: 'GPT-4o • 2 نقطة', cost: 2 },
  { key: 'claude-3.5-sonnet', label: 'Claude 3.5 Sonnet • 2 نقطة', cost: 2 },
] as const;

function normalizeModelKey(raw?: string): string {
  const clean = (raw ?? '').trim().toLowerCase();
  if (clean === 'gpt-4o' || clean === 'openai/gpt-4o') return 'gpt-4o';
  if (
    clean === 'claude-3.5-sonnet' ||
    clean === 'anthropic/claude-3.5-sonnet'
  ) {
    return 'claude-3.5-sonnet';
  }
  return 'gpt-4o-mini';
}

export function PromptEnhancerNode({
  id,
  data,
  selected,
}: NodeProps<PromptEnhancerFlowNode>) {
  const updateNodeData = useWorkflowStore((s) => s.updateNodeData);
  const showToast = useWorkflowStore((s) => s.showToast);
  const upstreamText = useWorkflowStore((s) => s.getUpstreamText(id, 'text-in'));
  const connectedBaseImage = useWorkflowStore((s) =>
    s.getUpstreamImage(id, 'baseImage')
  );
  const connectedRefImage = useWorkflowStore((s) =>
    s.getUpstreamImage(id, 'referenceImage')
  );
  const refreshWallet = useAuthStore((s) => s.refreshWallet);

  const baseFileRef = useRef<HTMLInputElement>(null);
  const refFileRef = useRef<HTMLInputElement>(null);

  const selectedModelKey = normalizeModelKey(data.model);
  const activeModel =
    PROMPT_MODELS.find((m) => m.key === selectedModelKey) ?? PROMPT_MODELS[0];

  const activeBaseImage = connectedBaseImage || data.baseImageUrl || null;
  const activeRefImage = connectedRefImage || data.referenceImageUrl || null;

  const handleUploadImage = async (
    file: File,
    field: 'baseImageUrl' | 'referenceImageUrl'
  ) => {
    if (!file.type.startsWith('image/')) {
      showToast('يرجى اختيار ملف صورة صالح (PNG, JPG, WebP)', 'error');
      return;
    }
    try {
      const compressed = await compressImageToObjectUrl(file);
      updateNodeData(id, { [field]: compressed.objectUrl, errorMessage: null });
    } catch {
      showToast('تعذر معالجة الصورة', 'error');
    }
  };

  const handleEnhance = async () => {
    if (data.status === 'running') return;

    const textPrompt = upstreamText?.trim() ?? '';
    if (!textPrompt && !activeBaseImage && !activeRefImage) {
      showToast(
        'أدخل برومبت نصي أو أرفق صورة مشروع / صورة مرجع أولاً',
        'error'
      );
      return;
    }

    updateNodeData(id, {
      status: 'running',
      progress: 25,
      errorMessage: null,
    });

    try {
      const res = await fetch('/api/prompt', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          textPrompt,
          baseImageUrl: activeBaseImage,
          referenceImageUrl: activeRefImage,
          model: selectedModelKey,
        }),
      });

      const json = (await res.json()) as {
        ok?: boolean;
        enhancedText?: string;
        error?: string;
      };

      if (!res.ok || !json.ok || !json.enhancedText) {
        throw new Error(json.error || 'فشل تحسين البرومبت');
      }

      updateNodeData(id, {
        enhancedText: json.enhancedText,
        status: 'completed',
        progress: 100,
        errorMessage: null,
      });

      await refreshWallet();
      showToast('تم توليد البرومبت المعماري بنجاح', 'success');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'فشل تحسين البرومبت';
      updateNodeData(id, {
        status: 'error',
        progress: 0,
        errorMessage: msg,
      });
      showToast(msg, 'error');
    }
  };

  return (
    <NodeShell
      id={id}
      title={data.label || 'Prompt Enhancer'}
      icon={<Wand2 className="w-3.5 h-3.5" />}
      selected={selected}
      widthClass="w-[320px]"
      accentDotColor={PORT_COLORS.text}
    >
      <input
        ref={baseFileRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) handleUploadImage(f, 'baseImageUrl');
          e.target.value = '';
        }}
      />
      <input
        ref={refFileRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) handleUploadImage(f, 'referenceImageUrl');
          e.target.value = '';
        }}
      />

      {/* Model Selector */}
      <div dir="rtl" className="space-y-1">
        <label className="block text-[10px] font-semibold text-[var(--af-text-subtle)]">
          نموذج التحسين
        </label>
        <select
          value={selectedModelKey}
          onChange={(e) => {
            const nextKey = e.target.value;
            const found =
              PROMPT_MODELS.find((m) => m.key === nextKey) ?? PROMPT_MODELS[0];
            updateNodeData(id, {
              model: found.key,
              creditCost: found.cost,
              errorMessage: null,
            });
          }}
          className="nodrag nowheel w-full rounded-lg bg-[var(--af-surface-2)] border border-[var(--af-border)] px-2.5 py-1.5 text-xs text-[var(--af-text)] focus:outline-none focus:border-[var(--af-accent)] cursor-pointer"
        >
          {PROMPT_MODELS.map((m) => (
            <option key={m.key} value={m.key}>
              {m.label}
            </option>
          ))}
        </select>
      </div>

      {/* Incoming Text Preview */}
      <div
        dir="rtl"
        className="rounded-lg bg-[var(--af-surface-2)] border border-[var(--af-border)] p-2 space-y-0.5"
      >
        <div className="text-[10px] font-semibold text-[var(--af-text-subtle)]">
          ملاحظات الطالب (Text)
        </div>
        <p className="text-[11px] text-[var(--af-text-muted)] line-clamp-2 leading-relaxed">
          {upstreamText || 'صل عقدة نص لإضافة ملاحظات (اختياري)...'}
        </p>
      </div>

      {/* Dual Image Inputs: Base Image + Style Reference */}
      <div dir="rtl" className="grid grid-cols-2 gap-2">
        {/* Base Image */}
        <div className="rounded-lg bg-[var(--af-surface-2)] border border-[var(--af-border)] p-1.5 space-y-1">
          <div className="flex items-center justify-between text-[10px] font-semibold text-[var(--af-text-subtle)]">
            <span className="truncate">مشروع الطالب</span>
            {!connectedBaseImage && activeBaseImage && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  updateNodeData(id, { baseImageUrl: null });
                }}
                className="nodrag text-[var(--af-text-subtle)] hover:text-red-400 cursor-pointer"
              >
                <X className="w-3 h-3" />
              </button>
            )}
          </div>
          {activeBaseImage ? (
            <div className="relative h-14 w-full rounded overflow-hidden border border-[var(--af-border)]">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={activeBaseImage}
                alt="Base sketch"
                className="w-full h-full object-cover"
              />
            </div>
          ) : (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                baseFileRef.current?.click();
              }}
              className="nodrag h-14 w-full rounded border border-dashed border-[var(--af-border-strong)] hover:border-[var(--af-accent)] flex flex-col items-center justify-center gap-0.5 text-[10px] text-[var(--af-text-muted)] cursor-pointer"
            >
              <Upload className="w-3 h-3" />
              <span>رفع سكتش</span>
            </button>
          )}
        </div>

        {/* Style Reference Image */}
        <div className="rounded-lg bg-[var(--af-surface-2)] border border-[var(--af-border)] p-1.5 space-y-1">
          <div className="flex items-center justify-between text-[10px] font-semibold text-[var(--af-text-subtle)]">
            <span className="truncate">مرجع الستايل</span>
            {!connectedRefImage && activeRefImage && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  updateNodeData(id, { referenceImageUrl: null });
                }}
                className="nodrag text-[var(--af-text-subtle)] hover:text-red-400 cursor-pointer"
              >
                <X className="w-3 h-3" />
              </button>
            )}
          </div>
          {activeRefImage ? (
            <div className="relative h-14 w-full rounded overflow-hidden border border-[var(--af-border)]">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={activeRefImage}
                alt="Style reference"
                className="w-full h-full object-cover"
              />
            </div>
          ) : (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                refFileRef.current?.click();
              }}
              className="nodrag h-14 w-full rounded border border-dashed border-[var(--af-border-strong)] hover:border-[var(--af-accent)] flex flex-col items-center justify-center gap-0.5 text-[10px] text-[var(--af-text-muted)] cursor-pointer"
            >
              <ImagePlus className="w-3 h-3" />
              <span>رفع مرجع</span>
            </button>
          )}
        </div>
      </div>

      <NodeRunButton
        status={data.status}
        progress={data.progress}
        creditCost={activeModel.cost}
        onRun={handleEnhance}
        label="تحسين البرومبت"
      />

      {data.errorMessage && (
        <div
          dir="rtl"
          className="flex items-start gap-1.5 rounded-lg bg-red-500/10 border border-red-500/30 px-2.5 py-2 text-[11px] text-red-400"
        >
          <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
          <span className="leading-snug">{data.errorMessage}</span>
        </div>
      )}

      {data.enhancedText && (
        <div className="rounded-lg bg-[var(--af-surface-2)] border border-[var(--af-border)] p-2.5 space-y-1 flex-1 flex flex-col min-h-0">
          <div className="text-[10px] font-semibold uppercase tracking-wider text-blue-500 shrink-0">
            Enhanced Output
          </div>
          <p className="nodrag nowheel arch-scroll flex-1 min-h-[60px] max-h-[120px] overflow-y-auto text-[11px] text-[var(--af-text)] leading-relaxed select-text">
            {data.enhancedText}
          </p>
        </div>
      )}

      {/* Input Handles: Text + Base Image + Reference Image */}
      <TypedHandle
        id="text-in"
        type="target"
        portType="text"
        position={Position.Left}
        label="Text"
        top="24%"
      />
      <TypedHandle
        id="baseImage"
        type="target"
        portType="image"
        position={Position.Left}
        label="Base"
        top="54%"
      />
      <TypedHandle
        id="referenceImage"
        type="target"
        portType="image"
        position={Position.Left}
        label="Style"
        top="80%"
      />

      {/* Output Handle */}
      <TypedHandle
        id="text-out"
        type="source"
        portType="text"
        position={Position.Right}
        label="Enhanced"
        top="50%"
      />
    </NodeShell>
  );
}
