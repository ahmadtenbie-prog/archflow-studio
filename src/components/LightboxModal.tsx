'use client';

import React, { useEffect, useState } from 'react';
import { Check, Copy, Download, RotateCcw, X, ZoomIn, ZoomOut } from 'lucide-react';
import { useWorkflowStore } from '@/store/workflowStore';

export function LightboxModal() {
  const lightboxImage = useWorkflowStore((s) => s.lightboxImage);
  const setLightboxImage = useWorkflowStore((s) => s.setLightboxImage);
  const showToast = useWorkflowStore((s) => s.showToast);

  const [zoom, setZoom] = useState(1);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!lightboxImage) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setZoom(1);
        setLightboxImage(null);
      } else if (e.key === '+' || e.key === '=') {
        setZoom((z) => Math.min(3, Number((z + 0.5).toFixed(1))));
      } else if (e.key === '-') {
        setZoom((z) => Math.max(1, Number((z - 0.5).toFixed(1))));
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [lightboxImage, setLightboxImage]);

  if (!lightboxImage) return null;

  const handleClose = () => {
    setZoom(1);
    setCopied(false);
    setLightboxImage(null);
  };

  const handleCopy = async () => {
    try {
      const absoluteUrl = lightboxImage.url.startsWith('http') || lightboxImage.url.startsWith('blob:')
        ? lightboxImage.url
        : `${window.location.origin}${lightboxImage.url}`;
      await navigator.clipboard.writeText(absoluteUrl);
      setCopied(true);
      showToast('Image URL copied to clipboard', 'success');
      setTimeout(() => setCopied(false), 1800);
    } catch {
      showToast('Clipboard access unavailable', 'info');
    }
  };

  return (
    <div
      onClick={handleClose}
      className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex flex-col items-center justify-center p-6"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-5xl rounded-2xl bg-[var(--af-surface)] border border-[var(--af-border)] shadow-2xl overflow-hidden"
      >
        <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-3 border-b border-[var(--af-border)]">
          <span className="text-sm font-semibold text-[var(--af-text)] truncate">
            {lightboxImage.title}
          </span>

          <div className="flex items-center gap-2">
            {/* Zoom Controls */}
            <div className="flex items-center rounded-lg bg-[var(--af-surface-2)] border border-[var(--af-border)] overflow-hidden">
              <button
                type="button"
                disabled={zoom <= 1}
                onClick={() => setZoom((z) => Math.max(1, Number((z - 0.5).toFixed(1))))}
                title="Zoom Out (-)"
                className={`p-1.5 transition-colors ${
                  zoom <= 1
                    ? 'text-[var(--af-text-subtle)] opacity-40 cursor-not-allowed'
                    : 'text-[var(--af-text)] hover:bg-[var(--af-border)] cursor-pointer'
                }`}
              >
                <ZoomOut className="w-3.5 h-3.5" />
              </button>
              <span className="px-2 text-[11px] font-semibold tabular-nums text-[var(--af-text-muted)]">
                {Math.round(zoom * 100)}%
              </span>
              <button
                type="button"
                disabled={zoom >= 3}
                onClick={() => setZoom((z) => Math.min(3, Number((z + 0.5).toFixed(1))))}
                title="Zoom In (+)"
                className={`p-1.5 transition-colors ${
                  zoom >= 3
                    ? 'text-[var(--af-text-subtle)] opacity-40 cursor-not-allowed'
                    : 'text-[var(--af-text)] hover:bg-[var(--af-border)] cursor-pointer'
                }`}
              >
                <ZoomIn className="w-3.5 h-3.5" />
              </button>
              {zoom > 1 && (
                <button
                  type="button"
                  onClick={() => setZoom(1)}
                  title="Reset Zoom"
                  className="p-1.5 border-l border-[var(--af-border)] text-[var(--af-text-muted)] hover:text-[var(--af-text)] cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            <button
              type="button"
              onClick={handleCopy}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[var(--af-surface-2)] hover:bg-[var(--af-border)] border border-[var(--af-border)] text-xs font-semibold text-[var(--af-text)] transition-colors cursor-pointer"
            >
              {copied ? (
                <Check className="w-3.5 h-3.5 text-emerald-500" />
              ) : (
                <Copy className="w-3.5 h-3.5" />
              )}
              <span>{copied ? 'Copied' : 'Copy'}</span>
            </button>

            <a
              href={lightboxImage.url}
              download="archflow-render.jpg"
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[var(--af-accent)] hover:bg-[var(--af-accent-hover)] text-xs font-semibold text-[var(--af-accent-contrast)] transition-colors"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Download</span>
            </a>

            <button
              type="button"
              onClick={handleClose}
              aria-label="Close Lightbox"
              className="p-1.5 rounded-lg text-[var(--af-text-muted)] hover:text-[var(--af-text)] hover:bg-[var(--af-surface-2)] transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="bg-[var(--af-surface-2)] flex items-center justify-center p-4 max-h-[80vh] overflow-auto arch-scroll">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={lightboxImage.url}
            alt={lightboxImage.title}
            onClick={() => setZoom((z) => (z === 1 ? 1.75 : 1))}
            style={{ transform: `scale(${zoom})`, transformOrigin: 'center center' }}
            title="Click to toggle zoom"
            className={`max-h-[74vh] w-auto object-contain rounded-lg transition-transform duration-200 ${
              zoom > 1 ? 'cursor-zoom-out' : 'cursor-zoom-in'
            }`}
          />
        </div>
      </div>
    </div>
  );
}
