'use client';

import React, { useState } from 'react';
import {
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  Plug,
  Sparkles,
  Workflow,
  X,
  AlertCircle,
} from 'lucide-react';
import { useWorkflowStore } from '@/store/workflowStore';

interface ApiSettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export function ApiSettingsModal({ isOpen, onClose }: ApiSettingsModalProps) {
  const apiSettings = useWorkflowStore((s) => s.apiSettings);
  const configuredProviders = useWorkflowStore((s) => s.configuredProviders);
  const setApiSettings = useWorkflowStore((s) => s.setApiSettings);
  const applyProviderToAllNodes = useWorkflowStore(
    (s) => s.applyProviderToAllNodes
  );
  const showToast = useWorkflowStore((s) => s.showToast);

  const [rhKey, setRhKey] = useState(apiSettings.runninghubKey);
  const [rhBaseUrl, setRhBaseUrl] = useState(
    apiSettings.runninghubBaseUrl || 'https://www.runninghub.ai'
  );
  const [rhWorkflowId, setRhWorkflowId] = useState(
    apiSettings.runninghubDefaultWorkflowId
  );
  const [falKey, setFalKey] = useState(apiSettings.falKey);
  const [openrouterKey, setOpenrouterKey] = useState(apiSettings.openrouterKey);
  const [showKeys, setShowKeys] = useState(false);
  const [showOthers, setShowOthers] = useState(false);

  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState<{
    ok: boolean;
    message: string;
  } | null>(null);

  if (!isOpen) return null;

  const isRunningHubReady =
    Boolean(rhKey.trim()) || configuredProviders.runninghub;

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    setApiSettings({
      runninghubKey: rhKey.trim(),
      runninghubBaseUrl: rhBaseUrl.trim() || 'https://www.runninghub.ai',
      runninghubDefaultWorkflowId: rhWorkflowId.trim(),
      falKey: falKey.trim(),
      openrouterKey: openrouterKey.trim(),
    });
    showToast('تم حفظ إعدادات الـ API بنجاح', 'success');
    onClose();
  };

  const handleTestRunningHub = async () => {
    setTesting(true);
    setTestResult(null);
    try {
      const res = await fetch('/api/providers', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          runninghubKey: rhKey.trim(),
          runninghubBaseUrl: rhBaseUrl.trim() || 'https://www.runninghub.ai',
        }),
      });
      const json = (await res.json()) as { ok: boolean; message: string };
      setTestResult(json);
    } catch {
      setTestResult({
        ok: false,
        message: 'تعذر الاتصال بخادم التطبيق لفحص المفتاح',
      });
    } finally {
      setTesting(false);
    }
  };

  const handleSwitchAllToRunningHub = () => {
    setApiSettings({
      runninghubKey: rhKey.trim(),
      runninghubBaseUrl: rhBaseUrl.trim() || 'https://www.runninghub.ai',
      runninghubDefaultWorkflowId: rhWorkflowId.trim(),
      falKey: falKey.trim(),
      openrouterKey: openrouterKey.trim(),
    });
    applyProviderToAllNodes('runninghub');
  };

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4"
    >
      <form
        dir="rtl"
        onSubmit={handleSave}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-lg rounded-2xl bg-[var(--af-surface)] border border-[var(--af-border-strong)] shadow-2xl overflow-hidden"
      >
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-[var(--af-border)]">
          <div className="flex items-center gap-2">
            <Plug className="w-4 h-4 text-[var(--af-accent)]" />
            <div>
              <h2 className="text-sm font-bold text-[var(--af-text)]">
                ربط الـ API للتجارب الحقيقية (RunningHub & AI)
              </h2>
              <p className="text-[11px] text-[var(--af-text-muted)]">
                أدخل مفتاحك هنا للحفظ في المتصفح أو استخدم ملف .env.local على الخادم
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded-md text-[var(--af-text-muted)] hover:text-[var(--af-text)] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4 max-h-[75vh] overflow-y-auto arch-scroll">
          {/* Status Pills */}
          <div className="flex flex-wrap items-center gap-2">
            <span
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold border ${
                isRunningHubReady
                  ? 'bg-emerald-500/10 border-emerald-500/40 text-emerald-400'
                  : 'bg-[var(--af-surface-2)] border-[var(--af-border)] text-[var(--af-text-muted)]'
              }`}
            >
              <span
                className={`w-1.5 h-1.5 rounded-full ${
                  isRunningHubReady ? 'bg-emerald-400' : 'bg-amber-400'
                }`}
              />
              RunningHub:{' '}
              {configuredProviders.runninghub
                ? 'مُفعّل (.env.local)'
                : rhKey.trim()
                ? 'مُفعّل (المتصفح)'
                : 'وضع تجريبي (Mock)'}
            </span>

            <span
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold border ${
                falKey.trim() || configuredProviders.fal
                  ? 'bg-emerald-500/10 border-emerald-500/40 text-emerald-400'
                  : 'bg-[var(--af-surface-2)] border-[var(--af-border)] text-[var(--af-text-muted)]'
              }`}
            >
              Fal.ai:{' '}
              {falKey.trim() || configuredProviders.fal ? 'جاهز' : 'Mock'}
            </span>

            <span
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold border ${
                openrouterKey.trim() || configuredProviders.openrouter
                  ? 'bg-emerald-500/10 border-emerald-500/40 text-emerald-400'
                  : 'bg-[var(--af-surface-2)] border-[var(--af-border)] text-[var(--af-text-muted)]'
              }`}
            >
              OpenRouter:{' '}
              {openrouterKey.trim() || configuredProviders.openrouter
                ? 'جاهز'
                : 'Mock'}
            </span>
          </div>

          {/* RunningHub Primary Card */}
          <div className="rounded-xl border border-[var(--af-accent)]/30 bg-[var(--af-surface-2)]/60 p-4 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-xs font-bold text-[var(--af-text)]">
                <Workflow className="w-4 h-4 text-[var(--af-accent)]" />
                <span>إعدادات RunningHub (ComfyUI Cloud)</span>
              </div>
              <button
                type="button"
                onClick={() => setShowKeys((v) => !v)}
                className="flex items-center gap-1 text-[11px] text-[var(--af-text-muted)] hover:text-[var(--af-text)] cursor-pointer"
              >
                {showKeys ? (
                  <>
                    <EyeOff className="w-3.5 h-3.5" />
                    <span>إخفاء</span>
                  </>
                ) : (
                  <>
                    <Eye className="w-3.5 h-3.5" />
                    <span>إظهار المفاتيح</span>
                  </>
                )}
              </button>
            </div>

            <div className="space-y-1">
              <label className="block text-[11px] font-semibold text-[var(--af-text-muted)]">
                RunningHub API Key
              </label>
              <div className="relative">
                <KeyRound className="w-3.5 h-3.5 text-[var(--af-text-subtle)] absolute right-3 top-1/2 -translate-y-1/2" />
                <input
                  type={showKeys ? 'text' : 'password'}
                  dir="ltr"
                  value={rhKey}
                  onChange={(e) => setRhKey(e.target.value)}
                  placeholder="rh_xxxxxxxxxxxxxxxxxxxxxxxx"
                  className="w-full pr-9 pl-3 py-2 rounded-xl bg-[var(--af-surface)] border border-[var(--af-border)] text-xs text-[var(--af-text)] font-mono focus:outline-none focus:border-[var(--af-accent)]"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div className="space-y-1">
                <label className="block text-[11px] font-semibold text-[var(--af-text-muted)]">
                  Default Workflow ID
                </label>
                <input
                  type="text"
                  dir="ltr"
                  value={rhWorkflowId}
                  onChange={(e) => setRhWorkflowId(e.target.value)}
                  placeholder="مثال: 189451234567890"
                  className="w-full px-3 py-2 rounded-xl bg-[var(--af-surface)] border border-[var(--af-border)] text-xs text-[var(--af-text)] font-mono focus:outline-none focus:border-[var(--af-accent)]"
                />
              </div>
              <div className="space-y-1">
                <label className="block text-[11px] font-semibold text-[var(--af-text-muted)]">
                  Base URL
                </label>
                <input
                  type="text"
                  dir="ltr"
                  value={rhBaseUrl}
                  onChange={(e) => setRhBaseUrl(e.target.value)}
                  placeholder="https://www.runninghub.ai"
                  className="w-full px-3 py-2 rounded-xl bg-[var(--af-surface)] border border-[var(--af-border)] text-xs text-[var(--af-text)] font-mono focus:outline-none focus:border-[var(--af-accent)]"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 pt-1">
              <button
                type="button"
                disabled={testing}
                onClick={handleTestRunningHub}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[var(--af-surface)] border border-[var(--af-border-strong)] text-xs font-semibold text-[var(--af-text)] hover:border-[var(--af-accent)] transition-colors cursor-pointer disabled:opacity-50"
              >
                {testing ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Plug className="w-3.5 h-3.5 text-[var(--af-accent)]" />
                )}
                <span>فحص اتصال RunningHub</span>
              </button>

              <button
                type="button"
                onClick={handleSwitchAllToRunningHub}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[var(--af-accent)]/15 border border-[var(--af-accent)]/40 text-xs font-bold text-[var(--af-accent)] hover:bg-[var(--af-accent)]/25 transition-colors cursor-pointer"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>تفعيل RunningHub على جميع العقد</span>
              </button>
            </div>

            {testResult && (
              <div
                className={`flex items-center gap-2 px-3 py-2 rounded-lg text-xs border ${
                  testResult.ok
                    ? 'bg-emerald-500/10 border-emerald-500/40 text-emerald-400'
                    : 'bg-red-500/10 border-red-500/40 text-red-400'
                }`}
              >
                {testResult.ok ? (
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                ) : (
                  <AlertCircle className="w-4 h-4 shrink-0" />
                )}
                <span>{testResult.message}</span>
              </div>
            )}
          </div>

          {/* Optional Other Providers */}
          <div className="rounded-xl border border-[var(--af-border)] p-3 space-y-2.5">
            <button
              type="button"
              onClick={() => setShowOthers((v) => !v)}
              className="w-full flex items-center justify-between text-xs font-semibold text-[var(--af-text-muted)] hover:text-[var(--af-text)] cursor-pointer"
            >
              <span>مزودون إضافيون (Fal.ai / OpenRouter) — اختياري</span>
              <span>{showOthers ? '▲' : '▼'}</span>
            </button>

            {showOthers && (
              <div className="space-y-2.5 pt-1">
                <div className="space-y-1">
                  <label className="block text-[11px] font-semibold text-[var(--af-text-muted)]">
                    Fal.ai API Key (FAL_KEY)
                  </label>
                  <input
                    type={showKeys ? 'text' : 'password'}
                    dir="ltr"
                    value={falKey}
                    onChange={(e) => setFalKey(e.target.value)}
                    placeholder="fal_key_..."
                    className="w-full px-3 py-2 rounded-xl bg-[var(--af-surface-2)] border border-[var(--af-border)] text-xs text-[var(--af-text)] font-mono focus:outline-none focus:border-[var(--af-accent)]"
                  />
                </div>
                <div className="space-y-1">
                  <label className="block text-[11px] font-semibold text-[var(--af-text-muted)]">
                    OpenRouter API Key (OPENROUTER_API_KEY)
                  </label>
                  <input
                    type={showKeys ? 'text' : 'password'}
                    dir="ltr"
                    value={openrouterKey}
                    onChange={(e) => setOpenrouterKey(e.target.value)}
                    placeholder="sk-or-v1-..."
                    className="w-full px-3 py-2 rounded-xl bg-[var(--af-surface-2)] border border-[var(--af-border)] text-xs text-[var(--af-text)] font-mono focus:outline-none focus:border-[var(--af-accent)]"
                  />
                </div>
              </div>
            )}
          </div>
        </div>

        <div className="px-5 py-3 border-t border-[var(--af-border)] flex items-center justify-end gap-2 bg-[var(--af-surface-2)]/40">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl text-xs font-semibold text-[var(--af-text-muted)] hover:text-[var(--af-text)] cursor-pointer"
          >
            إلغاء
          </button>
          <button
            type="submit"
            className="px-5 py-2 rounded-xl bg-[var(--af-accent)] hover:bg-[var(--af-accent-hover)] text-[var(--af-accent-contrast)] text-xs font-bold shadow-lg shadow-orange-500/20 cursor-pointer"
          >
            حفظ الإعدادات
          </button>
        </div>
      </form>
    </div>
  );
}
