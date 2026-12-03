'use client';

import React, { useState } from 'react';
import { FileText, Share2, Workflow, X } from 'lucide-react';
import { useWorkflowStore } from '@/store/workflowStore';

interface ShareModalProps {
  isOpen: boolean;
  onClose: () => void;
}

const CATEGORIES = ['Exterior', 'Interior', 'Sketch-to-Render', 'Lighting'];

export function ShareModal({ isOpen, onClose }: ShareModalProps) {
  const projectTitle = useWorkflowStore((s) => s.projectTitle);
  const nodes = useWorkflowStore((s) => s.nodes);
  const publishToHomeBoard = useWorkflowStore((s) => s.publishToHomeBoard);

  const firstTextNode = nodes.find((n) => n.type === 'textNode');
  const defaultPrompt =
    firstTextNode?.type === 'textNode' ? firstTextNode.data.text : '';

  const [kind, setKind] = useState<'flow' | 'prompt'>('flow');
  const [title, setTitle] = useState(projectTitle);
  const [category, setCategory] = useState('Exterior');
  const [description, setDescription] = useState('');
  const [promptText, setPromptText] = useState(defaultPrompt);

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (kind === 'prompt' && !promptText.trim()) return;
    publishToHomeBoard({
      kind,
      title,
      category,
      description,
      promptText: kind === 'prompt' ? promptText : undefined,
    });
    onClose();
  };

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4"
    >
      <form
        dir="rtl"
        onSubmit={handleSubmit}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-lg rounded-2xl bg-[var(--af-surface)] border border-[var(--af-border-strong)] shadow-2xl overflow-hidden"
      >
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-[var(--af-border)]">
          <div className="flex items-center gap-2">
            <Share2 className="w-4 h-4 text-[var(--af-accent)]" />
            <h2 className="text-sm font-bold text-[var(--af-text)]">
              مشاركة على اللوحة الرئيسية للطلاب
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded-md text-[var(--af-text-muted)] hover:text-[var(--af-text)] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          {/* Kind Switcher */}
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => setKind('flow')}
              className={`flex items-center justify-center gap-2 py-2.5 rounded-xl border text-xs font-bold transition-colors cursor-pointer ${
                kind === 'flow'
                  ? 'bg-[var(--af-accent)]/15 border-[var(--af-accent)] text-[var(--af-accent)]'
                  : 'bg-[var(--af-surface-2)] border-[var(--af-border)] text-[var(--af-text-muted)]'
              }`}
            >
              <Workflow className="w-4 h-4" />
              <span>مسار عمل كامل (Flow)</span>
            </button>
            <button
              type="button"
              onClick={() => setKind('prompt')}
              className={`flex items-center justify-center gap-2 py-2.5 rounded-xl border text-xs font-bold transition-colors cursor-pointer ${
                kind === 'prompt'
                  ? 'bg-[var(--af-accent)]/15 border-[var(--af-accent)] text-[var(--af-accent)]'
                  : 'bg-[var(--af-surface-2)] border-[var(--af-border)] text-[var(--af-text-muted)]'
              }`}
            >
              <FileText className="w-4 h-4" />
              <span>برومبت جاهز (Prompt)</span>
            </button>
          </div>

          <div className="space-y-1">
            <label className="block text-[11px] font-semibold text-[var(--af-text-muted)]">
              العنوان
            </label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="مثال: واجهة فيلا حجرية — إضاءة ذهبية"
              className="w-full rounded-lg bg-[var(--af-surface-2)] border border-[var(--af-border)] px-3 py-2 text-xs text-[var(--af-text)] focus:outline-none focus:border-[var(--af-accent)]"
            />
          </div>

          <div className="space-y-1">
            <label className="block text-[11px] font-semibold text-[var(--af-text-muted)]">
              التصنيف
            </label>
            <div className="flex flex-wrap gap-1.5">
              {CATEGORIES.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setCategory(cat)}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border cursor-pointer ${
                    category === cat
                      ? 'bg-[var(--af-accent)] border-[var(--af-accent)] text-[var(--af-accent-contrast)]'
                      : 'bg-[var(--af-surface-2)] border-[var(--af-border)] text-[var(--af-text-muted)]'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-1">
            <label className="block text-[11px] font-semibold text-[var(--af-text-muted)]">
              وصف مختصر للطلاب
            </label>
            <input
              type="text"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="كيف يستفيد الطلاب من هذا المسار أو البرومبت؟"
              className="w-full rounded-lg bg-[var(--af-surface-2)] border border-[var(--af-border)] px-3 py-2 text-xs text-[var(--af-text)] focus:outline-none focus:border-[var(--af-accent)]"
            />
          </div>

          {kind === 'prompt' && (
            <div className="space-y-1">
              <label className="block text-[11px] font-semibold text-[var(--af-text-muted)]">
                نص البرومبت
              </label>
              <textarea
                dir="auto"
                rows={4}
                required
                value={promptText}
                onChange={(e) => setPromptText(e.target.value)}
                placeholder="أدخل نص البرومبت المعماري..."
                className="arch-scroll w-full rounded-lg bg-[var(--af-surface-2)] border border-[var(--af-border)] px-3 py-2 text-xs text-[var(--af-text)] focus:outline-none focus:border-[var(--af-accent)] resize-none"
              />
            </div>
          )}
        </div>

        <div className="flex items-center justify-end gap-2 px-5 py-3 border-t border-[var(--af-border)] bg-[var(--af-surface-2)]">
          <button
            type="button"
            onClick={onClose}
            className="px-3 py-1.5 rounded-lg text-xs font-semibold text-[var(--af-text-muted)] cursor-pointer"
          >
            إلغاء
          </button>
          <button
            type="submit"
            className="px-4 py-1.5 rounded-lg bg-[var(--af-accent)] hover:bg-[var(--af-accent-hover)] text-[var(--af-accent-contrast)] text-xs font-bold cursor-pointer"
          >
            نشر على اللوحة الرئيسية
          </button>
        </div>
      </form>
    </div>
  );
}
