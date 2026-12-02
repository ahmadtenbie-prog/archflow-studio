'use client';

import React, { useEffect, useRef } from 'react';
import { CopyPlus, Play, StickyNote, Trash2, Ungroup } from 'lucide-react';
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
  const duplicateGroup = useWorkflowStore((s) => s.duplicateGroup);
  const ungroupNodes = useWorkflowStore((s) => s.ungroupNodes);
  const addNode = useWorkflowStore((s) => s.addNode);
  const updateNodeData = useWorkflowStore((s) => s.updateNodeData);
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

  if (targetNode.type === 'groupNode') {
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
            duplicateGroup(targetNode.id);
            onClose();
          }}
          className={`w-full flex items-center gap-2 px-3 py-2 text-xs font-medium transition-colors ${
            isStructureLocked
              ? 'text-[var(--af-text-subtle)] cursor-not-allowed'
              : 'text-[var(--af-text)] hover:bg-[var(--af-surface-2)] cursor-pointer'
          }`}
        >
          <CopyPlus className="w-3.5 h-3.5 text-[var(--af-accent)]" />
          <span>Duplicate Group</span>
        </button>

        <button
          type="button"
          disabled={isStructureLocked}
          onClick={() => {
            ungroupNodes(targetNode.id);
            onClose();
          }}
          className={`w-full flex items-center gap-2 px-3 py-2 text-xs font-medium transition-colors ${
            isStructureLocked
              ? 'text-[var(--af-text-subtle)] cursor-not-allowed'
              : 'text-[var(--af-text)] hover:bg-[var(--af-surface-2)] cursor-pointer'
          }`}
        >
          <Ungroup className="w-3.5 h-3.5 text-[var(--af-text-muted)]" />
          <span>Ungroup (Keep Nodes)</span>
        </button>
      </div>
    );
  }

  const isExecutable = EXECUTABLE_TYPES.has(targetNode.type);
  const selectedIds = nodes.filter((n) => n.selected).map((n) => n.id);
  const duplicateSeeds =
    selectedIds.includes(menu.nodeId) && selectedIds.length > 0
      ? selectedIds
      : [menu.nodeId];

  const handleAddBranchLabel = () => {
    const existingCount = nodes.filter((n) => n.type === 'stickyNoteNode').length;
    const letter = String.fromCharCode(65 + Math.min(25, existingCount));
    const newId = addNode('stickyNoteNode', {
      x: targetNode.position.x,
      y: targetNode.position.y - 230,
    });
    if (newId) {
      updateNodeData(newId, {
        label: `Variant ${letter}`,
        content: `Notes for Variant ${letter} workflow branch...`,
      });
    }
    onClose();
  };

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
          duplicateBranch(duplicateSeeds);
          onClose();
        }}
        className={`w-full flex items-center justify-between px-3 py-2 text-xs transition-colors ${
          isStructureLocked
            ? 'text-[var(--af-text-subtle)] cursor-not-allowed'
            : 'text-[var(--af-text)] hover:bg-[var(--af-surface-2)] cursor-pointer'
        }`}
      >
        <span className="flex items-center gap-2 font-medium">
          <CopyPlus className="w-3.5 h-3.5 text-[var(--af-accent)]" />
          <span>Duplicate Branch</span>
        </span>
        <kbd className="text-[10px] text-[var(--af-text-subtle)]">Ctrl+D</kbd>
      </button>

      <button
        type="button"
        disabled={isStructureLocked}
        onClick={handleAddBranchLabel}
        className={`w-full flex items-center gap-2 px-3 py-2 text-xs font-medium transition-colors ${
          isStructureLocked
            ? 'text-[var(--af-text-subtle)] cursor-not-allowed'
            : 'text-[var(--af-text)] hover:bg-[var(--af-surface-2)] cursor-pointer'
        }`}
      >
        <StickyNote className="w-3.5 h-3.5 text-amber-400" />
        <span>Add Branch Label</span>
      </button>

      {isExecutable && (
        <button
          type="button"
          onClick={() => {
            runNode(menu.nodeId);
            onClose();
          }}
          className="w-full flex items-center gap-2 px-3 py-2 text-xs font-medium text-[var(--af-text)] hover:bg-[var(--af-surface-2)] transition-colors cursor-pointer"
        >
          <Play className="w-3.5 h-3.5 text-emerald-500 fill-current" />
          <span>Run Node</span>
        </button>
      )}

      <div className="my-1 border-t border-[var(--af-border)]" />

      <button
        type="button"
        disabled={isStructureLocked}
        onClick={() => {
          deleteNode(menu.nodeId);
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
          <span>Delete</span>
        </span>
        <kbd className="text-[10px] text-[var(--af-text-subtle)]">Del</kbd>
      </button>
    </div>
  );
}
