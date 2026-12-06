'use client';

import React, { useEffect, useRef, useState } from 'react';
import {
  Copy,
  Download,
  Loader2,
  Maximize2,
  MoreHorizontal,
  Play,
  Trash2,
  X,
} from 'lucide-react';
import type { NodeStatus } from '@/types/workflow';

export const GLASS_PILL =
  'nodrag nowheel inline-flex items-center gap-1.5 h-8 rounded-full bg-white/15 backdrop-blur-md border border-white/10 text-white text-xs px-3 transition-colors hover:bg-white/25 focus-within:ring-1 focus-within:ring-white/40';

export const GLASS_BADGE =
  'backdrop-blur-md bg-black/50 text-white text-[11px] rounded-full px-2.5 py-1 tabular-nums';

export function useDismiss<T extends HTMLElement>(open: boolean, onClose: () => void) {
  const ref = useRef<T>(null);
  useEffect(() => {
    if (!open) return;
    const onPointerDown = (e: PointerEvent) => {
      if (!ref.current?.contains(e.target as Node)) onClose();
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('keydown', onKey);
    };
  }, [open, onClose]);
  return ref;
}

export async function downloadImage(url: string, filename: string) {
  try {
    const res = await fetch(url);
    const blob = await res.blob();
    const objectUrl = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = objectUrl;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(objectUrl);
  } catch {
    window.open(url, '_blank', 'noopener,noreferrer');
  }
}

export function statusLabel(status: NodeStatus, progress: number, runningText: string) {
  if (status === 'running') return `${runningText} ${Math.round(progress)}%`;
  if (status === 'completed') return 'مكتمل';
  if (status === 'error') return 'خطأ';
  return 'جاهز';
}

/* ---------- Floating top toolbar ---------- */

export interface ToolbarMenuItem {
  label: string;
  onSelect: () => void;
  disabled?: boolean;
}

interface MediaNodeToolbarProps {
  running: boolean;
  onRun: () => void;
  onPreview?: () => void;
  onCopyPrompt?: () => void;
  onDownload?: () => void;
  onDelete: () => void;
  menuItems: ToolbarMenuItem[];
}

function ToolbarButton({
  label,
  onClick,
  disabled,
  children,
  danger,
}: {
  label: string;
  onClick?: () => void;
  disabled?: boolean;
  danger?: boolean;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      title={label}
      aria-label={label}
      disabled={disabled || !onClick}
      onClick={(e) => {
        e.stopPropagation();
        onClick?.();
      }}
      className={`nodrag flex items-center justify-center w-8 h-8 rounded-full text-[var(--af-text-muted)] transition-colors cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed ${
        danger
          ? 'hover:bg-red-500/15 hover:text-red-400'
          : 'hover:bg-[var(--af-surface-2)] hover:text-[var(--af-text)]'
      }`}
    >
      {children}
    </button>
  );
}

export function MediaNodeToolbar({
  running,
  onRun,
  onPreview,
  onCopyPrompt,
  onDownload,
  onDelete,
  menuItems,
}: MediaNodeToolbarProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useDismiss<HTMLDivElement>(menuOpen, () => setMenuOpen(false));

  return (
    <div
      role="toolbar"
      aria-label="أدوات العقدة"
      className="nodrag absolute -top-12 left-1/2 -translate-x-1/2 z-30 flex items-center gap-0.5 rounded-full bg-[var(--af-node-chrome)] border border-[var(--af-border)] shadow-xl px-1 py-1"
    >
      <ToolbarButton label="تشغيل" onClick={running ? undefined : onRun}>
        {running ? (
          <Loader2 className="w-4 h-4 animate-spin" />
        ) : (
          <Play className="w-4 h-4 fill-current" />
        )}
      </ToolbarButton>
      <ToolbarButton label="معاينة بالحجم الكامل" onClick={onPreview}>
        <Maximize2 className="w-4 h-4" />
      </ToolbarButton>
      <ToolbarButton label="نسخ البرومبت" onClick={onCopyPrompt}>
        <Copy className="w-4 h-4" />
      </ToolbarButton>
      <ToolbarButton label="تحميل الصورة" onClick={onDownload}>
        <Download className="w-4 h-4" />
      </ToolbarButton>
      <span className="w-px h-4 bg-[var(--af-border)] mx-0.5" aria-hidden="true" />
      <ToolbarButton label="حذف العقدة" onClick={onDelete} danger>
        <Trash2 className="w-4 h-4" />
      </ToolbarButton>
      <div ref={menuRef} className="relative">
        <ToolbarButton label="خيارات إضافية" onClick={() => setMenuOpen((v) => !v)}>
          <MoreHorizontal className="w-4 h-4" />
        </ToolbarButton>
        {menuOpen && (
          <div
            role="menu"
            dir="rtl"
            className="absolute right-0 top-full mt-2 w-48 rounded-xl bg-[var(--af-node-chrome)] border border-[var(--af-border)] shadow-2xl py-1"
          >
            {menuItems.map((item) => (
              <button
                key={item.label}
                type="button"
                role="menuitem"
                disabled={item.disabled}
                onClick={(e) => {
                  e.stopPropagation();
                  item.onSelect();
                  setMenuOpen(false);
                }}
                className="w-full text-right px-3 py-2 text-xs text-[var(--af-text)] hover:bg-[var(--af-surface-2)] disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
              >
                {item.label}
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

/* ---------- Editable title above card ---------- */

export function MediaNodeTitle({
  icon,
  value,
  onChange,
}: {
  icon: React.ReactNode;
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <div className="flex items-center gap-1.5 mb-1.5 px-1 text-[var(--af-text-muted)]">
      <span className="shrink-0">{icon}</span>
      <input
        value={value}
        onChange={(e) => onChange(e.target.value)}
        aria-label="عنوان العقدة"
        dir="auto"
        className="nodrag bg-transparent text-xs font-medium text-[var(--af-text-muted)] focus:text-[var(--af-text)] focus:outline-none min-w-0 flex-1"
      />
    </div>
  );
}

/* ---------- Glass select capsule ---------- */

export function GlassSelect<T extends string>({
  value,
  options,
  onChange,
  ariaLabel,
  icon,
}: {
  value: T;
  options: { value: T; label: string }[];
  onChange: (value: T) => void;
  ariaLabel: string;
  icon?: React.ReactNode;
}) {
  return (
    <label className={`${GLASS_PILL} relative cursor-pointer`}>
      {icon}
      <span className="sr-only">{ariaLabel}</span>
      <select
        value={value}
        onChange={(e) => onChange(e.target.value as T)}
        className="appearance-none bg-transparent text-white text-xs focus:outline-none cursor-pointer pr-0.5"
      >
        {options.map((opt) => (
          <option key={opt.value} value={opt.value} className="bg-[#1b1b1f] text-white">
            {opt.label}
          </option>
        ))}
      </select>
    </label>
  );
}

/* ---------- Reference thumbnails ---------- */

export function RefThumb({
  src,
  alt,
  badge,
  onClick,
  onRemove,
  linked,
}: {
  src: string;
  alt: string;
  badge?: string;
  onClick?: () => void;
  onRemove: () => void;
  linked?: boolean;
}) {
  return (
    <div className="relative group/thumb shrink-0">
      <button
        type="button"
        onMouseDown={(e) => e.preventDefault()}
        onClick={(e) => {
          e.stopPropagation();
          onClick?.();
        }}
        title={badge ? `انقر لإدراج ${badge}` : alt}
        className={`nodrag relative block w-11 h-11 rounded-lg border overflow-hidden cursor-pointer transition-transform hover:scale-105 ${
          linked ? 'border-emerald-400/80' : 'border-white/30'
        }`}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={src}
          alt={alt}
          className="w-full h-full object-cover"
        />
        {badge && (
          <span className="absolute inset-x-0 bottom-0 bg-black/80 text-[8px] font-bold text-white leading-tight py-0.5 text-center truncate px-0.5">
            {badge}
          </span>
        )}
      </button>
      <button
        type="button"
        aria-label={`إزالة ${alt}`}
        title={linked ? 'فصل الاتصال' : 'إزالة'}
        onClick={(e) => {
          e.stopPropagation();
          onRemove();
        }}
        className="nodrag absolute -top-1.5 -right-1.5 w-4 h-4 rounded-full bg-black/85 border border-white/30 text-white flex items-center justify-center opacity-0 group-hover/thumb:opacity-100 focus:opacity-100 transition-opacity cursor-pointer"
      >
        <X className="w-2.5 h-2.5" />
      </button>
    </div>
  );
}

/* ---------- Advanced settings popover ---------- */

export function SliderField({
  label,
  value,
  onChange,
}: {
  label: string;
  value: number;
  onChange: (v: number) => void;
}) {
  return (
    <label className="block">
      <span className="flex items-center justify-between text-[11px] text-[var(--af-text-muted)] mb-1">
        <span>{label}</span>
        <span className="tabular-nums text-[var(--af-text)]">{value}</span>
      </span>
      <input
        type="range"
        min={0}
        max={100}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="nodrag nowheel w-full h-1.5 accent-[var(--af-accent)] cursor-pointer"
      />
    </label>
  );
}

export const POPOVER_INPUT =
  'nodrag nowheel w-full rounded-lg bg-[var(--af-surface-2)] border border-[var(--af-border)] px-2.5 py-1.5 text-xs text-[var(--af-text)] font-mono placeholder:text-[var(--af-text-subtle)] focus:outline-none focus:border-[var(--af-accent)]';

export function AdvancedPopover({
  onClose,
  title,
  children,
  popoverRef,
}: {
  onClose: () => void;
  title: string;
  children: React.ReactNode;
  popoverRef: React.RefObject<HTMLDivElement | null>;
}) {
  return (
    <div
      ref={popoverRef}
      role="dialog"
      aria-label={title}
      dir="rtl"
      onPointerDown={(e) => e.stopPropagation()}
      className="nodrag nowheel absolute left-1/2 -translate-x-1/2 bottom-full mb-3 z-40 w-[300px] rounded-2xl bg-[var(--af-node-chrome)] border border-[var(--af-border)] shadow-2xl p-3.5 flex flex-col gap-3"
    >
      <div className="flex items-center justify-between">
        <span className="text-xs font-semibold text-[var(--af-text)]">{title}</span>
        <button
          type="button"
          aria-label="إغلاق"
          onClick={onClose}
          className="w-6 h-6 rounded-full flex items-center justify-center text-[var(--af-text-subtle)] hover:text-[var(--af-text)] hover:bg-[var(--af-surface-2)] cursor-pointer"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>
      {children}
    </div>
  );
}
