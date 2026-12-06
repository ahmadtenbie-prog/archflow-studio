'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Position, type NodeProps } from '@xyflow/react';
import { AlertCircle, ArrowUp, ImageIcon, Loader2, Plus, Settings2, Sparkles } from 'lucide-react';
import type { ExecutionProvider, ImageUpscalerFlowNode, UpscaleScale } from '@/types/workflow';
import { compressImageToObjectUrl } from '@/lib/imageCompression';
import { useServerCreditCost } from '@/lib/useServerCreditCost';
import { useWorkflowStore } from '@/store/workflowStore';
import { TypedHandle } from './TypedHandle';
import { SeedFields } from './ImageGeneratorNode';
import {
  AdvancedPopover,
  GLASS_BADGE,
  GlassSelect,
  GLASS_PILL,
  MediaNodeTitle,
  MediaNodeToolbar,
  POPOVER_INPUT,
  RefThumb,
  SliderField,
  downloadImage,
  statusLabel,
  useDismiss,
} from './media-card/MediaCardParts';

const SCALE_OPTIONS: { value: UpscaleScale; label: string }[] = [
  { value: '2x', label: '2x' },
  { value: '4x', label: '4x' },
];

const PROVIDER_OPTIONS: { value: ExecutionProvider; label: string }[] = [
  { value: 'mock', label: 'معاينة محلية (Mock)' },
  { value: 'fal', label: 'Fal.ai Clarity' },
  { value: 'runninghub', label: 'Cloud Upscale 4K' },
];

export function ImageUpscalerNode({ id, data, selected }: NodeProps<ImageUpscalerFlowNode>) {
  const updateNodeData = useWorkflowStore((s) => s.updateNodeData);
  const runNode = useWorkflowStore((s) => s.runNode);
  const deleteNode = useWorkflowStore((s) => s.deleteNode);
  const deleteEdge = useWorkflowStore((s) => s.deleteEdge);
  const edges = useWorkflowStore((s) => s.edges);
  const setLightboxImage = useWorkflowStore((s) => s.setLightboxImage);
  const showToast = useWorkflowStore((s) => s.showToast);
  const configuredProviders = useWorkflowStore((s) => s.configuredProviders);
  const upstreamImage = useWorkflowStore((s) => s.getUpstreamImage(id, 'image-in'));
  const { cost, isServerValue } = useServerCreditCost('/api/upscale', data.creditCost);

  const [advancedOpen, setAdvancedOpen] = useState(false);
  const closeAdvanced = useCallback(() => setAdvancedOpen(false), []);
  const popoverRef = useDismiss<HTMLDivElement>(advancedOpen, closeAdvanced);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const provider: ExecutionProvider = data.provider ?? 'mock';
  const running = data.status === 'running';
  const sourceImage = upstreamImage ?? data.localImageUrl ?? null;
  const displayImage = data.outputUrl || sourceImage;
  const promptValue = data.prompt ?? '';
  const scaleFactor = data.scale === '4x' ? 4 : 2;
  const lightboxTitle = `Upscaled (${data.scale} • Creativity ${data.creativity}%)`;

  // Keep the client-side debit in sync with the authoritative server price.
  useEffect(() => {
    if (isServerValue && cost !== data.creditCost) updateNodeData(id, { creditCost: cost });
  }, [isServerValue, cost, data.creditCost, id, updateNodeData]);

  const openLightbox = () => {
    if (data.outputUrl) setLightboxImage({ url: data.outputUrl, title: lightboxTitle });
  };

  const handleRun = () => {
    if (running) return;
    void runNode(id);
  };

  const handleLocalImage = async (files: FileList | null) => {
    const file = files?.[0];
    if (!file || !file.type.startsWith('image/')) return;
    try {
      const result = await compressImageToObjectUrl(file);
      updateNodeData(id, { localImageUrl: result.objectUrl, errorMessage: null });
    } catch {
      showToast('تعذر قراءة الصورة', 'error');
    }
  };

  const disconnectSource = () => {
    const edge = edges.find((e) => e.target === id && e.targetHandle === 'image-in');
    if (edge) deleteEdge(edge.id);
  };

  return (
    <div className="relative w-[420px]" dir="ltr">
      {selected && (
        <MediaNodeToolbar
          running={running}
          onRun={handleRun}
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
          onDownload={data.outputUrl ? () => downloadImage(data.outputUrl!, `archflow-upscaled-${id}.png`) : undefined}
          onDelete={() => deleteNode(id)}
          menuItems={[
            {
              label: 'مسح الصورة الناتجة',
              disabled: !data.outputUrl,
              onSelect: () => updateNodeData(id, { outputUrl: null, status: 'idle', progress: 0 }),
            },
            {
              label: 'إزالة الصورة المحلية',
              disabled: !data.localImageUrl,
              onSelect: () => updateNodeData(id, { localImageUrl: null }),
            },
          ]}
        />
      )}

      <MediaNodeTitle
        icon={<Sparkles className="w-3.5 h-3.5" />}
        value={data.label || 'Creative Upscaler'}
        onChange={(label) => updateNodeData(id, { label })}
      />

      <div
        className={`relative rounded-2xl border-2 bg-[var(--af-node-bg)] shadow-2xl transition-colors ${
          selected ? 'border-[var(--af-upscale-accent)]' : 'border-[var(--af-border)]'
        }`}
      >
        <div
          className="relative overflow-hidden rounded-[14px] aspect-[3/2]"
          style={{ minHeight: 300 }}
          onDoubleClick={(e) => {
            e.stopPropagation();
            openLightbox();
          }}
        >
          {displayImage ? (
            /* eslint-disable-next-line @next/next/no-img-element */
            <img
              src={displayImage}
              alt={data.outputUrl ? 'Upscaled architectural render' : 'Source image'}
              className={`absolute inset-0 w-full h-full object-cover ${data.outputUrl ? 'cursor-zoom-in' : ''}`}
            />
          ) : (
            <div
              className="absolute inset-0 bg-[#151519] flex flex-col items-center justify-center pb-20 text-zinc-500 select-none"
              style={{
                backgroundImage:
                  'radial-gradient(circle, rgba(255,255,255,0.08) 1px, transparent 1px)',
                backgroundSize: '18px 18px',
              }}
            >
              <ImageIcon className="w-7 h-7 opacity-40 mb-2" />
              <span className="text-[11px] font-medium text-zinc-400" dir="rtl">
                وصّل صورة أو ارفعها لرفع الدقة
              </span>
            </div>
          )}

          {running && (
            <div className="absolute inset-0 bg-black/30 flex items-center justify-center" aria-hidden="true">
              <Loader2 className="w-7 h-7 text-white animate-spin" />
            </div>
          )}

          <div className="absolute top-3 left-3 right-3 flex items-center justify-between gap-2 pointer-events-none">
            <span className={GLASS_BADGE}>
              {data.outputUrl ? `${data.scale} مكبّرة` : `× ${scaleFactor}`}
            </span>
            <span className={GLASS_BADGE} dir="rtl" role="status">
              {statusLabel(data.status, data.progress, 'جاري رفع الدقة...')}
            </span>
          </div>

          <div className="absolute inset-x-0 bottom-0 h-3/5 bg-gradient-to-t from-black/90 via-black/60 to-transparent pointer-events-none" />

          <div className="absolute inset-x-0 bottom-0 p-3.5 flex flex-col gap-2.5">
            <div className="flex items-center gap-2">
              <button
                type="button"
                aria-label="إضافة صورة من الجهاز"
                title="إضافة صورة من الجهاز"
                onClick={(e) => {
                  e.stopPropagation();
                  fileInputRef.current?.click();
                }}
                className="nodrag w-9 h-9 shrink-0 rounded-full bg-white/15 backdrop-blur-md border border-white/20 text-white flex items-center justify-center hover:bg-white/25 cursor-pointer"
              >
                <Plus className="w-4 h-4" />
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                className="sr-only"
                tabIndex={-1}
                aria-hidden="true"
                onChange={(e) => {
                  void handleLocalImage(e.target.files);
                  e.target.value = '';
                }}
              />
              {upstreamImage && (
                <RefThumb src={upstreamImage} alt="الصورة المصدر المتصلة" linked onRemove={disconnectSource} />
              )}
              {data.localImageUrl && (
                <RefThumb
                  src={data.localImageUrl}
                  alt="الصورة المصدر المحلية"
                  onRemove={() => updateNodeData(id, { localImageUrl: null })}
                />
              )}
            </div>

            <div>
              <label htmlFor={`upscale-prompt-${id}`} className="sr-only">
                برومبت التحسين
              </label>
              <textarea
                id={`upscale-prompt-${id}`}
                dir="auto"
                rows={2}
                value={promptValue}
                onChange={(e) => updateNodeData(id, { prompt: e.target.value })}
                placeholder="وجّه التحسين: مواد، إضاءة، تفاصيل الواجهة..."
                className="nodrag nowheel w-full resize-none bg-transparent text-sm leading-relaxed text-white placeholder:text-white/50 focus:outline-none"
              />
            </div>

            <div className="flex items-center gap-1.5">
              <div className="flex flex-1 flex-wrap items-center gap-1.5 min-w-0">
                <GlassSelect
                  ariaLabel="معامل التكبير"
                  value={data.scale}
                  options={SCALE_OPTIONS}
                  onChange={(scale) => updateNodeData(id, { scale })}
                />
                <GlassSelect
                  ariaLabel="المزوّد"
                  value={provider}
                  options={PROVIDER_OPTIONS.map((opt) => ({
                    ...opt,
                    label:
                      opt.value !== 'mock' && !configuredProviders[opt.value as 'fal' | 'runninghub']
                        ? `${opt.label} (Mock)`
                        : opt.label,
                  }))}
                  onChange={(value) => updateNodeData(id, { provider: value, errorMessage: null })}
                />
                <span className={GLASS_PILL} title="Detail Creativity">
                  <Sparkles className="w-3 h-3" />
                  <span className="tabular-nums">{data.creativity}%</span>
                </span>
                <button
                  type="button"
                  aria-label="الإعدادات المتقدمة"
                  aria-expanded={advancedOpen}
                  title="Magnific Spaces"
                  onClick={(e) => {
                    e.stopPropagation();
                    setAdvancedOpen((v) => !v);
                  }}
                  className={`${GLASS_PILL} w-8 justify-center px-0 cursor-pointer`}
                >
                  <Settings2 className="w-3.5 h-3.5" />
                </button>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                <span className={GLASS_BADGE} dir="rtl">
                  {cost} نقاط
                </span>
                <button
                  type="button"
                  aria-label={`رفع الدقة (${cost} نقاط)`}
                  disabled={running}
                  onClick={(e) => {
                    e.stopPropagation();
                    handleRun();
                  }}
                  className="nodrag w-9 h-9 rounded-full bg-[var(--af-upscale-accent)] text-white flex items-center justify-center shadow-lg hover:brightness-110 disabled:opacity-60 cursor-pointer"
                >
                  {running ? <Loader2 className="w-4 h-4 animate-spin" /> : <ArrowUp className="w-4 h-4" />}
                </button>
              </div>
            </div>
          </div>
        </div>

        {advancedOpen && (
          <AdvancedPopover popoverRef={popoverRef} onClose={closeAdvanced} title="Magnific Spaces">
            <label className="block">
              <span className="block text-[11px] text-[var(--af-text-muted)] mb-1">Workflow ID</span>
              <input
                type="text"
                dir="ltr"
                value={data.workflowId ?? ''}
                onChange={(e) => updateNodeData(id, { workflowId: e.target.value })}
                placeholder="e.g., 1894562310982"
                className={POPOVER_INPUT}
              />
            </label>
            <SliderField
              label="Detail Creativity"
              value={data.creativity}
              onChange={(v) => updateNodeData(id, { creativity: v })}
            />
            <SliderField
              label="Structure Strength"
              value={data.structureStrength ?? 60}
              onChange={(v) => updateNodeData(id, { structureStrength: v })}
            />
            <SeedFields
              seed={data.seed ?? null}
              locked={!!data.seedLocked}
              onChange={(patch) => updateNodeData(id, patch)}
            />
          </AdvancedPopover>
        )}

        <TypedHandle id="image-in" type="target" portType="image" position={Position.Left} label="Image" top="50%" variant="orb" icon={<ImageIcon className="w-3.5 h-3.5" />} />
        <TypedHandle id="image-out" type="source" portType="image" position={Position.Right} label="Upscaled" top="50%" variant="orb" icon={<ImageIcon className="w-3.5 h-3.5" />} />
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
