'use client';

import React, { useMemo, useState } from 'react';
import { ArrowRight, BookOpen, Layers, Sparkles, X } from 'lucide-react';
import {
  SPACE_TEMPLATES,
  type SpaceTemplate,
  type TemplateCategory,
} from '@/lib/templates';
import { useWorkflowStore } from '@/store/workflowStore';

interface TemplatesModalProps {
  isOpen: boolean;
  onClose: () => void;
  onAfterLoad?: () => void;
}

const CATEGORIES: TemplateCategory[] = [
  'All',
  'Exterior',
  'Interior',
  'Sketch-to-Render',
  'Batch Study',
];

const GETTING_STARTED_TIPS = [
  {
    title: '1. Build your first Flow',
    desc: 'Press Space, double-click, or right-click empty canvas to add nodes.',
  },
  {
    title: '2. Moodboard & Drag-Drop',
    desc: 'Drop local sketches or paste image URLs (Ctrl+V) directly onto the canvas.',
  },
  {
    title: '3. Batch Variants (List Node)',
    desc: 'Switch between multiple material/style prompts without rewiring.',
  },
  {
    title: '4. Compare & Group',
    desc: 'Group nodes into named studies and duplicate entire branches side-by-side.',
  },
];

export function TemplatesModal({
  isOpen,
  onClose,
  onAfterLoad,
}: TemplatesModalProps) {
  const [activeCategory, setActiveCategory] = useState<TemplateCategory>('All');
  const loadTemplate = useWorkflowStore((s) => s.loadTemplate);

  const filtered = useMemo(() => {
    if (activeCategory === 'All') return SPACE_TEMPLATES;
    return SPACE_TEMPLATES.filter((t) => t.category === activeCategory);
  }, [activeCategory]);

  if (!isOpen) return null;

  const handleUseTemplate = (template: SpaceTemplate) => {
    loadTemplate(template);
    onClose();
    if (onAfterLoad) {
      setTimeout(onAfterLoad, 60);
    }
  };

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-4xl max-h-[86vh] flex flex-col rounded-2xl bg-[var(--af-surface)] border border-[var(--af-border-strong)] shadow-2xl overflow-hidden"
      >
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-[var(--af-border)]">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-[var(--af-accent)]/15 text-[var(--af-accent)] flex items-center justify-center">
              <Sparkles className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-[var(--af-text)]">
                Spaces Templates & Quick Guide
              </h2>
              <p className="text-[11px] text-[var(--af-text-muted)]">
                Launch a pre-wired architectural workflow in one click
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Templates"
            className="p-1.5 rounded-lg text-[var(--af-text-muted)] hover:text-[var(--af-text)] hover:bg-[var(--af-surface-2)] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto arch-scroll p-6 space-y-6">
          {/* Getting Started Strip */}
          <div className="space-y-2.5">
            <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[var(--af-text-muted)]">
              <BookOpen className="w-3.5 h-3.5 text-[var(--af-accent)]" />
              <span>Getting Started</span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
              {GETTING_STARTED_TIPS.map((tip) => (
                <div
                  key={tip.title}
                  className="rounded-xl bg-[var(--af-surface-2)] border border-[var(--af-border)] p-3 space-y-1"
                >
                  <div className="text-xs font-semibold text-[var(--af-text)]">
                    {tip.title}
                  </div>
                  <p className="text-[11px] text-[var(--af-text-muted)] leading-relaxed">
                    {tip.desc}
                  </p>
                </div>
              ))}
            </div>
          </div>

          {/* Category Filter Tabs */}
          <div className="space-y-3">
            <div className="flex flex-wrap items-center gap-1.5">
              {CATEGORIES.map((cat) => {
                const active = activeCategory === cat;
                return (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setActiveCategory(cat)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors cursor-pointer ${
                      active
                        ? 'bg-[var(--af-accent)] border-[var(--af-accent)] text-[var(--af-accent-contrast)]'
                        : 'bg-[var(--af-surface-2)] border-[var(--af-border)] text-[var(--af-text-muted)] hover:text-[var(--af-text)]'
                    }`}
                  >
                    {cat}
                  </button>
                );
              })}
            </div>

            {/* Template Cards Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {filtered.map((tpl) => (
                <div
                  key={tpl.id}
                  className="group rounded-xl bg-[var(--af-surface-2)] border border-[var(--af-border)] hover:border-[var(--af-accent)]/60 overflow-hidden transition-all flex flex-col"
                >
                  <div className="relative aspect-video bg-[var(--af-surface)] overflow-hidden">
                    {tpl.thumbnail ? (
                      /* eslint-disable-next-line @next/next/no-img-element */
                      <img
                        src={tpl.thumbnail}
                        alt={tpl.title}
                        className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
                      />
                    ) : (
                      <div
                        className="w-full h-full flex items-center justify-center"
                        style={{
                          backgroundImage:
                            'radial-gradient(circle, rgba(161,161,170,0.22) 1px, transparent 1px)',
                          backgroundSize: '14px 14px',
                        }}
                      >
                        <Layers className="w-6 h-6 text-[var(--af-text-subtle)] opacity-50" />
                      </div>
                    )}
                    <span className="absolute top-2.5 left-2.5 px-2 py-0.5 rounded-md bg-black/75 border border-white/15 text-[10px] font-semibold text-zinc-200">
                      {tpl.category}
                    </span>
                    <span className="absolute top-2.5 right-2.5 flex items-center gap-1 px-2 py-0.5 rounded-md bg-black/75 border border-white/15 text-[10px] font-medium text-zinc-300">
                      <Layers className="w-3 h-3 text-[#F97316]" />
                      {tpl.nodes.length} nodes
                    </span>
                  </div>

                  <div className="p-4 flex-1 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <h3 className="text-xs font-bold text-[var(--af-text)] truncate">
                        {tpl.title}
                      </h3>
                      <p className="text-[11px] text-[var(--af-text-muted)] line-clamp-2 mt-0.5">
                        {tpl.subtitle}
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={() => handleUseTemplate(tpl)}
                      className="shrink-0 flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[var(--af-accent)] hover:bg-[var(--af-accent-hover)] text-[var(--af-accent-contrast)] text-xs font-bold transition-colors cursor-pointer"
                    >
                      <span>Use</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
