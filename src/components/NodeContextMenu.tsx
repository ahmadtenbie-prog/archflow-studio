'use client';

import React, { useEffect, useRef } from 'react';
import { CopyPlus, Play, Trash2 } from 'lucide-react';
import { useWorkflowStore } from '@/store/workflowStore';

export interface NodeContextMenuState {
  nodeId: string;
  x: number;
  y: number;
}

interface NodeContextMenuProps {
  menu: NodeContextMenuState | null;
  onClose: () => void;
}

const EXECUTABLE_TYPES = new Set([
  'promptEnhancerNode',
  'imageGeneratorNode',
  'imageUpscalerNode',
]);

export function NodeContextMenu({ menu, onClose }: NodeContextMenuProps) {
  const menuRef = useRef<HTMLDivElement>(null);
  const nodes = useWorkflowStore((s) => s.nodes);
  const isStructureLocked = useWorkflowStore((s) => s.isStructureLocked);
  const duplicateBranch = useWorkflowStore((s) => s.duplicateBranch);
  const deleteNode = useWorkflowStore((s) => s.deleteNode);
  const runNode = useWorkflowStore((s) => s.runNode);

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

  const targetNode = nodes.find((n) => n.id === menu.nodeId);
  if (!targetNode) return null;

  const isExecutable = EXECUTABLE_TYPES.has(targetNode.type);
  const selectedIds = nodes.filter((n) => n.selected).map((n) => n.id);
  const duplicateSeeds =
    selectedIds.includes(menu.nodeId) && selectedIds.length > 0
      ? selectedIds
      : [menu.nodeId];

  return (
    <div
      ref={menuRef}
      style={{ top: menu.y, left: menu.x }}
      onContextMenu={(e) => e.preventDefault()}
      className="fixed z-50 w-52 rounded-xl bg-[#18181B] border border-zinc-700/80 shadow-2xl py-1.5 backdrop-blur-md"
    >
      <button
        type="button"
        disabled={isStructureLocked}
        onClick={() => {
          duplicateBranch(duplicateSeeds);
          onClose();
        }}
        className={`w-full flex items-center justify-between px-3 py-2 text-xs transition-colors ${
          isStructureLocked
            ? 'text-zinc-600 cursor-not-allowed'
            : 'text-zinc-200 hover:bg-zinc-800 hover:text-white cursor-pointer'
        }`}
      >
        <span className="flex items-center gap-2">
          <CopyPlus className="w-3.5 h-3.5 text-[#F97316]" />
          <span>Duplicate Branch</span>
        </span>
        <kbd className="text-[10px] text-zinc-500">Ctrl+D</kbd>
      </button>

      {isExecutable && (
        <button
          type="button"
          onClick={() => {
            runNode(menu.nodeId);
            onClose();
          }}
          className="w-full flex items-center gap-2 px-3 py-2 text-xs text-zinc-200 hover:bg-zinc-800 hover:text-white transition-colors cursor-pointer"
        >
          <Play className="w-3.5 h-3.5 text-emerald-400 fill-current" />
          <span>Run Node</span>
        </button>
      )}

      <div className="my-1 border-t border-zinc-800" />

      <button
        type="button"
        disabled={isStructureLocked}
        onClick={() => {
          deleteNode(menu.nodeId);
          onClose();
        }}
        className={`w-full flex items-center justify-between px-3 py-2 text-xs transition-colors ${
          isStructureLocked
            ? 'text-zinc-600 cursor-not-allowed'
            : 'text-red-400 hover:bg-red-950/50 hover:text-red-300 cursor-pointer'
        }`}
      >
        <span className="flex items-center gap-2">
          <Trash2 className="w-3.5 h-3.5" />
          <span>Delete</span>
        </span>
        <kbd className="text-[10px] text-zinc-500">Del</kbd>
      </button>
    </div>
  );
}
