'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Columns2,
  Cpu,
  FileText,
  FolderKanban,
  ImagePlus,
  List,
  Search,
  Sparkles,
  StickyNote,
  Wand2,
  X,
} from 'lucide-react';
import { NODE_CATALOG, PORT_COLORS } from '@/lib/constants';
import type { CustomNodeType, PendingConnection } from '@/types/workflow';

interface SpotlightMenuProps {
  isOpen: boolean;
  pendingConnection: PendingConnection | null;
  onSelect: (type: CustomNodeType) => void;
  onClose: () => void;
}

const NODE_ICONS: Record<CustomNodeType, React.ReactNode> = {
  textNode: <FileText className="w-4 h-4 text-blue-400" />,
  listNode: <List className="w-4 h-4 text-blue-400" />,
  promptEnhancerNode: <Wand2 className="w-4 h-4 text-blue-400" />,
  mediaUploadNode: <ImagePlus className="w-4 h-4 text-emerald-400" />,
  imageGeneratorNode: <Cpu className="w-4 h-4 text-emerald-400" />,
  imageUpscalerNode: <Sparkles className="w-4 h-4 text-emerald-400" />,
  previewCompareNode: <Columns2 className="w-4 h-4 text-emerald-400" />,
  stickyNoteNode: <StickyNote className="w-4 h-4 text-amber-400" />,
  groupNode: <FolderKanban className="w-4 h-4 text-orange-400" />,
};

export function SpotlightMenu({
  isOpen,
  pendingConnection,
  onSelect,
  onClose,
}: SpotlightMenuProps) {
  const [query, setQuery] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (isOpen) {
      const timer = setTimeout(() => inputRef.current?.focus(), 20);
      return () => clearTimeout(timer);
    }
  }, [isOpen]);

  const filteredItems = useMemo(() => {
    const q = query.trim().toLowerCase();
    let list = NODE_CATALOG;

    if (pendingConnection) {
      list = list.filter((item) =>
        item.inputs.some((inp) => inp.type === pendingConnection.sourceHandleType)
      );
    }

    if (!q) return list;
    return list.filter(
      (item) =>
        item.title.toLowerCase().includes(q) ||
        item.subtitle.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q)
    );
  }, [query, pendingConnection]);

  if (!isOpen) return null;

  const handleClose = () => {
    setQuery('');
    onClose();
  };

  const handleSelect = (type: CustomNodeType) => {
    setQuery('');
    onSelect(type);
  };

  return (
    <div
      onClick={handleClose}
      className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-start justify-center pt-[14vh] px-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-lg rounded-2xl bg-[var(--af-surface)] border border-[var(--af-border-strong)] shadow-2xl overflow-hidden"
      >
        {/* Search Input */}
        <div className="flex items-center gap-3 px-4 py-3 border-b border-[var(--af-border)]">
          <Search className="w-4 h-4 text-[var(--af-accent)] shrink-0" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Escape') {
                handleClose();
              } else if (e.key === 'Enter' && filteredItems.length > 0) {
                handleSelect(filteredItems[0].type);
              }
            }}
            placeholder={
              pendingConnection
                ? `Connect ${pendingConnection.sourceHandleType} wire to...`
                : 'Search nodes to add (Text, Generator, Upscaler, Compare...)'
            }
            className="w-full bg-transparent text-sm text-[var(--af-text)] placeholder:text-[var(--af-text-subtle)] focus:outline-none"
          />
          <button
            type="button"
            onClick={handleClose}
            className="p-1 rounded-md text-[var(--af-text-muted)] hover:text-[var(--af-text)] hover:bg-[var(--af-surface-2)] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Results */}
        <div className="max-h-80 overflow-y-auto arch-scroll p-2 space-y-1">
          {filteredItems.length === 0 ? (
            <div className="py-8 text-center text-xs text-[var(--af-text-subtle)]">
              No matching nodes found
            </div>
          ) : (
            filteredItems.map((item) => (
              <button
                key={item.type}
                type="button"
                onClick={() => handleSelect(item.type)}
                className="w-full flex items-center justify-between gap-3 px-3 py-2.5 rounded-xl hover:bg-[var(--af-surface-2)] text-left transition-colors group cursor-pointer"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-9 h-9 rounded-lg bg-[var(--af-surface-2)] border border-[var(--af-border)] group-hover:border-[var(--af-accent)]/60 flex items-center justify-center shrink-0">
                    {NODE_ICONS[item.type]}
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-semibold text-[var(--af-text)]">
                        {item.title}
                      </span>
                      <span className="text-[10px] px-1.5 py-0.5 rounded bg-[var(--af-surface-2)] text-[var(--af-text-muted)] border border-[var(--af-border)]">
                        {item.category}
                      </span>
                    </div>
                    <p className="text-[11px] text-[var(--af-text-muted)] truncate mt-0.5">
                      {item.subtitle}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  {item.creditCost !== undefined && (
                    <span className="text-[10px] font-semibold px-2 py-0.5 rounded bg-[var(--af-accent)]/15 text-[var(--af-accent)] border border-[var(--af-accent)]/30">
                      {item.creditCost} Cr
                    </span>
                  )}
                  <div className="flex items-center gap-1">
                    {item.inputs.map((inp) => (
                      <span
                        key={inp.id}
                        title={`Input: ${inp.type}`}
                        className="w-2 h-2 rounded-full"
                        style={{ backgroundColor: PORT_COLORS[inp.type] }}
                      />
                    ))}
                    {item.outputs.map((out) => (
                      <span
                        key={out.id}
                        title={`Output: ${out.type}`}
                        className="w-2 h-2 rounded-full ring-1 ring-black/15 dark:ring-white/20"
                        style={{ backgroundColor: PORT_COLORS[out.type] }}
                      />
                    ))}
                  </div>
                </div>
              </button>
            ))
          )}
        </div>

        {/* Footer Legend */}
        <div className="px-4 py-2 border-t border-[var(--af-border)] bg-[var(--af-surface-2)] flex items-center justify-between text-[10px] text-[var(--af-text-muted)]">
          <div className="flex items-center gap-3">
            <span className="flex items-center gap-1">
              <span className="w-2 h-2 rounded-full bg-[#3b82f6]" /> Text
            </span>
            <span className="flex items-center gap-1">
              <span className="w-2 h-2 rounded-full bg-[#10b981]" /> Image
            </span>
            <span className="flex items-center gap-1">
              <span className="w-2 h-2 rounded-full bg-[#8b5cf6]" /> Video
            </span>
          </div>
          <span>Enter to insert • Esc to close</span>
        </div>
      </div>
    </div>
  );
}
