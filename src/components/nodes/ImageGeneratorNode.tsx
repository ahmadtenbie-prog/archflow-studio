'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Position, type NodeProps } from '@xyflow/react';
import {
  AlertCircle,
  ArrowUp,
  ChevronDown,
  Cpu,
  ImageIcon,
  Loader2,
  Minus,
  Plus,
  Settings2,
  Sparkles,
  Type,
  X,
} from 'lucide-react';
import type {
  AspectRatio,
  ImageGeneratorFlowNode,
  RenderResolution,
} from '@/types/workflow';
import type { PublicAiEngine } from '@/lib/ai/engines';
import { compressImageToObjectUrl } from '@/lib/imageCompression';
import { useServerCreditCost } from '@/lib/useServerCreditCost';
import { useWorkflowStore } from '@/store/workflowStore';
import {
  computeLiveRenderCost,
  resolveEngineBaseCost,
  useStudioHudStore,
} from '@/store/studioHudStore';
import { TypedHandle } from './TypedHandle';
import {
  AdvancedPopover,
  MediaNodeTitle,
  MediaNodeToolbar,
  POPOVER_INPUT,
  RefThumb,
  SliderField,
  downloadImage,
  useDismiss,
} from './media-card/MediaCardParts';
import {
  AspectRatioPickerPopover,
  EnginePickerPopover,
  ResolutionPickerPopover,
} from './media-card/GeneratorPopovers';

const RESOLUTION_LONG_SIDE: Record<RenderResolution, number> = {
  '1K': 1264,
  '2K': 2528,
  '4K': 5056,
};

// Display fallback only; the authoritative value comes from GET /api/generate (billingGuard).
const IMAGE_GENERATE_CREDITS = 7;
const MAX_REFS = 10;
const MAX_BATCH = 4;

function ratioDims(ratio: AspectRatio) {
  const parts = String(ratio).split(':').map(Number);
  if (parts.length === 2 && parts[0] > 0 && parts[1] > 0) {
    return { value: ratio, w: parts[0], h: parts[1] };
  }
  return { value: '3:2' as AspectRatio, w: 3, h: 2 };
}

function outputDimensions(ratio: AspectRatio, resolution: RenderResolution) {
  const { w, h } = ratioDims(ratio);
  const long = RESOLUTION_LONG_SIDE[resolution];
  const short = Math.round((long * Math.min(w, h)) / Math.max(w, h) / 16) * 16;
  return w >= h ? `${long} × ${short}` : `${short} × ${long}`;
}

export function ImageGeneratorNode({ id, data, selected }: NodeProps<ImageGeneratorFlowNode>) {
  const updateNodeData = useWorkflowStore((s) => s.updateNodeData);
  const deleteNode = useWorkflowStore((s) => s.deleteNode);
  const deleteEdge = useWorkflowStore((s) => s.deleteEdge);
  const nodes = useWorkflowStore((s) => s.nodes);
  const edges = useWorkflowStore((s) => s.edges);
  const setLightboxImage = useWorkflowStore((s) => s.setLightboxImage);
  const showToast = useWorkflowStore((s) => s.showToast);
  const apiSettings = useWorkflowStore((s) => s.apiSettings);
  const upstreamText = useWorkflowStore((s) => s.getUpstreamText(id, 'text-in'));
  const hudCreditsBalance = useStudioHudStore((s) => s.creditsBalance);
  const hudEngines = useStudioHudStore((s) => s.engines);
  const hudMultipliers = useStudioHudStore((s) => s.resolutionMultipliers);
  const hudPromptUsed = useStudioHudStore((s) => s.promptExtractorUsed);
  const hudPromptLimit = useStudioHudStore((s) => s.promptExtractorLimit);
  const syncCreditsBalance = useStudioHudStore((s) => s.syncCreditsBalance);
  const syncPromptExtractorUsage = useStudioHudStore(
    (s) => s.syncPromptExtractorUsage
  );
  const triggerInsufficientCreditsToast = useStudioHudStore(
    (s) => s.triggerInsufficientCreditsToast
  );
  const triggerAutoRefundToast = useStudioHudStore(
    (s) => s.triggerAutoRefundToast
  );
  const { cost: unitCost } = useServerCreditCost('/api/generate', IMAGE_GENERATE_CREDITS);

  const [dynamicEngines, setDynamicEngines] = useState<PublicAiEngine[]>([]);
  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const res = await fetch('/api/engines', { cache: 'no-store' });
        if (!res.ok) return;
        const json = (await res.json()) as { ok?: boolean; engines?: PublicAiEngine[] };
        if (active && json.ok && Array.isArray(json.engines)) {
          setDynamicEngines(json.engines);
        }
      } catch {
        // fallback to built-in engines
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  const [openPopover, setOpenPopover] = useState<
    'engine' | 'ratio' | 'resolution' | 'advanced' | null
  >(null);
  const [visionOpen, setVisionOpen] = useState(false);
  const [visionInstruction, setVisionInstruction] = useState('');
  const [visionLoading, setVisionLoading] = useState(false);
  const closePopover = useCallback(() => setOpenPopover(null), []);
  const popoverRef = useDismiss<HTMLDivElement>(openPopover !== null, closePopover);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const promptTextareaRef = useRef<HTMLTextAreaElement>(null);
  const visionInputRef = useRef<HTMLInputElement>(null);

  const aspectRatio: AspectRatio = data.aspectRatio ?? '3:2';
  const resolution: RenderResolution = data.resolution ?? '1K';
  const batchCount = Math.min(MAX_BATCH, Math.max(1, data.batchCount ?? 1));
  const localRefs = useMemo(() => data.referenceImages ?? [], [data.referenceImages]);
  const promptValue = data.prompt ?? upstreamText ?? '';
  const followsUpstream = data.prompt == null && !!upstreamText;
  const running = data.status === 'running';
  const baseEngineCredits = resolveEngineBaseCost(
    data.engineName || data.model,
    data.engineCost,
    hudEngines
  );
  const effectiveUnitCost = computeLiveRenderCost({
    baseCost: baseEngineCredits,
    batchCount: 1,
    resolution,
    multipliers: hudMultipliers,
  });
  // Exact sum deducted across sequential single-image requests (preserves per-image partial refunds)
  const totalCost = batchCount * effectiveUnitCost;
  const remainingImagesCount = Math.floor(
    Math.max(0, hudCreditsBalance) / Math.max(1, effectiveUnitCost)
  );
  const hasEnoughCredits = hudCreditsBalance >= totalCost;
  const remainingPromptUses = Math.max(0, hudPromptLimit - hudPromptUsed);
  const dailyPromptLimit = hudPromptLimit;
  const { w: ratioW, h: ratioH } = ratioDims(aspectRatio);

  const allImageItems = useMemo(() => {
    const items: Array<{
      key: string;
      src: string;
      linked: boolean;
      edgeId?: string;
      localIndex?: number;
      tag: string;
    }> = [];

    const incomingEdges = edges.filter(
      (e) => e.target === id && e.targetHandle === 'image-ref-in'
    );
    for (const edge of incomingEdges) {
      const srcNode = nodes.find((n) => n.id === edge.source);
      if (!srcNode) continue;
      let url: string | null = null;
      if (srcNode.type === 'mediaUploadNode') {
        url = srcNode.data.imageUrl || null;
      } else if (
        srcNode.type === 'imageGeneratorNode' ||
        srcNode.type === 'imageUpscalerNode'
      ) {
        url = srcNode.data.outputUrl || null;
      }
      if (url && items.length < MAX_REFS) {
        items.push({
          key: `edge-${edge.id}`,
          src: url,
          linked: true,
          edgeId: edge.id,
          tag: `Image ${items.length + 1}`,
        });
      }
    }

    localRefs.forEach((src, localIndex) => {
      if (src && items.length < MAX_REFS) {
        items.push({
          key: `local-${localIndex}-${src.slice(-16)}`,
          src,
          linked: false,
          localIndex,
          tag: `Image ${items.length + 1}`,
        });
      }
    });

    return items;
  }, [edges, nodes, id, localRefs]);

  const allImages = useMemo(() => allImageItems.map((item) => item.src), [allImageItems]);

  const insertImageTag = (tag: string) => {
    if (visionOpen) {
      const input = visionInputRef.current;
      const start = input?.selectionStart ?? visionInstruction.length;
      const end = input?.selectionEnd ?? visionInstruction.length;
      const before = visionInstruction.slice(0, start);
      const after = visionInstruction.slice(end);
      const spacerBefore = before.length > 0 && !/\s$/.test(before) ? ' ' : '';
      const spacerAfter = after.length > 0 && !/^\s/.test(after) ? ' ' : '';
      const nextVal = `${before}${spacerBefore}${tag}${spacerAfter}${after}`;
      setVisionInstruction(nextVal);
      requestAnimationFrame(() => {
        if (input) {
          const pos = start + spacerBefore.length + tag.length + spacerAfter.length;
          input.focus();
          input.setSelectionRange(pos, pos);
        }
      });
      return;
    }

    const textarea = promptTextareaRef.current;
    const start = textarea?.selectionStart ?? promptValue.length;
    const end = textarea?.selectionEnd ?? promptValue.length;
    const before = promptValue.slice(0, start);
    const after = promptValue.slice(end);
    const spacerBefore = before.length > 0 && !/\s$/.test(before) ? ' ' : '';
    const spacerAfter = after.length > 0 && !/^\s/.test(after) ? ' ' : '';
    const nextVal = `${before}${spacerBefore}${tag}${spacerAfter}${after}`;
    updateNodeData(id, { prompt: nextVal });
    requestAnimationFrame(() => {
      if (textarea) {
        const pos = start + spacerBefore.length + tag.length + spacerAfter.length;
        textarea.focus();
        textarea.setSelectionRange(pos, pos);
      }
    });
  };

  const openLightbox = () => {
    if (!data.outputUrl) return;
    setLightboxImage({ url: data.outputUrl, title: `${data.engineName || data.model} • ${aspectRatio} Architectural Render` });
  };

  const handleAddReference = async (files: FileList | null) => {
    if (!files?.length) return;
    const room = MAX_REFS - allImages.length;
    if (room <= 0) {
      showToast(`الحد الأقصى ${MAX_REFS} صور مرجعية`, 'error');
      return;
    }
    try {
      const results = await Promise.all(
        Array.from(files)
          .filter((f) => f.type.startsWith('image/'))
          .slice(0, room)
          .map((f) => compressImageToObjectUrl(f))
      );
      updateNodeData(id, { referenceImages: [...localRefs, ...results.map((r) => r.objectUrl)] });
    } catch {
      showToast('تعذر قراءة الصورة المرجعية', 'error');
    }
  };

  const handleGenerateVisionPrompt = async () => {
    if (allImages.length === 0) {
      showToast('يرجى إرفاق صورة أو توصيلها بالعقدة أولاً', 'info');
      return;
    }
    if (visionLoading) return;
    setVisionLoading(true);
    try {
      const res = await fetch('/api/vision-prompt', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          imageUrl: allImages[0],
          imageUrls: allImages,
          userInstruction: visionInstruction.trim(),
        }),
      });
      const json = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        prompt?: string;
        error?: string;
        errorCode?: string;
        creditsUsed?: number;
        usedToday?: number;
        dailyLimit?: number;
        remainingToday?: number;
      };
      if (typeof json.usedToday === 'number') {
        syncPromptExtractorUsage(json.usedToday, json.dailyLimit);
      } else if (typeof json.remainingToday === 'number') {
        const limit = json.dailyLimit ?? dailyPromptLimit;
        syncPromptExtractorUsage(Math.max(0, limit - json.remainingToday), limit);
      }
      if (!res.ok || !json.ok || !json.prompt) {
        showToast(json.error || 'تعذر توليد البرومبت من الصورة', 'error');
        return;
      }
      updateNodeData(id, { prompt: json.prompt });
      setVisionOpen(false);
      setVisionInstruction('');
      showToast('تم كتابة البرومبت المعماري بنجاح', 'success');
    } catch {
      showToast('تعذر الاتصال بالخادم لتوليد البرومبت', 'error');
    } finally {
      setVisionLoading(false);
    }
  };

  const requestOne = async (prompt: string, imageUrls: string[], seed: number | undefined) => {
    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    if (apiSettings.runninghubKey.trim()) headers['x-runninghub-key'] = apiSettings.runninghubKey.trim();
    if (apiSettings.runninghubBaseUrl.trim()) headers['x-runninghub-base-url'] = apiSettings.runninghubBaseUrl.trim();

    const res = await fetch('/api/generate', {
      method: 'POST',
      headers,
      body: JSON.stringify({
        prompt,
        aspectRatio,
        model: data.model,
        engineId: data.engineId || undefined,
        refImageUrl: imageUrls[0] ?? null,
        imageUrls,
        resolution,
        batchCount: 1,
        structureStrength: data.structureStrength,
        styleAdherence: data.styleAdherence,
        seed,
        workflowId: data.workflowId?.trim() || apiSettings.runninghubDefaultWorkflowId.trim() || undefined,
      }),
    });
    const json = (await res.json().catch(() => ({}))) as {
      ok?: boolean;
      imageUrl?: string;
      creditsUsed?: number;
      remainingCredits?: number;
      balance?: number;
      error?: string;
      errorCode?: string;
      refunded?: boolean;
      creditsRestored?: number;
    };

    if (typeof json.remainingCredits === 'number') {
      syncCreditsBalance(json.remainingCredits);
    } else if (typeof json.balance === 'number') {
      syncCreditsBalance(json.balance);
    }

    if (res.status === 402 || json.errorCode === 'INSUFFICIENT_CREDITS') {
      triggerInsufficientCreditsToast();
      throw new Error(json.error || 'رصيدك غير كافٍ لهذه العملية');
    }

    if (!res.ok || !json.ok || !json.imageUrl) {
      if (json.refunded) {
        triggerAutoRefundToast(json.creditsRestored ?? effectiveUnitCost);
      }
      const base = json.error || 'تعذر توليد الصورة';
      throw new Error(
        json.refunded
          ? `${base} — تم استرجاع ${json.creditsRestored ?? effectiveUnitCost} كريديت تلقائياً`
          : base
      );
    }
    return { imageUrl: json.imageUrl, creditsUsed: json.creditsUsed ?? effectiveUnitCost };
  };

  const handleGenerate = async () => {
    if (running) return;
    const prompt = promptValue.trim();
    if (!prompt && allImages.length === 0) {
      const msg = 'اكتب برومبت أو أضف صورة مرجعية أولاً';
      updateNodeData(id, { errorMessage: msg });
      showToast(msg, 'error');
      return;
    }

    let seed: number | undefined;
    if (data.seedLocked) {
      seed = data.seed ?? Math.floor(Math.random() * 2_147_483_647);
      if (data.seed == null) updateNodeData(id, { seed });
    }

    updateNodeData(id, { status: 'running', progress: 8, errorMessage: null });
    let pct = 8;
    const timer = setInterval(() => {
      pct = Math.min(92, pct + 3);
      updateNodeData(id, { progress: pct });
    }, 800);

    const outputs: string[] = [];
    let creditsUsed = 0;
    try {
      for (let i = 0; i < batchCount; i++) {
        const result = await requestOne(prompt, allImages, seed === undefined ? undefined : seed + i);
        outputs.push(result.imageUrl);
        creditsUsed += result.creditsUsed;
        updateNodeData(id, { outputUrl: result.imageUrl, outputUrls: [...outputs] });
      }
      updateNodeData(id, { status: 'completed', progress: 100, creditCost: creditsUsed, errorMessage: null });
      showToast(batchCount > 1 ? `تم توليد ${outputs.length} صور بنجاح` : 'تم توليد الصورة المعمارية بنجاح', 'success');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'فشل توليد الصورة — تم استرجاع الكريديت';
      updateNodeData(id, {
        status: outputs.length ? 'completed' : 'error',
        progress: outputs.length ? 100 : 0,
        errorMessage: msg,
      });
      showToast(msg, 'error');
    } finally {
      clearInterval(timer);
    }
  };

  return (
    <div className="relative w-[520px] max-w-[560px]" dir="ltr">
      {selected && (
        <MediaNodeToolbar
          running={running}
          onRun={handleGenerate}
          onPreview={data.outputUrl ? openLightbox : undefined}
          onCopyPrompt={
            promptValue.trim()
              ? () => {
                  navigator.clipboard.writeText(promptValue).then(
                    () => showToast('تم نسخ البرومبت', 'success'),
                    () => showToast('تعذر النسخ', 'error')
                  );
                }
              : undefined
          }
          onDownload={data.outputUrl ? () => downloadImage(data.outputUrl!, `archflow-render-${id}.png`) : undefined}
          onDelete={() => deleteNode(id)}
          menuItems={[
            {
              label: 'مسح الصورة الناتجة',
              disabled: !data.outputUrl,
              onSelect: () => updateNodeData(id, { outputUrl: null, outputUrls: [], status: 'idle', progress: 0 }),
            },
            {
              label: 'إعادة ربط البرومبت بالعقدة السابقة',
              disabled: data.prompt == null,
              onSelect: () => updateNodeData(id, { prompt: null }),
            },
            {
              label: 'مسح الصور المرجعية',
              disabled: localRefs.length === 0,
              onSelect: () => updateNodeData(id, { referenceImages: [] }),
            },
          ]}
        />
      )}

      <MediaNodeTitle
        icon={<Cpu className="w-3.5 h-3.5 text-[#38BDF8]" />}
        value={data.label || 'توليد صورة معمارية'}
        onChange={(label) => updateNodeData(id, { label })}
      />

      <div
        className={`relative w-full rounded-xl border bg-[#151A22] shadow-[0_16px_42px_rgba(0,0,0,0.5)] transition-colors ${
          selected ? 'border-[#38BDF8] ring-1 ring-[#38BDF8]/30' : 'border-[#262E3B]'
        }`}
      >
        <div className="w-full overflow-hidden rounded-[11px]">
          {/* Compact Node Header Bar */}
          <div className="flex items-center justify-between gap-2 px-3 py-2 bg-[#11161E] border-b border-[#262E3B]">
            <div className="flex items-center gap-2 min-w-0">
              <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[#F1F5F9] truncate">
                <Cpu className="w-3.5 h-3.5 text-[#38BDF8] shrink-0" />
                <span className="truncate">{data.engineName || data.model}</span>
              </span>
              <span className="px-1.5 py-0.5 rounded bg-[#0D1015] border border-[#262E3B] font-mono text-[10px] text-[#94A3B8] tabular-nums shrink-0">
                {outputDimensions(aspectRatio, resolution)}
              </span>
            </div>

            <span
              dir="rtl"
              role="status"
              className={`px-2 py-0.5 rounded-full text-[10px] font-semibold border shrink-0 ${
                data.status === 'running'
                  ? 'bg-[#38BDF8]/15 border-[#38BDF8]/40 text-[#38BDF8]'
                  : data.status === 'completed'
                  ? 'bg-[#10B981]/15 border-[#10B981]/40 text-[#10B981]'
                  : data.status === 'error'
                  ? 'bg-rose-500/15 border-rose-500/40 text-rose-300'
                  : 'bg-[#0D1015] border-[#262E3B] text-[#94A3B8]'
              }`}
            >
              {data.status === 'running'
                ? `جاري التوليد ${Math.round(data.progress)}%`
                : data.status === 'completed'
                ? 'مكتمل'
                : data.status === 'error'
                ? 'خطأ'
                : 'جاهز'}
            </span>
          </div>

          {/* Unobstructed Live Preview Frame */}
          <div
            className="relative w-full bg-[#0D1015] overflow-hidden"
            style={{ aspectRatio: `${ratioW} / ${ratioH}`, minHeight: 210, maxHeight: 300 }}
            onDoubleClick={(e) => {
              e.stopPropagation();
              openLightbox();
            }}
          >
            {data.outputUrl ? (
              /* eslint-disable-next-line @next/next/no-img-element */
              <img
                src={data.outputUrl}
                alt="Generated architectural render"
                className="w-full h-full object-contain bg-[#0D1015] cursor-zoom-in"
              />
            ) : (
              <div
                className="absolute inset-0 bg-[#0D1015] flex flex-col items-center justify-center text-[#94A3B8] select-none px-4 text-center"
                style={{
                  backgroundImage:
                    'radial-gradient(circle, #1E2633 1px, transparent 1px)',
                  backgroundSize: '18px 18px',
                }}
              >
                <div className="w-10 h-10 rounded-xl bg-[#151A22] border border-[#262E3B] flex items-center justify-center mb-2.5 text-[#38BDF8]/80">
                  <ImageIcon className="w-5 h-5" />
                </div>
                <span className="text-xs font-medium text-[#F1F5F9]" dir="rtl">
                  أضف برومبت أو صورة مرجعية واضغط توليد
                </span>
                <span className="text-[10px] text-[#94A3B8] mt-0.5" dir="rtl">
                  ستظهر نتيجة الرندر هنا بالحجم الكامل بدون تداخل مع عناصر التحكم
                </span>
              </div>
            )}

            {running && (
              <div
                className="absolute inset-0 bg-[#0D1015]/70 backdrop-blur-[2px] flex flex-col items-center justify-center gap-2"
                aria-hidden="true"
              >
                <Loader2 className="w-7 h-7 text-[#38BDF8] animate-spin" />
                <span dir="rtl" className="text-[11px] font-semibold text-[#F1F5F9]">
                  جاري الرندر... {Math.round(data.progress)}%
                </span>
              </div>
            )}

            {(data.outputUrls?.length ?? 0) > 1 && (
              <div className="absolute bottom-2.5 left-1/2 -translate-x-1/2 flex items-center gap-1.5 px-2 py-1 rounded-full bg-[#151A22]/85 backdrop-blur-md border border-[#262E3B]">
                {data.outputUrls!.map((url, i) => (
                  <button
                    key={url}
                    type="button"
                    aria-label={`عرض النسخة ${i + 1}`}
                    onClick={(e) => {
                      e.stopPropagation();
                      updateNodeData(id, { outputUrl: url });
                    }}
                    className={`nodrag w-2 h-2 rounded-full cursor-pointer transition-colors ${
                      url === data.outputUrl ? 'bg-[#38BDF8]' : 'bg-[#94A3B8]/40 hover:bg-[#94A3B8]'
                    }`}
                  />
                ))}
              </div>
            )}
          </div>

          {/* Dedicated Zero-Scroll Control Panel */}
          <div className="p-3 bg-[#151A22] border-t border-[#262E3B] flex flex-col gap-2.5">
            {/* Row 1: Multi-Image References + Vision Prompt Extractor + Daily Quota */}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  aria-label="إضافة صورة مرجعية"
                  title="إضافة صورة مرجعية"
                  onClick={(e) => {
                    e.stopPropagation();
                    fileInputRef.current?.click();
                  }}
                  className="nodrag w-9 h-9 shrink-0 rounded-lg bg-[#0D1015] border border-[#262E3B] text-[#94A3B8] flex items-center justify-center hover:border-[#38BDF8]/60 hover:text-[#38BDF8] transition-colors cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                </button>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  multiple
                  className="sr-only"
                  tabIndex={-1}
                  aria-hidden="true"
                  onChange={(e) => {
                    void handleAddReference(e.target.files);
                    e.target.value = '';
                  }}
                />
                {allImageItems.map((item) => (
                  <RefThumb
                    key={item.key}
                    src={item.src}
                    alt={item.tag}
                    badge={item.tag}
                    linked={item.linked}
                    onClick={() => insertImageTag(item.tag)}
                    onRemove={() => {
                      if (item.linked && item.edgeId) {
                        deleteEdge(item.edgeId);
                      } else if (typeof item.localIndex === 'number') {
                        updateNodeData(id, {
                          referenceImages: localRefs.filter((_, j) => j !== item.localIndex),
                        });
                      }
                    }}
                  />
                ))}
              </div>

              <div className="flex items-center gap-1.5 flex-wrap">
                <button
                  type="button"
                  dir="rtl"
                  onClick={(e) => {
                    e.stopPropagation();
                    if (allImages.length === 0) {
                      showToast('يرجى إرفاق صورة أو توصيلها بالعقدة أولاً', 'info');
                      return;
                    }
                    setVisionOpen((v) => !v);
                  }}
                  className="nodrag inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#0D1015] hover:bg-[#1D2532] border border-[#262E3B] hover:border-[#38BDF8]/50 text-[11px] font-medium text-[#F1F5F9] transition-colors cursor-pointer"
                >
                  <Sparkles className="w-3 h-3 text-[#38BDF8]" />
                  <span>استخراج برومبت من الصورة</span>
                </button>

                <div className="relative group/quota inline-flex">
                  <span
                    dir="rtl"
                    title="يتجدد الرصيد المجاني تلقائياً يومياً الساعة 12:00 منتصف الليل بتوقيت دمشق (Asia/Damascus)"
                    className={`px-2 py-0.5 rounded-md bg-[#0D1015] border text-[10px] font-medium inline-flex items-center gap-1 cursor-help ${
                      remainingPromptUses === 0
                        ? 'border-rose-500/40 text-rose-300'
                        : remainingPromptUses <= 3
                          ? 'border-amber-500/40 text-amber-300'
                          : 'border-[#10B981]/35 text-[#10B981]'
                    }`}
                  >
                    <span>متبقي</span>
                    <span dir="ltr" className="font-mono font-bold tabular-nums">
                      {remainingPromptUses}/{dailyPromptLimit}
                    </span>
                    <span>محاولة مجانية اليوم</span>
                  </span>
                  <div
                    dir="rtl"
                    role="tooltip"
                    className="pointer-events-none opacity-0 group-hover/quota:opacity-100 transition-opacity absolute bottom-full right-0 mb-1.5 w-56 rounded-xl bg-[#151A22] border border-[#262E3B] px-2.5 py-2 text-[10px] leading-relaxed text-[#F1F5F9] shadow-2xl z-50"
                  >
                    يتجدد الرصيد المجاني لمستخرج البرومبت يومياً الساعة{' '}
                    <span dir="ltr" className="font-mono text-[#38BDF8]">
                      12:00 AM
                    </span>{' '}
                    بتوقيت دمشق (
                    <span dir="ltr" className="font-mono text-[#94A3B8]">
                      Asia/Damascus
                    </span>
                    ).
                  </div>
                </div>
              </div>
            </div>

            {visionOpen && (
              <div
                dir="rtl"
                onClick={(e) => e.stopPropagation()}
                className="nodrag nowheel rounded-xl bg-[#0D1015] border border-[#262E3B] p-2.5 flex flex-col gap-2"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[10px] font-semibold text-[#94A3B8]">
                    اكتب بالعربي ماذا تريد من الصور (انقر على Image 1/2 لإدراجها):
                  </span>
                  <button
                    type="button"
                    aria-label="إغلاق"
                    onClick={() => setVisionOpen(false)}
                    className="p-0.5 rounded-full text-[#94A3B8] hover:text-[#F1F5F9] cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
                <div className="flex items-center gap-1.5">
                  <input
                    ref={visionInputRef}
                    type="text"
                    value={visionInstruction}
                    onChange={(e) => setVisionInstruction(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        void handleGenerateVisionPrompt();
                      }
                    }}
                    placeholder="مثال: حافظ على كتلة Image 1 وطبق خامات Image 2..."
                    className="flex-1 min-w-0 px-2.5 py-1.5 rounded-lg bg-[#151A22] border border-[#262E3B] text-xs text-[#F1F5F9] placeholder:text-[#64748B] focus:outline-none focus:border-[#38BDF8]"
                  />
                  <button
                    type="button"
                    disabled={visionLoading}
                    onClick={() => void handleGenerateVisionPrompt()}
                    className="shrink-0 inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#38BDF8] hover:bg-[#7DD3FC] text-[#0D1015] text-[11px] font-bold disabled:opacity-60 cursor-pointer transition-colors"
                  >
                    {visionLoading ? (
                      <Loader2 className="w-3 h-3 animate-spin" />
                    ) : (
                      <Sparkles className="w-3 h-3" />
                    )}
                    <span>توليد البرومبت</span>
                  </button>
                </div>
              </div>
            )}

            {/* Row 2: Inset Prompt Box */}
            <div className="space-y-1">
              <div className="flex items-center justify-between gap-2">
                <label htmlFor={`prompt-${id}`} className="text-[10px] font-medium text-[#94A3B8]" dir="rtl">
                  وصف المشهد المعماري (Prompt)
                </label>
                <div className="flex items-center gap-2">
                  {followsUpstream && (
                    <span className="text-[10px] text-[#38BDF8]" dir="rtl">
                      متصل بعقدة نصية
                    </span>
                  )}
                  {data.engineDefaultPrompt &&
                    promptValue.trim() !== data.engineDefaultPrompt.trim() && (
                      <button
                        type="button"
                        dir="rtl"
                        onClick={(e) => {
                          e.stopPropagation();
                          updateNodeData(id, { prompt: data.engineDefaultPrompt });
                        }}
                        className="nodrag inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#0D1015] hover:bg-[#1D2532] border border-[#262E3B] text-[10px] font-medium text-[#38BDF8] cursor-pointer"
                      >
                        <span>إدراج البرومبت المقترح</span>
                      </button>
                    )}
                </div>
              </div>
              <textarea
                ref={promptTextareaRef}
                id={`prompt-${id}`}
                dir="auto"
                rows={2}
                value={promptValue}
                onChange={(e) => updateNodeData(id, { prompt: e.target.value })}
                placeholder="صف المشهد المعماري الذي تريد توليده..."
                className="nodrag nowheel w-full resize-none rounded-lg bg-[#0D1015] border border-[#262E3B] focus:border-[#38BDF8] px-2.5 py-2 text-xs leading-relaxed text-[#F1F5F9] placeholder:text-[#64748B] focus:outline-none transition-colors"
              />
            </div>

            {/* Row 3: Generation Parameters + Primary Sky-Cyan Generate CTA */}
            <div className="flex items-center justify-between gap-2 pt-0.5">
              <div className="flex flex-1 flex-wrap items-center gap-1.5 min-w-0">
                {/* Batch Stepper */}
                <div
                  className="nodrag nowheel inline-flex items-center gap-0.5 h-8 px-1 rounded-lg bg-[#0D1015] border border-[#262E3B] text-[#F1F5F9] text-xs"
                  role="group"
                  aria-label="عدد النسخ"
                >
                  <button
                    type="button"
                    aria-label="تقليل عدد النسخ"
                    disabled={batchCount <= 1}
                    onClick={() => updateNodeData(id, { batchCount: batchCount - 1 })}
                    className="w-6 h-6 rounded-md flex items-center justify-center text-[#94A3B8] hover:bg-[#1D2532] hover:text-[#F1F5F9] disabled:opacity-40 cursor-pointer"
                  >
                    <Minus className="w-3 h-3" />
                  </button>
                  <span className="tabular-nums font-mono text-[11px] w-5 text-center">x{batchCount}</span>
                  <button
                    type="button"
                    aria-label="زيادة عدد النسخ"
                    disabled={batchCount >= MAX_BATCH}
                    onClick={() => updateNodeData(id, { batchCount: batchCount + 1 })}
                    className="w-6 h-6 rounded-md flex items-center justify-center text-[#94A3B8] hover:bg-[#1D2532] hover:text-[#F1F5F9] disabled:opacity-40 cursor-pointer"
                  >
                    <Plus className="w-3 h-3" />
                  </button>
                </div>

                {/* Engine Picker Trigger */}
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setOpenPopover((v) => (v === 'engine' ? null : 'engine'));
                  }}
                  className="nodrag nowheel inline-flex items-center gap-1.5 h-8 px-2.5 rounded-lg bg-[#0D1015] border border-[#262E3B] hover:border-[#38BDF8]/50 text-[#F1F5F9] text-xs max-w-[140px] transition-colors cursor-pointer"
                >
                  <span className="truncate font-medium">{data.engineName || data.model}</span>
                  <ChevronDown className="w-3 h-3 shrink-0 text-[#94A3B8]" />
                </button>

                {/* Aspect Ratio Trigger */}
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setOpenPopover((v) => (v === 'ratio' ? null : 'ratio'));
                  }}
                  className="nodrag nowheel inline-flex items-center gap-1 h-8 px-2.5 rounded-lg bg-[#0D1015] border border-[#262E3B] hover:border-[#38BDF8]/50 text-[#F1F5F9] text-xs transition-colors cursor-pointer"
                >
                  <span className="font-mono text-[11px]">{aspectRatio}</span>
                  <ChevronDown className="w-3 h-3 shrink-0 text-[#94A3B8]" />
                </button>

                {/* Resolution Trigger */}
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setOpenPopover((v) => (v === 'resolution' ? null : 'resolution'));
                  }}
                  className="nodrag nowheel inline-flex items-center gap-1 h-8 px-2.5 rounded-lg bg-[#0D1015] border border-[#262E3B] hover:border-[#38BDF8]/50 text-[#F1F5F9] text-xs transition-colors cursor-pointer"
                >
                  <span className="font-mono text-[11px]">{resolution}</span>
                  <ChevronDown className="w-3 h-3 shrink-0 text-[#94A3B8]" />
                </button>

                {/* Advanced Settings Button */}
                <button
                  type="button"
                  aria-label="الإعدادات المتقدمة"
                  aria-expanded={openPopover === 'advanced'}
                  title="الإعدادات المتقدمة"
                  onClick={(e) => {
                    e.stopPropagation();
                    setOpenPopover((v) => (v === 'advanced' ? null : 'advanced'));
                  }}
                  className="nodrag nowheel inline-flex items-center justify-center w-8 h-8 rounded-lg bg-[#0D1015] border border-[#262E3B] hover:border-[#38BDF8]/50 text-[#94A3B8] hover:text-[#F1F5F9] transition-colors cursor-pointer"
                >
                  <Settings2 className="w-3.5 h-3.5" />
                </button>
              </div>

              {/* Primary Sky-Cyan Generate CTA */}
              <button
                type="button"
                dir="rtl"
                aria-label={`توليد (${totalCost} كريديت)`}
                title={`توليد (${totalCost} كريديت)`}
                disabled={running}
                onClick={(e) => {
                  e.stopPropagation();
                  void handleGenerate();
                }}
                className="nodrag shrink-0 h-8 px-3.5 rounded-lg bg-[#38BDF8] hover:bg-[#7DD3FC] text-[#0D1015] font-bold text-xs flex items-center justify-center gap-1.5 shadow-md shadow-sky-500/20 disabled:opacity-60 cursor-pointer whitespace-nowrap transition-colors"
              >
                {running ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <ArrowUp className="w-3.5 h-3.5 stroke-[2.5]" />
                )}
                <span>توليد • {totalCost} كريديت</span>
              </button>
            </div>

            {/* Row 4: Live Balance Coverage Footer */}
            <div className="flex items-center justify-between gap-2 pt-1 border-t border-[#262E3B]/70">
              {hasEnoughCredits ? (
                <span
                  dir="rtl"
                  className="text-[10px] font-medium text-[#10B981] inline-flex items-center gap-1 whitespace-nowrap"
                >
                  <span>التكلفة:</span>
                  <span dir="ltr" className="font-mono font-bold tabular-nums">
                    {totalCost}
                  </span>
                  <span>كريديت • رصيدك يكفي</span>
                  <span dir="ltr" className="font-mono font-bold tabular-nums">
                    {remainingImagesCount}
                  </span>
                  <span>صور</span>
                </span>
              ) : (
                <button
                  type="button"
                  dir="rtl"
                  onClick={(e) => {
                    e.stopPropagation();
                    triggerInsufficientCreditsToast();
                  }}
                  className="nodrag text-[10px] font-semibold text-rose-300 hover:text-rose-200 inline-flex items-center gap-1 whitespace-nowrap cursor-pointer"
                >
                  <span>التكلفة:</span>
                  <span dir="ltr" className="font-mono font-bold tabular-nums">
                    {totalCost}
                  </span>
                  <span>كريديت • رصيدك غير كافٍ — اضغط للشحن</span>
                </button>
              )}
              <span className="text-[10px] font-mono text-[#64748B]">
                {allImageItems.length > 0 ? `${allImageItems.length} ref` : 'text-to-image'}
              </span>
            </div>
          </div>
        </div>

        {/* Popovers anchored cleanly outside overflow-hidden */}
        {openPopover && (
          <div ref={popoverRef} className="absolute bottom-14 left-3 right-3 z-50 pointer-events-auto">
            {openPopover === 'engine' && (
              <EnginePickerPopover
                selectedModel={data.model}
                selectedEngineId={data.engineId}
                dynamicEngines={dynamicEngines}
                unitCost={unitCost}
                userCredits={hudCreditsBalance}
                batchCount={batchCount}
                onSelect={(model, engineId, creditCost, defaultPrompt) => {
                  const shouldAutoFill = !promptValue.trim() && Boolean(defaultPrompt?.trim());
                  updateNodeData(id, {
                    model,
                    engineId: engineId ?? undefined,
                    engineName: engineId ? model : undefined,
                    engineCost: creditCost ?? undefined,
                    engineDefaultPrompt: defaultPrompt ?? undefined,
                    ...(shouldAutoFill ? { prompt: defaultPrompt } : {}),
                    provider: 'runninghub',
                  });
                  setOpenPopover(null);
                }}
              />
            )}

            {openPopover === 'ratio' && (
              <AspectRatioPickerPopover
                selectedRatio={aspectRatio}
                onSelect={(val) => {
                  updateNodeData(id, { aspectRatio: val });
                  setOpenPopover(null);
                }}
              />
            )}

            {openPopover === 'resolution' && (
              <ResolutionPickerPopover
                selectedResolution={resolution}
                onSelect={(val) => {
                  updateNodeData(id, { resolution: val });
                  setOpenPopover(null);
                }}
              />
            )}
          </div>
        )}

        {openPopover === 'advanced' && (
          <AdvancedPopover popoverRef={popoverRef} onClose={closePopover} title="إعدادات متقدمة">
            <label className="block">
              <span className="block text-[11px] text-[var(--af-text-muted)] mb-1">Workflow ID</span>
              <input
                type="text"
                dir="ltr"
                value={data.workflowId ?? ''}
                onChange={(e) => updateNodeData(id, { workflowId: e.target.value, provider: 'runninghub' })}
                placeholder={apiSettings.runninghubDefaultWorkflowId || 'اختياري إذا كان مضبوطاً على السيرفر'}
                className={POPOVER_INPUT}
              />
            </label>
            <SliderField
              label="Structure Strength"
              value={data.structureStrength ?? 50}
              onChange={(v) => updateNodeData(id, { structureStrength: v })}
            />
            <SliderField
              label="Style Adherence"
              value={data.styleAdherence ?? 50}
              onChange={(v) => updateNodeData(id, { styleAdherence: v })}
            />
            <SeedFields
              seed={data.seed ?? null}
              locked={!!data.seedLocked}
              onChange={(patch) => updateNodeData(id, patch)}
            />
          </AdvancedPopover>
        )}

        <TypedHandle id="text-in" type="target" portType="text" position={Position.Left} label="Prompt" top="38%" variant="orb" icon={<Type className="w-3.5 h-3.5" />} />
        <TypedHandle id="image-ref-in" type="target" portType="image" position={Position.Left} label="Ref Image" top="62%" variant="orb" icon={<ImageIcon className="w-3.5 h-3.5" />} />
        <TypedHandle id="image-out" type="source" portType="image" position={Position.Right} label="Render" top="50%" variant="orb" icon={<ImageIcon className="w-3.5 h-3.5" />} />
      </div>

      {data.errorMessage && (
        <div dir="rtl" className="mt-2 flex items-start gap-1.5 rounded-xl bg-red-500/10 border border-red-500/30 px-2.5 py-2 text-[11px] text-red-400">
          <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
          <span className="leading-snug">{data.errorMessage}</span>
        </div>
      )}
    </div>
  );
}

export function SeedFields({
  seed,
  locked,
  onChange,
}: {
  seed: number | null;
  locked: boolean;
  onChange: (patch: { seed?: number | null; seedLocked?: boolean }) => void;
}) {
  return (
    <div className="flex items-end gap-2">
      <label className="block flex-1">
        <span className="block text-[11px] text-[var(--af-text-muted)] mb-1">Seed</span>
        <input
          type="number"
          dir="ltr"
          min={0}
          value={seed ?? ''}
          placeholder="عشوائي"
          onChange={(e) => onChange({ seed: e.target.value === '' ? null : Number(e.target.value) })}
          className={POPOVER_INPUT}
        />
      </label>
      <label className="flex items-center gap-1.5 text-[11px] text-[var(--af-text-muted)] pb-2 cursor-pointer">
        <input
          type="checkbox"
          checked={locked}
          onChange={(e) => onChange({ seedLocked: e.target.checked })}
          className="nodrag accent-[var(--af-accent)]"
        />
        تثبيت
      </label>
    </div>
  );
}
