'use client';

import React, { useEffect } from 'react';
import { Download, X } from 'lucide-react';
import { useWorkflowStore } from '@/store/workflowStore';

export function LightboxModal() {
  const lightboxImage = useWorkflowStore((s) => s.lightboxImage);
  const setLightboxImage = useWorkflowStore((s) => s.setLightboxImage);

  useEffect(() => {
    if (!lightboxImage) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setLightboxImage(null);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [lightboxImage, setLightboxImage]);

  if (!lightboxImage) return null;

  return (
    <div
      onClick={() => setLightboxImage(null)}
      className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex flex-col items-center justify-center p-6"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-5xl rounded-2xl bg-[var(--af-surface)] border border-[var(--af-border)] shadow-2xl overflow-hidden"
      >
        <div className="flex items-center justify-between px-5 py-3 border-b border-[var(--af-border)]">
          <span className="text-sm font-semibold text-[var(--af-text)]">
            {lightboxImage.title}
          </span>
          <div className="flex items-center gap-2">
            <a
              href={lightboxImage.url}
              download="archflow-render.jpg"
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[var(--af-surface-2)] hover:bg-[var(--af-border)] border border-[var(--af-border)] text-xs font-semibold text-[var(--af-text)] transition-colors"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Download</span>
            </a>
            <button
              type="button"
              onClick={() => setLightboxImage(null)}
              className="p-1.5 rounded-lg text-[var(--af-text-muted)] hover:text-[var(--af-text)] hover:bg-[var(--af-surface-2)] transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="bg-[var(--af-surface-2)] flex items-center justify-center p-4 max-h-[80vh]">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={lightboxImage.url}
            alt={lightboxImage.title}
            className="max-h-[74vh] w-auto object-contain rounded-lg"
          />
        </div>
      </div>
    </div>
  );
}
