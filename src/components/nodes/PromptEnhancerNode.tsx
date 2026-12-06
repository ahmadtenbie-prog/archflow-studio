'use client';

import React, { useCallback, useRef, useState } from 'react';
import { Position, type NodeProps } from '@xyflow/react';
import {
  AlertCircle,
  ArrowUp,
  ChevronDown,
  ImageIcon,
  Loader2,
  Plus,
  Settings2,
  Sparkles,
  Type,
  X,
} from 'lucide-react';
import type { PromptEnhancerFlowNode } from '@/types/workflow';
import { compressImageToObjectUrl } from '@/lib/imageCompression';
import { useWorkflowStore } from '@/store/workflowStore';
import { useAuthStore } from '@/store/authStore';
import {
  MediaNodeTitle,
  MediaNodeToolbar,
  useDismiss,
} from './media-card/MediaCardParts';
import { TypedHandle } from './TypedHandle';

const PROMPT_MODELS = [
  { key: 'gpt-4o-mini', label: 'GPT-4o Mini', cost: 1 },
  { key: 'gpt-4o', label: 'GPT-4o', cost: 2 },
  { key: 'claude-3.5-sonnet', label: 'Claude 3.5 Sonnet', cost: 2 },
] as const;

const ENHANCE_MODES = [
  { id: 'architect', label: 'Architect Render' },
  { id: 'merge', label: 'Style Merge' },
  { id: 'describe', label: 'Faithful Describe' },
] as const;

const DETAIL_LEVELS = [
  { id: 'balanced', label: 'Balanced' },
  { id: 'ultra', label: 'Ultra Detailed' },
  { id: 'concise', label: 'Concise' },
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
  const deleteNode = useWorkflowStore((s) => s.deleteNode);
  const addNode = useWorkflowStore((s) => s.addNode);
  const nodes = useWorkflowStore((s) => s.nodes);
  const showToast = useWorkflowStore((s) => s.showToast);
  const upstreamText = useWorkflowStore((s) => s.getUpstreamText(id, 'text-in'));
  const connectedBaseImage = useWorkflowStore((s) =>
    s.getUpstreamImage(id, 'baseImage')
  );
  const connectedRefImage = useWorkflowStore((s) =>
    s.getUpstreamImage(id, 'referenceImage')
  );
  const refreshWallet = useAuthStore((s) => s.refreshWallet);

  const [assistantMode, setAssistantMode] = useState<'free' | 'architect'>(
    'architect'
  );
  const [enhanceStyle, setEnhanceStyle] = useState<string>('architect');
  const [detailLevel, setDetailLevel] = useState<string>('balanced');
  const [openPopover, setOpenPopover] = useState<'model' | 'settings' | null>(
    null
  );
  const closePopover = useCallback(() => setOpenPopover(null), []);
  const popoverRef = useDismiss<HTMLDivElement>(
    openPopover !== null,
    closePopover
  );
  const fileInputRef = useRef<HTMLInputElement>(null);

  const selectedModelKey = normalizeModelKey(data.model);
  const activeModel =
    PROMPT_MODELS.find((m) => m.key === selectedModelKey) ?? PROMPT_MODELS[0];

  const activeBaseImage = connectedBaseImage || data.baseImageUrl || null;
  const activeRefImage = connectedRefImage || data.referenceImageUrl || null;
  const running = data.status === 'running';

  // Single unified editor value: shows enhancedText if present, or local notes / upstreamText
  const localNotes = typeof data.notes === 'string' ? data.notes : '';
  const editorValue = data.enhancedText || localNotes || upstreamText || '';

  const handleUploadNextImage = async (files: FileList | null) => {
    if (!files?.length) return;
    for (const file of Array.from(files)) {
      if (!file.type.startsWith('image/')) {
        showToast('يرجى اختيار ملف صورة صالح (PNG, JPG, WebP)', 'error');
        continue;
      }
      try {
        const compressed = await compressImageToObjectUrl(file);
        const latest = useWorkflowStore
          .getState()
          .nodes.find((n) => n.id === id);
        const hasBase =
          Boolean(connectedBaseImage) ||
          Boolean(
            latest?.type === 'promptEnhancerNode' && latest.data.baseImageUrl
          );
        if (!hasBase) {
          updateNodeData(id, {
            baseImageUrl: compressed.objectUrl,
            errorMessage: null,
          });
        } else {
          updateNodeData(id, {
            referenceImageUrl: compressed.objectUrl,
            errorMessage: null,
          });
        }
      } catch {
        showToast('تعذر معالجة الصورة', 'error');
      }
    }
  };

  const handleEnhance = async () => {
    if (running) return;

    const rawText = (localNotes || upstreamText || data.enhancedText || '').trim();
    if (!rawText && !activeBaseImage && !activeRefImage) {
      showToast(
        'أدخل ملاحظاتك أو أرفق صورة مشروع / مرجع أولاً',
        'error'
      );
      return;
    }

    const modeHint =
      assistantMode === 'free'
        ? 'Free creative architectural writing'
        : `${ENHANCE_MODES.find((m) => m.id === enhanceStyle)?.label ?? 'Architect Render'} (${DETAIL_LEVELS.find((d) => d.id === detailLevel)?.label ?? 'Balanced'} detail)`;

    const combinedPrompt = rawText
      ? `[Mode: ${modeHint}] ${rawText}`
      : `[Mode: ${modeHint}]`;

    updateNodeData(id, {
      status: 'running',
      progress: 30,
      errorMessage: null,
    });

    try {
      const res = await fetch('/api/prompt', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          textPrompt: combinedPrompt,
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

  const handleExportAsText = (e: React.MouseEvent) => {
    e.stopPropagation();
    const content = editorValue.trim();
    if (!content) {
      showToast('لا يوجد نص لتصديره بعد', 'info');
      return;
    }
    const selfNode = nodes.find((n) => n.id === id);
    const pos = selfNode
      ? { x: selfNode.position.x + 440, y: selfNode.position.y }
      : { x: 460, y: 120 };
    const newId = addNode('textNode', pos);
    if (newId) {
      useWorkflowStore.getState().updateNodeData(newId, {
        label: 'Exported Prompt',
        text: content,
      });
    }
    navigator.clipboard?.writeText(content).catch(() => {});
    showToast('تم تصدير البرومبت كعقدة نصية ونسخه', 'success');
  };

  return (
    <div className="relative w-[380px]" dir="ltr">
      {selected && (
        <MediaNodeToolbar
          running={running}
          onRun={handleEnhance}
          onCopyPrompt={
            editorValue.trim()
              ? () => {
                  navigator.clipboard.writeText(editorValue).then(
                    () => showToast('تم نسخ البرومبت', 'success'),
                    () => showToast('تعذر النسخ', 'error')
                  );
                }
              : undefined
          }
          onDelete={() => deleteNode(id)}
          menuItems={[
            {
              label: 'مسح النص الناتج',
              disabled: !editorValue.trim(),
              onSelect: () =>
                updateNodeData(id, {
                  enhancedText: '',
                  notes: '',
                  status: 'idle',
                  progress: 0,
                }),
            },
            {
              label: 'مسح الصور المرفقة',
              disabled: !data.baseImageUrl && !data.referenceImageUrl,
              onSelect: () =>
                updateNodeData(id, {
                  baseImageUrl: null,
                  referenceImageUrl: null,
                }),
            },
          ]}
        />
      )}

      <MediaNodeTitle
        icon={<Sparkles className="w-3.5 h-3.5" />}
        value={data.label || 'Assistant #1'}
        onChange={(label) => updateNodeData(id, { label })}
      />

      <div
        className={`relative w-[380px] min-h-[340px] rounded-2xl border-2 bg-white dark:bg-[#1B1B1F] shadow-2xl transition-colors p-3.5 flex flex-col justify-between gap-3 ${
          selected ? 'border-[var(--af-accent)]' : 'border-[var(--af-border)]'
        }`}
      >
        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          multiple
          className="sr-only"
          onChange={(e) => {
            void handleUploadNextImage(e.target.files);
            e.target.value = '';
          }}
        />

        {/* Top Row: Mode Toggle + Circular + Image Thumbnails */}
        <div className="flex flex-wrap items-center gap-2">
          <div
            dir="rtl"
            className="inline-flex items-center rounded-full bg-zinc-100 dark:bg-[#141416] border border-zinc-200 dark:border-white/10 p-0.5 text-[11px]"
          >
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setAssistantMode('free');
              }}
              className={`px-2.5 py-1 rounded-full font-medium transition-colors cursor-pointer ${
                assistantMode === 'free'
                  ? 'bg-white dark:bg-[#27272D] text-zinc-900 dark:text-white shadow-sm'
                  : 'text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-200'
              }`}
            >
              كتابة حرة
            </button>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setAssistantMode('architect');
              }}
              className={`px-2.5 py-1 rounded-full font-medium transition-colors cursor-pointer ${
                assistantMode === 'architect'
                  ? 'bg-white dark:bg-[#27272D] text-zinc-900 dark:text-white shadow-sm'
                  : 'text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-200'
              }`}
            >
              تحسين معماري
            </button>
          </div>

          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              fileInputRef.current?.click();
            }}
            title="إضافة صورة مشروع أو مرجع"
            aria-label="إضافة صورة"
            className="nodrag w-9 h-9 rounded-full bg-zinc-100 dark:bg-white/10 border border-zinc-200 dark:border-white/10 text-zinc-700 dark:text-zinc-200 hover:bg-zinc-200 dark:hover:bg-white/20 flex items-center justify-center transition-colors cursor-pointer shrink-0"
          >
            <Plus className="w-4 h-4" />
          </button>

          {activeBaseImage && (
            <div className="relative group/thumb w-9 h-9 rounded-lg overflow-hidden border border-zinc-300 dark:border-white/20 shrink-0">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={activeBaseImage}
                alt="Base project"
                className="w-full h-full object-cover"
              />
              <span className="absolute bottom-0 inset-x-0 bg-black/75 text-[8px] text-center text-white leading-tight py-0.5">
                مشروع
              </span>
              {!connectedBaseImage && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    updateNodeData(id, { baseImageUrl: null });
                  }}
                  aria-label="إزالة صورة المشروع"
                  className="nodrag absolute top-0.5 right-0.5 w-3.5 h-3.5 rounded-full bg-black/80 text-white flex items-center justify-center opacity-0 group-hover/thumb:opacity-100 transition-opacity cursor-pointer"
                >
                  <X className="w-2.5 h-2.5" />
                </button>
              )}
            </div>
          )}

          {activeRefImage && (
            <div className="relative group/thumb w-9 h-9 rounded-lg overflow-hidden border border-zinc-300 dark:border-white/20 shrink-0">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={activeRefImage}
                alt="Style reference"
                className="w-full h-full object-cover"
              />
              <span className="absolute bottom-0 inset-x-0 bg-black/75 text-[8px] text-center text-amber-300 leading-tight py-0.5">
                مرجع
              </span>
              {!connectedRefImage && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    updateNodeData(id, { referenceImageUrl: null });
                  }}
                  aria-label="إزالة صورة المرجع"
                  className="nodrag absolute top-0.5 right-0.5 w-3.5 h-3.5 rounded-full bg-black/80 text-white flex items-center justify-center opacity-0 group-hover/thumb:opacity-100 transition-opacity cursor-pointer"
                >
                  <X className="w-2.5 h-2.5" />
                </button>
              )}
            </div>
          )}
        </div>

        {/* Middle: Wide Clean Textarea */}
        <textarea
          dir="auto"
          value={editorValue}
          onChange={(e) => {
            const val = e.target.value;
            if (data.enhancedText) {
              updateNodeData(id, { enhancedText: val });
            } else {
              updateNodeData(id, { notes: val });
            }
          }}
          placeholder="اكتب ملاحظاتك أو تعديلاتك المعمارية، أو أرفق صورة المشروع والمرجع لتحصل على برومبت إنجليزي جاهز للرندر..."
          className="nodrag nowheel arch-scroll flex-1 min-h-[165px] w-full bg-transparent text-sm leading-relaxed text-zinc-900 dark:text-zinc-100 placeholder:text-zinc-400 dark:placeholder:text-zinc-500 focus:outline-none resize-none select-text"
        />

        {data.errorMessage && (
          <div
            dir="rtl"
            className="flex items-start gap-1.5 rounded-xl bg-red-500/10 border border-red-500/30 px-2.5 py-2 text-[11px] text-red-400"
          >
            <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
            <span className="leading-snug">{data.errorMessage}</span>
          </div>
        )}

        {/* Bottom Control Row */}
        <div className="flex items-center justify-between gap-2 pt-1">
          <div className="flex items-center gap-1.5">
            {/* Model Capsule */}
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setOpenPopover((v) => (v === 'model' ? null : 'model'));
              }}
              className="nodrag inline-flex items-center gap-1.5 h-8 px-3 rounded-full bg-zinc-100 dark:bg-white/10 border border-zinc-200 dark:border-white/10 text-xs font-medium text-zinc-800 dark:text-zinc-100 hover:bg-zinc-200 dark:hover:bg-white/15 transition-colors cursor-pointer"
            >
              <span className="truncate max-w-[115px]">{activeModel.label}</span>
              <ChevronDown className="w-3 h-3 opacity-70 shrink-0" />
            </button>

            {/* Settings Button */}
            <button
              type="button"
              aria-label="إعدادات التحسين"
              onClick={(e) => {
                e.stopPropagation();
                setOpenPopover((v) => (v === 'settings' ? null : 'settings'));
              }}
              className="nodrag inline-flex items-center justify-center w-8 h-8 rounded-full bg-zinc-100 dark:bg-white/10 border border-zinc-200 dark:border-white/10 text-zinc-700 dark:text-zinc-200 hover:bg-zinc-200 dark:hover:bg-white/15 transition-colors cursor-pointer"
            >
              <Settings2 className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={handleExportAsText}
              className="nodrag inline-flex items-center h-8 px-3 rounded-full bg-zinc-100 dark:bg-white/10 border border-zinc-200 dark:border-white/10 text-[11px] font-medium text-zinc-700 dark:text-zinc-200 hover:bg-zinc-200 dark:hover:bg-white/15 transition-colors cursor-pointer"
            >
              Export as text
            </button>

            <button
              type="button"
              disabled={running}
              title={`تحسين (${activeModel.cost} نقطة)`}
              aria-label={`تحسين (${activeModel.cost} نقطة)`}
              onClick={(e) => {
                e.stopPropagation();
                void handleEnhance();
              }}
              className="nodrag w-9 h-9 rounded-full bg-[var(--af-accent)] text-[#111214] flex items-center justify-center shadow-lg hover:brightness-110 disabled:opacity-60 cursor-pointer shrink-0"
            >
              {running ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <ArrowUp className="w-4 h-4 stroke-[2.25]" />
              )}
            </button>
          </div>
        </div>

        {/* Popovers */}
        {openPopover && (
          <div
            ref={popoverRef}
            onClick={(e) => e.stopPropagation()}
            className="nodrag nowheel absolute bottom-14 left-3 z-50 rounded-2xl bg-[#1B1B1F] border border-[#2E2E36] shadow-2xl p-2 text-zinc-100"
          >
            {openPopover === 'model' && (
              <div className="w-52 space-y-1">
                {PROMPT_MODELS.map((m) => {
                  const active = m.key === selectedModelKey;
                  return (
                    <button
                      key={m.key}
                      type="button"
                      onClick={() => {
                        updateNodeData(id, {
                          model: m.key,
                          creditCost: m.cost,
                          errorMessage: null,
                        });
                        setOpenPopover(null);
                      }}
                      className={`w-full flex items-center justify-between px-2.5 py-2 rounded-xl text-xs transition-colors cursor-pointer ${
                        active
                          ? 'bg-white/15 text-white font-semibold'
                          : 'text-zinc-300 hover:bg-white/8 hover:text-white'
                      }`}
                    >
                      <span>{m.label}</span>
                      <span dir="rtl" className="text-[10px] text-[#FB923C]">
                        {m.cost} نقطة
                      </span>
                    </button>
                  );
                })}
              </div>
            )}

            {openPopover === 'settings' && (
              <div className="w-56 p-1.5 space-y-3">
                <div className="space-y-1">
                  <div className="text-[10px] font-bold uppercase tracking-wider text-zinc-400">
                    Enhancement Mode
                  </div>
                  <div className="space-y-0.5">
                    {ENHANCE_MODES.map((m) => (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => setEnhanceStyle(m.id)}
                        className={`w-full text-left px-2.5 py-1.5 rounded-lg text-xs transition-colors cursor-pointer ${
                          enhanceStyle === m.id
                            ? 'bg-white/15 text-white font-semibold'
                            : 'text-zinc-300 hover:bg-white/8'
                        }`}
                      >
                        {m.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-1 pt-2 border-t border-white/10">
                  <div className="text-[10px] font-bold uppercase tracking-wider text-zinc-400">
                    Detail Level
                  </div>
                  <div className="grid grid-cols-3 gap-1">
                    {DETAIL_LEVELS.map((d) => (
                      <button
                        key={d.id}
                        type="button"
                        onClick={() => setDetailLevel(d.id)}
                        className={`py-1 px-1.5 rounded-lg text-[10px] font-medium transition-colors cursor-pointer ${
                          detailLevel === d.id
                            ? 'bg-[#F97316] text-[#111214] font-bold'
                            : 'bg-white/5 text-zinc-300 hover:bg-white/10'
                        }`}
                      >
                        {d.label.split(' ')[0]}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {/* External Handles: Inputs on Bottom Edge, Output on Top Edge */}
        <TypedHandle
          id="text-in"
          type="target"
          portType="text"
          position={Position.Bottom}
          left="30%"
          label="Text"
          variant="orb"
          icon={<Type className="w-3.5 h-3.5" />}
        />
        <TypedHandle
          id="baseImage"
          type="target"
          portType="image"
          position={Position.Bottom}
          left="52%"
          label="Base"
          variant="orb"
          icon={<ImageIcon className="w-3.5 h-3.5" />}
        />
        <TypedHandle
          id="referenceImage"
          type="target"
          portType="image"
          position={Position.Bottom}
          left="72%"
          label="Style"
          variant="orb"
          icon={<ImageIcon className="w-3.5 h-3.5" />}
        />
        <TypedHandle
          id="text-out"
          type="source"
          portType="text"
          position={Position.Top}
          left="50%"
          label="Prompt"
          variant="orb"
          icon={<Type className="w-3.5 h-3.5" />}
        />
      </div>
    </div>
  );
}
