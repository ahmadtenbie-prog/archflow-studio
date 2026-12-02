'use client';

import React, { useMemo, useState } from 'react';
import { Check, FolderPlus, X } from 'lucide-react';
import { GROUP_TINTS } from '@/lib/constants';
import { useWorkflowStore } from '@/store/workflowStore';
import type { GroupTintId } from '@/types/workflow';

interface GroupModalProps {
  isOpen: boolean;
  onClose: () => void;
}

const TINT_KEYS: GroupTintId[] = ['ember', 'blue', 'emerald', 'violet', 'amber'];

export function GroupModal({ isOpen, onClose }: GroupModalProps) {
  const nodes = useWorkflowStore((s) => s.nodes);
  const createGroup = useWorkflowStore((s) => s.createGroup);

  const candidateNodes = useMemo(
    () => nodes.filter((n) => n.type !== 'groupNode'),
    [nodes]
  );

  const initialSelected = useMemo(() => {
    const pre = candidateNodes.filter((n) => n.selected).map((n) => n.id);
    if (pre.length > 0) return pre;
    return candidateNodes
      .filter((n) => n.type !== 'stickyNoteNode')
      .map((n) => n.id);
  }, [candidateNodes]);

  const [title, setTitle] = useState('Daylight Study');
  const [tint, setTint] = useState<GroupTintId>('ember');
  const [selectedIds, setSelectedIds] = useState<string[]>(initialSelected);

  if (!isOpen) return null;

  const toggleMember = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (selectedIds.length === 0) return;
    createGroup({ title, tint, memberIds: selectedIds });
    onClose();
  };

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 bg-black/55 backdrop-blur-sm flex items-center justify-center p-4"
    >
      <form
        onSubmit={handleSubmit}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md rounded-2xl bg-[var(--af-surface)] border border-[var(--af-border-strong)] shadow-2xl overflow-hidden"
      >
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-[var(--af-border)]">
          <div className="flex items-center gap-2">
            <FolderPlus className="w-4 h-4 text-[var(--af-accent)]" />
            <h2 className="text-sm font-bold text-[var(--af-text)]">
              Create Named Group
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded-md text-[var(--af-text-muted)] hover:text-[var(--af-text)] hover:bg-[var(--af-surface-2)] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          {/* Group Name */}
          <div className="space-y-1.5">
            <label className="block text-[11px] font-semibold uppercase tracking-wider text-[var(--af-text-muted)]">
              Group Title
            </label>
            <input
              type="text"
              autoFocus
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g., Daylight Study, Facade Variant A"
              className="w-full rounded-lg bg-[var(--af-surface-2)] border border-[var(--af-border)] px-3 py-2 text-xs font-medium text-[var(--af-text)] placeholder:text-[var(--af-text-subtle)] focus:outline-none focus:border-[var(--af-accent)]"
            />
          </div>

          {/* Accent Tint Picker */}
          <div className="space-y-1.5">
            <label className="block text-[11px] font-semibold uppercase tracking-wider text-[var(--af-text-muted)]">
              Border & Accent Tint
            </label>
            <div className="flex flex-wrap gap-2">
              {TINT_KEYS.map((key) => {
                const item = GROUP_TINTS[key];
                const active = tint === key;
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setTint(key)}
                    className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium border transition-colors cursor-pointer ${
                      active
                        ? 'border-[var(--af-text)] bg-[var(--af-surface-2)] text-[var(--af-text)]'
                        : 'border-[var(--af-border)] text-[var(--af-text-muted)] hover:border-[var(--af-border-strong)]'
                    }`}
                  >
                    <span
                      className="w-2.5 h-2.5 rounded-full"
                      style={{ backgroundColor: item.color }}
                    />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Member Node Checklist */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <label className="text-[11px] font-semibold uppercase tracking-wider text-[var(--af-text-muted)]">
                Nodes to Include ({selectedIds.length})
              </label>
              <div className="flex items-center gap-2 text-[11px]">
                <button
                  type="button"
                  onClick={() =>
                    setSelectedIds(candidateNodes.map((n) => n.id))
                  }
                  className="text-[var(--af-accent)] hover:underline cursor-pointer"
                >
                  Select All
                </button>
                <span className="text-[var(--af-border-strong)]">•</span>
                <button
                  type="button"
                  onClick={() => setSelectedIds([])}
                  className="text-[var(--af-text-muted)] hover:underline cursor-pointer"
                >
                  Clear
                </button>
              </div>
            </div>

            <div className="max-h-44 overflow-y-auto arch-scroll rounded-xl border border-[var(--af-border)] bg-[var(--af-surface-2)] p-1.5 space-y-1">
              {candidateNodes.map((n) => {
                const checked = selectedIds.includes(n.id);
                const label =
                  (n.data as { label?: string }).label || n.type;
                return (
                  <button
                    key={n.id}
                    type="button"
                    onClick={() => toggleMember(n.id)}
                    className={`w-full flex items-center justify-between px-2.5 py-2 rounded-lg text-xs transition-colors cursor-pointer ${
                      checked
                        ? 'bg-[var(--af-surface)] text-[var(--af-text)] font-medium shadow-sm'
                        : 'text-[var(--af-text-muted)] hover:bg-[var(--af-surface)]/50'
                    }`}
                  >
                    <span className="truncate">{label}</span>
                    <span
                      className={`w-4 h-4 rounded flex items-center justify-center border ${
                        checked
                          ? 'bg-[var(--af-accent)] border-[var(--af-accent)] text-[var(--af-accent-contrast)]'
                          : 'border-[var(--af-border-strong)]'
                      }`}
                    >
                      {checked && <Check className="w-3 h-3 stroke-[3]" />}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        <div className="flex items-center justify-end gap-2 px-5 py-3 border-t border-[var(--af-border)] bg-[var(--af-surface-2)]">
          <button
            type="button"
            onClick={onClose}
            className="px-3 py-1.5 rounded-lg text-xs font-semibold text-[var(--af-text-muted)] hover:text-[var(--af-text)] cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={selectedIds.length === 0}
            className={`px-4 py-1.5 rounded-lg text-xs font-bold transition-colors ${
              selectedIds.length === 0
                ? 'bg-[var(--af-border)] text-[var(--af-text-subtle)] cursor-not-allowed'
                : 'bg-[var(--af-accent)] hover:bg-[var(--af-accent-hover)] text-[var(--af-accent-contrast)] cursor-pointer'
            }`}
          >
            Create Group
          </button>
        </div>
      </form>
    </div>
  );
}
