'use client';

import React, { useEffect, useRef } from 'react';
import { Trash2 } from 'lucide-react';
import { useWorkflowStore } from '@/store/workflowStore';

export interface EdgeContextMenuState {
  edgeId: string;
  x: number;
  y: number;
}

interface EdgeContextMenuProps {
  menu: EdgeContextMenuState | null;
  onClose: () => void;
}

export function EdgeContextMenu({ menu, onClose }: EdgeContextMenuProps) {
  const menuRef = useRef<HTMLDivElement>(null);
  const deleteEdge = useWorkflowStore((s) => s.deleteEdge);
  const isStructureLocked = useWorkflowStore((s) => s.isStructureLocked);

  useEffect(() => {
    if (!menu) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    const onPointerDown = (e: PointerEvent) => {
      if (!menuRef.current?.contains(e.target as Node)) {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('pointerdown', onPointerDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('pointerdown', onPointerDown);
    };
  }, [menu, onClose]);

  if (!menu) return null;

  return (
    <div
      ref={menuRef}
      style={{ top: menu.y, left: menu.x }}
      onContextMenu={(e) => e.preventDefault()}
      className="fixed z-50 w-52 rounded-xl bg-[var(--af-surface)] border border-[var(--af-border-strong)] shadow-2xl py-1.5 backdrop-blur-md"
    >
      <button
        type="button"
        disabled={isStructureLocked}
        onClick={() => {
          deleteEdge(menu.edgeId);
          onClose();
        }}
        className={`w-full flex items-center justify-between px-3 py-2 text-xs transition-colors ${
          isStructureLocked
            ? 'text-[var(--af-text-subtle)] cursor-not-allowed'
            : 'text-red-500 hover:bg-red-500/10 cursor-pointer'
        }`}
      >
        <span className="flex items-center gap-2 font-medium">
          <Trash2 className="w-3.5 h-3.5" />
          <span>Delete Connection</span>
        </span>
        <kbd className="text-[10px] text-[var(--af-text-subtle)]">Alt+Click</kbd>
      </button>
    </div>
  );
}
