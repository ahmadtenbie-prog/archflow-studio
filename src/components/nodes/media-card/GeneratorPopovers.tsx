'use client';

import React, { useMemo, useState } from 'react';
import {
  Check,
  Clock,
  Cpu,
  Layers,
  Search,
  Sparkles,
  Wand2,
  Zap,
} from 'lucide-react';
import type {
  AspectRatio,
  GeneratorModel,
  RenderResolution,
} from '@/types/workflow';
import type { PublicAiEngine } from '@/lib/ai/engines';

export interface EngineDefinition {
  id?: string;
  value: GeneratorModel;
  label: string;
  section: 'pinned' | 'featured';
  badge?: string;
  description: string;
  resolutions: string;
  eta: string;
  previewImage: string;
  creditCost?: number;
  defaultPrompt?: string;
  icon: 'auto' | 'sparkles' | 'cpu' | 'wand' | 'zap' | 'layers';
}

export const GENERATOR_ENGINES: EngineDefinition[] = [
  {
    value: 'Auto',
    label: 'Auto',
    section: 'pinned',
    badge: 'Smart',
    description:
      'يختار تلقائياً أفضل محرك معماري حسب البرومبت والصور المرجعية المرفقة.',
    resolutions: '2K-4K',
    eta: '~12s',
    previewImage: '/renders/villa-upscaled.jpg',
    icon: 'auto',
  },
  {
    value: 'Google Nano Banana 2.1',
    label: 'Google Nano Banana 2.1',
    section: 'pinned',
    badge: 'Fast',
    description:
      'توليد سريع وعالي الدقة للكتل المعمارية مع التزام ممتاز بالنسب والمنظور.',
    resolutions: '1K-4K',
    eta: '~8s',
    previewImage: '/renders/villa-base.jpg',
    icon: 'zap',
  },
  {
    value: 'Google Nano Banana Pro',
    label: 'Google Nano Banana Pro',
    section: 'pinned',
    badge: 'Pro',
    description:
      'دقة فائقة في الخامات الطبيعية والإضاءة النهارية والانعكاسات الزجاجية.',
    resolutions: '2K-4K',
    eta: '~15s',
    previewImage: '/renders/daylight-interior.jpg',
    icon: 'sparkles',
  },
  {
    value: 'Magnific One',
    label: 'Magnific One',
    section: 'featured',
    badge: 'Detail',
    description:
      'إخراج فوتوريالستك غني بالتفاصيل الدقيقة للواجهات واللاندسكيب.',
    resolutions: '2K-4K',
    eta: '~18s',
    previewImage: '/renders/materials-facade.jpg',
    icon: 'wand',
  },
  {
    value: 'GPT 2.6',
    label: 'GPT 2.6',
    section: 'featured',
    badge: 'Semantic',
    description:
      'فهم عميق للتعليمات المركبة بالعربية والإنجليزية وتوزيع العناصر بدقة.',
    resolutions: '1K-4K',
    eta: '~14s',
    previewImage: '/renders/daylight-interior.jpg',
    icon: 'cpu',
  },
  {
    value: 'Seedream 5.5',
    label: 'Seedream 5.5',
    section: 'featured',
    badge: 'Artistic',
    description:
      'مثالي للقطات الغلاف والجو الدرامي وإضاءة الغروب والتكوين السينمائي.',
    resolutions: '2K-4K',
    eta: '~16s',
    previewImage: '/renders/villa-upscaled.jpg',
    icon: 'layers',
  },
  {
    value: 'Flux Pro',
    label: 'Flux Pro',
    section: 'featured',
    description:
      'توازن قوي بين الواقعية المعمارية ودقة الخطوط الهندسية.',
    resolutions: '1K-4K',
    eta: '~15s',
    previewImage: '/renders/materials-facade.jpg',
    icon: 'cpu',
  },
  {
    value: 'Flux Dev',
    label: 'Flux Dev',
    section: 'featured',
    description:
      'ممتاز لتجارب السكتش إلى رندر والتحكم في الكتلة المرجعية.',
    resolutions: '1K-2K',
    eta: '~11s',
    previewImage: '/renders/villa-base.jpg',
    icon: 'wand',
  },
];

function EngineIcon({ kind }: { kind: EngineDefinition['icon'] }) {
  switch (kind) {
    case 'auto':
      return <Sparkles className="w-3.5 h-3.5 text-orange-400" />;
    case 'zap':
      return <Zap className="w-3.5 h-3.5 text-amber-400" />;
    case 'sparkles':
      return <Sparkles className="w-3.5 h-3.5 text-emerald-400" />;
    case 'wand':
      return <Wand2 className="w-3.5 h-3.5 text-sky-400" />;
    case 'layers':
      return <Layers className="w-3.5 h-3.5 text-purple-400" />;
    default:
      return <Cpu className="w-3.5 h-3.5 text-zinc-300" />;
  }
}

export function EnginePickerPopover({
  selectedModel,
  selectedEngineId,
  dynamicEngines = [],
  unitCost,
  userCredits = 0,
  batchCount = 1,
  onSelect,
}: {
  selectedModel: GeneratorModel;
  selectedEngineId?: string;
  dynamicEngines?: PublicAiEngine[];
  unitCost: number;
  userCredits?: number;
  batchCount?: number;
  onSelect: (
    model: GeneratorModel,
    engineId?: string,
    creditCost?: number,
    defaultPrompt?: string
  ) => void;
}) {
  const [query, setQuery] = useState('');
  const [hoveredKey, setHoveredKey] = useState<string>(
    selectedEngineId || selectedModel
  );

  const allEngines = useMemo<EngineDefinition[]>(() => {
    const mappedDynamic: EngineDefinition[] = dynamicEngines.map((d) => ({
      id: d.id,
      value: d.name as GeneratorModel,
      label: d.name,
      section: d.is_pinned ? 'pinned' : 'featured',
      badge:
        d.category === 'relight'
          ? 'Relight'
          : d.category === 'upscale'
          ? 'Upscale'
          : 'Cloud',
      description:
        d.description || 'محرك معالجة وتوليد معماري سحابي جاهز للتشغيل.',
      resolutions: '2K-4K',
      eta: '~15s',
      previewImage:
        d.preview_image_url ||
        (d.category === 'relight'
          ? '/renders/materials-facade.jpg'
          : '/renders/villa-upscaled.jpg'),
      creditCost: d.credit_cost,
      defaultPrompt: d.default_prompt ?? undefined,
      icon: d.category === 'relight' ? 'sparkles' : 'wand',
    }));
    return [...mappedDynamic, ...GENERATOR_ENGINES];
  }, [dynamicEngines]);

  const q = query.trim().toLowerCase();
  const filtered = useMemo(
    () =>
      allEngines.filter(
        (e) =>
          !q ||
          e.label.toLowerCase().includes(q) ||
          e.description.toLowerCase().includes(q)
      ),
    [allEngines, q]
  );

  const pinned = filtered.filter((e) => e.section === 'pinned');
  const featured = filtered.filter((e) => e.section === 'featured');
  const previewEngine =
    allEngines.find((e) => (e.id || e.value) === hoveredKey) ??
    allEngines.find((e) => (e.id || e.value) === (selectedEngineId || selectedModel)) ??
    allEngines[0];

  const previewCost = Math.max(1, (previewEngine.creditCost ?? unitCost) * Math.max(1, batchCount));
  const previewRemaining = Math.floor(Math.max(0, userCredits) / previewCost);

  const renderRow = (eng: EngineDefinition) => {
    const itemKey = eng.id || eng.value;
    const active = selectedEngineId
      ? eng.id === selectedEngineId
      : !eng.id && selectedModel === eng.value;

    return (
      <button
        key={itemKey}
        type="button"
        onMouseEnter={() => setHoveredKey(itemKey)}
        onClick={() => onSelect(eng.value, eng.id, eng.creditCost, eng.defaultPrompt)}
        className={`w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-xl text-left text-xs transition-colors cursor-pointer ${
          active
            ? 'bg-white/12 text-white font-semibold'
            : 'text-zinc-300 hover:bg-white/8 hover:text-white'
        }`}
      >
        <span className="flex items-center gap-2 min-w-0">
          <EngineIcon kind={eng.icon} />
          <span className="truncate">{eng.label}</span>
        </span>
        {eng.badge && (
          <span className="shrink-0 px-1.5 py-0.5 rounded bg-white/10 text-[10px] font-medium text-zinc-300">
            {eng.badge}
          </span>
        )}
      </button>
    );
  };

  return (
    <div
      onClick={(e) => e.stopPropagation()}
      className="nodrag nowheel absolute bottom-full left-0 mb-2 z-50 flex items-end gap-2"
    >
      {/* Main Engine List */}
      <div className="w-[260px] rounded-2xl bg-[#1B1B1F] border border-[#2E2E36] shadow-2xl overflow-hidden text-zinc-100">
        <div className="p-2.5 border-b border-[#2E2E36]">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-zinc-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search"
              className="w-full pl-8 pr-2.5 py-1.5 rounded-lg bg-[#141418] border border-[#2E2E36] text-xs text-zinc-100 placeholder:text-zinc-500 focus:outline-none focus:border-zinc-500"
            />
          </div>
        </div>

        <div className="max-h-[290px] overflow-y-auto arch-scroll p-2 space-y-2.5">
          {pinned.length > 0 && (
            <div className="space-y-1">
              <div className="px-2 text-[10px] font-bold uppercase tracking-wider text-zinc-500">
                PINNED
              </div>
              {pinned.map(renderRow)}
            </div>
          )}

          {featured.length > 0 && (
            <div className="space-y-1">
              <div className="px-2 text-[10px] font-bold uppercase tracking-wider text-zinc-500">
                FEATURED
              </div>
              {featured.map(renderRow)}
            </div>
          )}
        </div>
      </div>

      {/* Connected Side Preview Card (w-[280px]) */}
      <div className="hidden sm:flex flex-col w-[280px] rounded-2xl bg-[#202026] border border-[#2E2E36] shadow-2xl p-3 space-y-2.5 text-zinc-100">
        <div className="h-32 w-full rounded-xl overflow-hidden border border-white/10 bg-[#141418]">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={previewEngine.previewImage}
            alt={previewEngine.label}
            className="w-full h-full object-cover"
          />
        </div>
        <div className="space-y-1">
          <div className="flex items-center gap-1.5 text-xs font-bold text-white">
            <EngineIcon kind={previewEngine.icon} />
            <span className="truncate">{previewEngine.label}</span>
          </div>
          <p
            dir="rtl"
            className="text-[11px] leading-relaxed text-zinc-400"
          >
            {previewEngine.description}
          </p>
        </div>
        <div className="space-y-1.5 pt-2 border-t border-white/10 text-[10px] font-medium text-zinc-300">
          <div className="flex items-center justify-between gap-1.5">
            <span className="px-2 py-0.5 rounded-md bg-white/8">
              {previewEngine.resolutions}
            </span>
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-white/8">
              <Clock className="w-3 h-3 text-zinc-400" />
              {previewEngine.eta}
            </span>
            <span
              dir="rtl"
              className="px-2 py-0.5 rounded-md bg-[#F97316]/20 text-[#FB923C] font-bold"
            >
              {previewEngine.creditCost ?? unitCost} نقاط
            </span>
          </div>
          <div
            dir="rtl"
            className="text-[10px] text-emerald-400/90 font-medium text-right"
          >
            يكفي لـ ~{previewRemaining} صورة
          </div>
        </div>
      </div>
    </div>
  );
}

type RatioTab = 'All' | 'Ratios' | 'Social' | 'Video';

export interface RatioOption {
  value: AspectRatio;
  label: string;
  desc: string;
  tab: Exclude<RatioTab, 'All'>;
  w: number;
  h: number;
}

export const RATIO_OPTIONS: RatioOption[] = [
  { value: '16:9', label: '16:9', desc: 'Widescreen', tab: 'Video', w: 16, h: 9 },
  { value: '9:16', label: '9:16', desc: 'Vertical Story', tab: 'Social', w: 9, h: 16 },
  { value: '21:9', label: '21:9', desc: 'Cinema Ultrawide', tab: 'Video', w: 21, h: 9 },
  { value: '3:4', label: '3:4', desc: 'Portrait Card', tab: 'Social', w: 3, h: 4 },
  { value: '1:1', label: '1:1', desc: 'Square Feed', tab: 'Social', w: 1, h: 1 },
  { value: '4:5', label: '4:5', desc: 'Instagram Portrait', tab: 'Social', w: 4, h: 5 },
  { value: '5:4', label: '5:4', desc: 'Medium Format', tab: 'Ratios', w: 5, h: 4 },
  { value: '4:3', label: '4:3', desc: 'Classic Frame', tab: 'Ratios', w: 4, h: 3 },
  { value: '2:3', label: '2:3', desc: 'Editorial Tall', tab: 'Ratios', w: 2, h: 3 },
  { value: '3:2', label: '3:2', desc: 'Architectural 35mm', tab: 'Ratios', w: 3, h: 2 },
];

export function AspectRatioPickerPopover({
  selectedRatio,
  onSelect,
}: {
  selectedRatio: AspectRatio;
  onSelect: (ratio: AspectRatio) => void;
}) {
  const [query, setQuery] = useState('');
  const [activeTab, setActiveTab] = useState<RatioTab>('All');
  const [customW, setCustomW] = useState('1264');
  const [customH, setCustomH] = useState('848');

  const q = query.trim().toLowerCase();
  const filtered = RATIO_OPTIONS.filter((opt) => {
    if (activeTab !== 'All' && opt.tab !== activeTab) return false;
    if (!q) return true;
    return (
      opt.label.toLowerCase().includes(q) ||
      opt.desc.toLowerCase().includes(q)
    );
  });

  const handleUseCustom = () => {
    const w = Math.max(64, Math.min(8192, Math.round(Number(customW) || 1264)));
    const h = Math.max(64, Math.min(8192, Math.round(Number(customH) || 848)));
    const gcd = (a: number, b: number): number => (b === 0 ? a : gcd(b, a % b));
    const d = gcd(w, h);
    const rw = Math.round(w / d);
    const rh = Math.round(h / d);
    // If simplified ratio is compact use rw:rh, else approximate to readable ratio
    if (rw <= 32 && rh <= 32) {
      onSelect(`${rw}:${rh}` as AspectRatio);
    } else {
      const scaledW = Math.max(1, Math.round((w / Math.max(w, h)) * 16));
      const scaledH = Math.max(1, Math.round((h / Math.max(w, h)) * 16));
      onSelect(`${scaledW}:${scaledH}` as AspectRatio);
    }
  };

  return (
    <div
      onClick={(e) => e.stopPropagation()}
      className="nodrag nowheel absolute bottom-full left-0 mb-2 z-50 w-[285px] rounded-2xl bg-[#1B1B1F] border border-[#2E2E36] shadow-2xl overflow-hidden text-zinc-100"
    >
      {/* Search + Tabs */}
      <div className="p-2.5 border-b border-[#2E2E36] space-y-2">
        <div className="relative">
          <Search className="w-3.5 h-3.5 text-zinc-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search size"
            className="w-full pl-8 pr-2.5 py-1.5 rounded-lg bg-[#141418] border border-[#2E2E36] text-xs text-zinc-100 placeholder:text-zinc-500 focus:outline-none focus:border-zinc-500"
          />
        </div>

        <div className="grid grid-cols-4 gap-1">
          {(['All', 'Ratios', 'Social', 'Video'] as RatioTab[]).map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setActiveTab(t)}
              className={`py-1 rounded-lg text-[11px] font-medium transition-colors cursor-pointer ${
                activeTab === t
                  ? 'bg-white/15 text-white'
                  : 'text-zinc-400 hover:text-zinc-200 hover:bg-white/5'
              }`}
            >
              {t}
            </button>
          ))}
        </div>
      </div>

      {/* Ratio List */}
      <div className="max-h-[210px] overflow-y-auto arch-scroll p-1.5 space-y-0.5">
        {filtered.map((opt) => {
          const active = selectedRatio === opt.value;
          const maxDim = Math.max(opt.w, opt.h);
          const iconW = Math.max(6, Math.round((opt.w / maxDim) * 14));
          const iconH = Math.max(6, Math.round((opt.h / maxDim) * 14));

          return (
            <button
              key={opt.value}
              type="button"
              onClick={() => onSelect(opt.value)}
              className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-xl text-xs transition-colors cursor-pointer ${
                active
                  ? 'bg-white/12 text-white font-semibold'
                  : 'text-zinc-300 hover:bg-white/8 hover:text-white'
              }`}
            >
              <span className="flex items-center gap-2.5">
                <span className="w-4 h-4 flex items-center justify-center shrink-0">
                  <span
                    className="rounded-[2px] border-[1.5px] border-current"
                    style={{ width: iconW, height: iconH }}
                  />
                </span>
                <span className="font-mono">{opt.label}</span>
              </span>
              <span className="text-[11px] text-zinc-500">{opt.desc}</span>
            </button>
          );
        })}
      </div>

      {/* Custom Size Row */}
      <div className="p-2.5 border-t border-[#2E2E36] bg-[#141418]/70 flex items-center gap-1.5">
        <input
          type="number"
          min={64}
          max={8192}
          value={customW}
          onChange={(e) => setCustomW(e.target.value)}
          aria-label="Custom width"
          className="w-16 px-2 py-1 rounded-lg bg-[#1B1B1F] border border-[#2E2E36] text-[11px] font-mono text-zinc-100 focus:outline-none focus:border-zinc-500"
        />
        <span className="text-[11px] text-zinc-500">×</span>
        <input
          type="number"
          min={64}
          max={8192}
          value={customH}
          onChange={(e) => setCustomH(e.target.value)}
          aria-label="Custom height"
          className="w-16 px-2 py-1 rounded-lg bg-[#1B1B1F] border border-[#2E2E36] text-[11px] font-mono text-zinc-100 focus:outline-none focus:border-zinc-500"
        />
        <span className="text-[10px] text-zinc-500">px</span>
        <button
          type="button"
          onClick={handleUseCustom}
          className="ml-auto px-2.5 py-1 rounded-lg bg-[#F97316] hover:bg-[#FB923C] text-[#111214] text-[11px] font-bold cursor-pointer"
        >
          Use
        </button>
      </div>
    </div>
  );
}

const RESOLUTION_LIST: {
  value: RenderResolution;
  label: string;
  hint: string;
}[] = [
  { value: '1K', label: '1K', hint: '1264px' },
  { value: '2K', label: '2K', hint: '2528px' },
  { value: '4K', label: '4K', hint: '5056px' },
];

export function ResolutionPickerPopover({
  selectedResolution,
  onSelect,
}: {
  selectedResolution: RenderResolution;
  onSelect: (res: RenderResolution) => void;
}) {
  return (
    <div
      onClick={(e) => e.stopPropagation()}
      className="nodrag nowheel absolute bottom-full right-0 mb-2 z-50 w-36 rounded-2xl bg-[#1B1B1F] border border-[#2E2E36] shadow-2xl p-1.5 space-y-0.5 text-zinc-100"
    >
      {RESOLUTION_LIST.map((r) => {
        const active = selectedResolution === r.value;
        return (
          <button
            key={r.value}
            type="button"
            onClick={() => onSelect(r.value)}
            className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-xl text-xs transition-colors cursor-pointer ${
              active
                ? 'bg-white/12 text-white font-semibold'
                : 'text-zinc-300 hover:bg-white/8 hover:text-white'
            }`}
          >
            <span className="flex items-center gap-1.5">
              {active && <Check className="w-3 h-3 text-[#F97316]" />}
              <span>{r.label}</span>
            </span>
            <span className="text-[10px] font-mono text-zinc-500">
              {r.hint}
            </span>
          </button>
        );
      })}
    </div>
  );
}
