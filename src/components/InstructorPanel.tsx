'use client';

import React, { useCallback, useEffect, useState } from 'react';
import {
  Activity,
  ArrowDown,
  ArrowUp,
  Check,
  Coins,
  Copy,
  Cpu,
  DollarSign,
  Eye,
  EyeOff,
  LayoutList,
  Loader2,
  Pin,
  Plus,
  Power,
  RefreshCw,
  Save,
  Share2,
  Ticket,
  Trash2,
  Users,
  Wand2,
} from 'lucide-react';
import type {
  AiEngineCategory,
  AiEngineMode,
  ServerAiEngine,
} from '@/lib/ai/engines';
import {
  DEFAULT_HOME_SECTIONS,
  type HomeSectionConfig,
} from '@/lib/ai/homeLayout';
import { useWorkflowStore } from '@/store/workflowStore';
import { useAuthStore } from '@/store/authStore';

interface AdminCodeRecord {
  id: string;
  code_prefix: string;
  credits: number;
  plan_days: number;
  status: string;
  transfer_ref: string | null;
  created_at: string;
}

interface RealStudentRecord {
  id: string;
  email: string;
  full_name: string;
  role: string;
  created_at: string;
  available_credits: number;
  reserved_credits: number;
  expires_at: string | null;
  runs_count: number;
  workspaces_count: number;
  latest_workspace: string | null;
}

interface StudentsStats {
  totalStudents: number;
  totalRuns: number;
  totalCreditsLeft: number;
}

export function InstructorPanel({
  onOpenShare,
}: {
  onOpenShare: () => void;
}) {
  const sharedItems = useWorkflowStore((s) => s.sharedItems);
  const removeSharedItem = useWorkflowStore((s) => s.removeSharedItem);
  const refreshWallet = useAuthStore((s) => s.refreshWallet);

  const [students, setStudents] = useState<RealStudentRecord[]>([]);
  const [stats, setStats] = useState<StudentsStats>({
    totalStudents: 0,
    totalRuns: 0,
    totalCreditsLeft: 0,
  });
  const [loadingStudents, setLoadingStudents] = useState(false);
  const [studentsError, setStudentsError] = useState<string | null>(null);
  const [grantingUserId, setGrantingUserId] = useState<string | null>(null);

  const [creditsAmount, setCreditsAmount] = useState(50);
  const [planDays, setPlanDays] = useState(30);
  const [transferRef, setTransferRef] = useState('');
  const [generating, setGenerating] = useState(false);
  const [generatedCode, setGeneratedCode] = useState<string | null>(null);
  const [codeError, setCodeError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [recentCodes, setRecentCodes] = useState<AdminCodeRecord[]>([]);

  const [engines, setEngines] = useState<ServerAiEngine[]>([]);
  const [loadingEngines, setLoadingEngines] = useState(false);
  const [engineError, setEngineError] = useState<string | null>(null);
  const [savingEngine, setSavingEngine] = useState(false);
  const [engineName, setEngineName] = useState('');
  const [engineDesc, setEngineDesc] = useState('');
  const [engineCategory, setEngineCategory] = useState<AiEngineCategory>('generate');
  const [engineMode, setEngineMode] = useState<AiEngineMode>('image-to-image');
  const [engineEndpointUrl, setEngineEndpointUrl] = useState('');
  const [engineAppId, setEngineAppId] = useState('');
  const [engineSortOrder, setEngineSortOrder] = useState(10);
  const [engineIsActive, setEngineIsActive] = useState(true);
  const [engineImageNodeId, setEngineImageNodeId] = useState('1');
  const [enginePromptNodeId, setEnginePromptNodeId] = useState('5');
  const [engineStyleNodeId, setEngineStyleNodeId] = useState('');
  const [engineCreditCost, setEngineCreditCost] = useState(7);
  const [engineCostUsd, setEngineCostUsd] = useState(0.07);
  const [enginePreviewUrl, setEnginePreviewUrl] = useState('');
  const [engineDefaultPrompt, setEngineDefaultPrompt] = useState('');
  const [inspectUrl, setInspectUrl] = useState('');
  const [inspecting, setInspecting] = useState(false);
  const [enginePinned, setEnginePinned] = useState(true);

  const [homeSections, setHomeSections] = useState<HomeSectionConfig[]>(
    DEFAULT_HOME_SECTIONS
  );
  const [savingLayout, setSavingLayout] = useState(false);
  const [layoutSaved, setLayoutSaved] = useState(false);
  const [layoutError, setLayoutError] = useState<string | null>(null);

  const [visionDailyLimit, setVisionDailyLimit] = useState(15);
  const [visionCreditCost, setVisionCreditCost] = useState(0);
  const [visionModel, setVisionModel] = useState('openai/gpt-6-luna-saver');
  const [savingVision, setSavingVision] = useState(false);
  const [visionSaved, setVisionSaved] = useState(false);

  const fetchStudents = useCallback(async () => {
    setLoadingStudents(true);
    setStudentsError(null);
    try {
      const res = await fetch('/api/admin/students', { cache: 'no-store' });
      const json = (await res.json()) as {
        ok?: boolean;
        stats?: StudentsStats;
        students?: RealStudentRecord[];
        error?: string;
      };
      if (!res.ok || !json.ok) {
        setStudentsError(json.error || 'تعذر جلب قائمة الطلاب');
        return;
      }
      setStudents(Array.isArray(json.students) ? json.students : []);
      if (json.stats) {
        setStats(json.stats);
      }
    } catch {
      setStudentsError('تعذر الاتصال بالخادم');
    } finally {
      setLoadingStudents(false);
    }
  }, []);

  const fetchCodes = useCallback(async () => {
    try {
      const res = await fetch('/api/admin/codes', { cache: 'no-store' });
      if (!res.ok) return;
      const json = (await res.json()) as {
        ok?: boolean;
        codes?: AdminCodeRecord[];
      };
      if (json.ok && Array.isArray(json.codes)) {
        setRecentCodes(json.codes);
      }
    } catch {
      // ignore fetch error
    }
  }, []);

  const fetchEngines = useCallback(async () => {
    setLoadingEngines(true);
    setEngineError(null);
    try {
      const res = await fetch('/api/admin/engines', { cache: 'no-store' });
      const json = (await res.json()) as {
        ok?: boolean;
        engines?: ServerAiEngine[];
        error?: string;
      };
      if (!res.ok || !json.ok) {
        setEngineError(json.error || 'تعذر جلب المحركات');
        return;
      }
      const list = Array.isArray(json.engines) ? json.engines : [];
      list.sort((a, b) => (a.sort_order ?? 100) - (b.sort_order ?? 100));
      setEngines(list);
    } catch {
      setEngineError('تعذر الاتصال بالخادم');
    } finally {
      setLoadingEngines(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const [studentsRes, codesRes, enginesRes, layoutRes, visionRes] = await Promise.all([
          fetch('/api/admin/students', { cache: 'no-store' }),
          fetch('/api/admin/codes', { cache: 'no-store' }),
          fetch('/api/admin/engines', { cache: 'no-store' }),
          fetch('/api/home-layout', { cache: 'no-store' }),
          fetch('/api/admin/vision-settings', { cache: 'no-store' }),
        ]);

        if (!active) return;

        if (studentsRes.ok) {
          const sJson = (await studentsRes.json()) as {
            ok?: boolean;
            stats?: StudentsStats;
            students?: RealStudentRecord[];
          };
          if (active && sJson.ok) {
            setStudents(Array.isArray(sJson.students) ? sJson.students : []);
            if (sJson.stats) setStats(sJson.stats);
          }
        }

        if (codesRes.ok) {
          const cJson = (await codesRes.json()) as {
            ok?: boolean;
            codes?: AdminCodeRecord[];
          };
          if (active && cJson.ok && Array.isArray(cJson.codes)) {
            setRecentCodes(cJson.codes);
          }
        }

        if (enginesRes.ok) {
          const eJson = (await enginesRes.json()) as {
            ok?: boolean;
            engines?: ServerAiEngine[];
          };
          if (active && eJson.ok && Array.isArray(eJson.engines)) {
            const list = [...eJson.engines].sort(
              (a, b) => (a.sort_order ?? 100) - (b.sort_order ?? 100)
            );
            setEngines(list);
          }
        }

        if (layoutRes.ok) {
          const lJson = (await layoutRes.json()) as {
            ok?: boolean;
            sections?: HomeSectionConfig[];
          };
          if (active && lJson.ok && Array.isArray(lJson.sections) && lJson.sections.length > 0) {
            setHomeSections(lJson.sections);
          }
        }

        if (visionRes.ok) {
          const vJson = (await visionRes.json()) as {
            ok?: boolean;
            daily_free_limit?: number;
            credit_cost?: number;
            model?: string;
          };
          if (active && vJson.ok) {
            if (typeof vJson.daily_free_limit === 'number') {
              setVisionDailyLimit(vJson.daily_free_limit);
            }
            if (typeof vJson.credit_cost === 'number') {
              setVisionCreditCost(vJson.credit_cost);
            }
            if (typeof vJson.model === 'string' && vJson.model.trim()) {
              setVisionModel(vJson.model.trim());
            }
          }
        }
      } catch {
        // ignore initial fetch errors
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  const handleSaveVisionSettings = async () => {
    setSavingVision(true);
    setVisionSaved(false);
    try {
      const res = await fetch('/api/admin/vision-settings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          daily_free_limit: visionDailyLimit,
          credit_cost: visionCreditCost,
          model: visionModel.trim() || 'openai/gpt-6-luna-saver',
        }),
      });
      const json = (await res.json()) as { ok?: boolean };
      if (res.ok && json.ok) {
        setVisionSaved(true);
        setTimeout(() => setVisionSaved(false), 2500);
      }
    } finally {
      setSavingVision(false);
    }
  };

  const handleMoveSection = (index: number, direction: -1 | 1) => {
    const target = index + direction;
    if (target < 0 || target >= homeSections.length) return;
    const next = [...homeSections];
    const [moved] = next.splice(index, 1);
    next.splice(target, 0, moved);
    setHomeSections(
      next.map((sec, idx) => ({ ...sec, sort_order: idx + 1 }))
    );
    setLayoutSaved(false);
  };

  const handleToggleSectionVisible = (sectionKey: HomeSectionConfig['section_key']) => {
    setHomeSections((prev) =>
      prev.map((sec) =>
        sec.section_key === sectionKey
          ? { ...sec, is_visible: !sec.is_visible }
          : sec
      )
    );
    setLayoutSaved(false);
  };

  const handleMoveEngineOrder = (index: number, direction: -1 | 1) => {
    const target = index + direction;
    if (target < 0 || target >= engines.length) return;
    const next = [...engines];
    const [moved] = next.splice(index, 1);
    next.splice(target, 0, moved);
    setEngines(
      next.map((eng, idx) => ({ ...eng, sort_order: (idx + 1) * 10 }))
    );
    setLayoutSaved(false);
  };

  const handleToggleEngineHome = (id: string) => {
    setEngines((prev) =>
      prev.map((eng) =>
        eng.id === id
          ? { ...eng, show_on_home: !(eng.show_on_home ?? true) }
          : eng
      )
    );
    setLayoutSaved(false);
  };

  const handleSaveHomeLayout = async () => {
    setSavingLayout(true);
    setLayoutError(null);
    setLayoutSaved(false);
    try {
      const res = await fetch('/api/admin/home-layout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          sections: homeSections,
          engines: engines.map((e, idx) => ({
            id: e.id,
            sort_order: e.sort_order ?? (idx + 1) * 10,
            show_on_home: e.show_on_home ?? true,
          })),
        }),
      });
      const json = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok || !json.ok) {
        setLayoutError(json.error || 'تعذر حفظ ترتيب الواجهة');
        return;
      }
      setLayoutSaved(true);
      setTimeout(() => setLayoutSaved(false), 2500);
    } catch {
      setLayoutError('تعذر الاتصال بالخادم أثناء حفظ الترتيب');
    } finally {
      setSavingLayout(false);
    }
  };

  const handleInspectEngine = async () => {
    if (!inspectUrl.trim()) {
      setEngineError('يرجى لصق رابط التطبيق من RunningHub أو رقم App ID أولاً');
      return;
    }
    setInspecting(true);
    setEngineError(null);
    try {
      const res = await fetch('/api/admin/engines/inspect', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ urlOrId: inspectUrl.trim() }),
      });
      const json = (await res.json()) as {
        ok?: boolean;
        app_id?: string;
        name?: string;
        description?: string;
        preview_image_url?: string;
        image_node_id?: string;
        prompt_node_id?: string;
        default_prompt?: string;
        suggested_credit_cost?: number;
        estimated_cost_usd?: number;
        error?: string;
      };
      if (!res.ok || !json.ok) {
        setEngineError(json.error || 'تعذر جلب تفاصيل التطبيق تلقائياً');
        return;
      }
      if (json.app_id) setEngineAppId(json.app_id);
      if (json.name) setEngineName(json.name);
      if (typeof json.description === 'string') setEngineDesc(json.description);
      if (typeof json.preview_image_url === 'string') setEnginePreviewUrl(json.preview_image_url);
      if (json.image_node_id) setEngineImageNodeId(json.image_node_id);
      if (json.prompt_node_id) setEnginePromptNodeId(json.prompt_node_id);
      if (typeof json.default_prompt === 'string') setEngineDefaultPrompt(json.default_prompt);
      if (typeof json.suggested_credit_cost === 'number') {
        setEngineCreditCost(json.suggested_credit_cost);
      }
      if (typeof json.estimated_cost_usd === 'number') {
        setEngineCostUsd(json.estimated_cost_usd);
      }
    } catch {
      setEngineError('تعذر الاتصال بالخادم أثناء فحص الرابط');
    } finally {
      setInspecting(false);
    }
  };

  const handleCreateEngine = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingEngine(true);
    setEngineError(null);
    try {
      const res = await fetch('/api/admin/engines', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: engineName.trim(),
          description: engineDesc.trim() || undefined,
          category: engineCategory,
          mode: engineMode,
          endpoint_url: engineEndpointUrl.trim() || undefined,
          app_id: engineAppId.trim() || undefined,
          image_node_id: engineImageNodeId.trim() || undefined,
          prompt_node_id: enginePromptNodeId.trim() || undefined,
          style_node_id: engineStyleNodeId.trim() || undefined,
          credit_cost: engineCreditCost,
          sort_order: engineSortOrder,
          is_active: engineIsActive,
          cost_usd: engineCostUsd,
          preview_image_url: enginePreviewUrl.trim() || undefined,
          default_prompt: engineDefaultPrompt.trim() || undefined,
          source_url: inspectUrl.trim() || engineEndpointUrl.trim() || undefined,
          is_pinned: enginePinned,
        }),
      });
      const json = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok || !json.ok) {
        setEngineError(json.error || 'تعذر حفظ المحرك');
        return;
      }
      setEngineName('');
      setEngineDesc('');
      setEngineEndpointUrl('');
      setEngineAppId('');
      setEngineStyleNodeId('');
      setEnginePreviewUrl('');
      setEngineDefaultPrompt('');
      setInspectUrl('');
      await fetchEngines();
    } catch {
      setEngineError('تعذر الاتصال بالخادم');
    } finally {
      setSavingEngine(false);
    }
  };

  const handleToggleEngine = async (
    id: string,
    patch: Partial<Pick<ServerAiEngine, 'is_active' | 'is_pinned'>>
  ) => {
    setEngineError(null);
    try {
      const res = await fetch(`/api/admin/engines/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(patch),
      });
      const json = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok || !json.ok) {
        setEngineError(json.error || 'تعذر تحديث المحرك');
        return;
      }
      await fetchEngines();
    } catch {
      setEngineError('تعذر الاتصال بالخادم');
    }
  };

  const handleDeleteEngine = async (id: string) => {
    setEngineError(null);
    try {
      const res = await fetch(`/api/admin/engines/${id}`, { method: 'DELETE' });
      const json = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok || !json.ok) {
        setEngineError(json.error || 'تعذر حذف المحرك');
        return;
      }
      await fetchEngines();
    } catch {
      setEngineError('تعذر الاتصال بالخادم');
    }
  };

  const handleGrantCredits = async (userId: string, amount: number) => {
    setGrantingUserId(userId);
    try {
      const res = await fetch('/api/admin/students/grant', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId, amount }),
      });
      const json = (await res.json()) as {
        ok?: boolean;
        available_credits?: number;
        error?: string;
      };
      if (!res.ok || !json.ok) {
        setStudentsError(json.error || 'تعذر إضافة النقاط');
        return;
      }
      setStudents((prev) =>
        prev.map((s) =>
          s.id === userId
            ? {
                ...s,
                available_credits:
                  json.available_credits ?? s.available_credits + amount,
              }
            : s
        )
      );
      setStats((prev) => ({
        ...prev,
        totalCreditsLeft: prev.totalCreditsLeft + amount,
      }));
      await refreshWallet();
    } catch {
      setStudentsError('تعذر الاتصال بالخادم أثناء إضافة النقاط');
    } finally {
      setGrantingUserId(null);
    }
  };

  const handleGenerateCode = async (e: React.FormEvent) => {
    e.preventDefault();
    setGenerating(true);
    setCodeError(null);
    setGeneratedCode(null);
    setCopied(false);
    try {
      const res = await fetch('/api/admin/codes', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          credits: creditsAmount,
          plan_days: planDays,
          transfer_ref: transferRef.trim() || undefined,
        }),
      });
      const json = (await res.json()) as {
        ok?: boolean;
        code?: string;
        error?: string;
      };
      if (!res.ok || !json.ok || !json.code) {
        setCodeError(json.error || 'تعذر توليد الكود');
        return;
      }
      setGeneratedCode(json.code);
      setTransferRef('');
      await fetchCodes();
    } catch {
      setCodeError('تعذر الاتصال بالخادم');
    } finally {
      setGenerating(false);
    }
  };

  const handleCopyCode = async () => {
    if (!generatedCode) return;
    await navigator.clipboard.writeText(generatedCode);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const formatDate = (iso: string) => {
    try {
      return new Date(iso).toLocaleDateString('ar-EG', {
        year: 'numeric',
        month: 'short',
        day: 'numeric',
      });
    } catch {
      return iso;
    }
  };

  const avgEngineCostUsd = engines.length
    ? engines.reduce((acc, e) => acc + Number(e.cost_usd ?? 0.07), 0) / engines.length
    : 0.07;
  const totalEstimatedUsd = (stats.totalRuns * avgEngineCostUsd).toFixed(2);
  const avgEngineCredits = engines.length
    ? Math.round(engines.reduce((acc, e) => acc + e.credit_cost, 0) / engines.length)
    : 7;

  return (
    <div dir="rtl" className="space-y-6">
      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        <div className="rounded-2xl bg-[var(--af-surface)] border border-[var(--af-border)] p-4 space-y-1">
          <div className="flex items-center justify-between text-xs text-[var(--af-text-muted)]">
            <span>الطلاب المسجلون</span>
            <Users className="w-4 h-4 text-[var(--af-accent)]" />
          </div>
          <div className="text-2xl font-bold text-[var(--af-text)] tabular-nums">
            {stats.totalStudents}
          </div>
          <div className="text-[11px] text-emerald-500 font-medium">
            حسابات حقيقية (Supabase)
          </div>
        </div>

        <div className="rounded-2xl bg-[var(--af-surface)] border border-[var(--af-border)] p-4 space-y-1">
          <div className="flex items-center justify-between text-xs text-[var(--af-text-muted)]">
            <span>إجمالي التشغيلات</span>
            <Activity className="w-4 h-4 text-blue-400" />
          </div>
          <div className="text-2xl font-bold text-[var(--af-text)] tabular-nums">
            {stats.totalRuns}
          </div>
          <div className="text-[11px] text-[var(--af-text-muted)]">
            عملية توليد وتحسين
          </div>
        </div>

        <div className="rounded-2xl bg-[var(--af-surface)] border border-[var(--af-border)] p-4 space-y-1">
          <div className="flex items-center justify-between text-xs text-[var(--af-text-muted)]">
            <span>مجموع الأرصدة المتاحة</span>
            <Coins className="w-4 h-4 text-amber-400" />
          </div>
          <div className="text-2xl font-bold text-[var(--af-text)] tabular-nums">
            {stats.totalCreditsLeft}
          </div>
          <div className="text-[11px] text-[var(--af-text-muted)]">
            Credit متبقي للطلاب
          </div>
        </div>

        <div className="rounded-2xl bg-[var(--af-surface)] border border-[var(--af-border)] p-4 space-y-1">
          <div className="flex items-center justify-between text-xs text-[var(--af-text-muted)]">
            <span>التكلفة الفعلية (للأدمن)</span>
            <DollarSign className="w-4 h-4 text-rose-400" />
          </div>
          <div className="text-2xl font-bold text-[var(--af-text)] tabular-nums" dir="ltr">
            ${totalEstimatedUsd}
          </div>
          <div className="text-[11px] text-[var(--af-text-muted)]">
            مقابل ~{stats.totalRuns * avgEngineCredits} نقطة مستهلكة
          </div>
        </div>

        <div className="rounded-2xl bg-[var(--af-surface)] border border-[var(--af-border)] p-4 space-y-1">
          <div className="flex items-center justify-between text-xs text-[var(--af-text-muted)]">
            <span>مشاركات اللوحة الرئيسية</span>
            <Share2 className="w-4 h-4 text-emerald-400" />
          </div>
          <div className="text-2xl font-bold text-[var(--af-text)] tabular-nums">
            {sharedItems.length}
          </div>
          <button
            type="button"
            onClick={onOpenShare}
            className="text-[11px] font-semibold text-[var(--af-accent)] hover:underline cursor-pointer"
          >
            + مشاركة مسار أو برومبت جديد
          </button>
        </div>
      </div>

      {/* Admin Redeem Code Generator */}
      <div className="rounded-2xl bg-[var(--af-surface)] border border-[var(--af-border)] p-5 space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Ticket className="w-4 h-4 text-[var(--af-accent)]" />
            <h3 className="text-sm font-bold text-[var(--af-text)]">
              توليد أكواد شحن الرصيد (للأدمن فقط)
            </h3>
          </div>
          <span className="text-[11px] text-[var(--af-text-muted)]">
            يُحفظ الـ Hash فقط في قاعدة البيانات
          </span>
        </div>

        <form
          onSubmit={handleGenerateCode}
          className="grid grid-cols-1 sm:grid-cols-4 gap-3 items-end"
        >
          <div className="space-y-1">
            <label className="block text-[11px] font-semibold text-[var(--af-text-muted)]">
              عدد النقاط (Credits)
            </label>
            <input
              type="number"
              min={1}
              required
              value={creditsAmount}
              onChange={(e) => setCreditsAmount(Number(e.target.value))}
              className="w-full px-3 py-2 rounded-xl bg-[var(--af-surface-2)] border border-[var(--af-border)] text-xs text-[var(--af-text)] focus:outline-none focus:border-[var(--af-accent)]"
            />
          </div>
          <div className="space-y-1">
            <label className="block text-[11px] font-semibold text-[var(--af-text-muted)]">
              مدة الصلاحية (أيام)
            </label>
            <input
              type="number"
              min={1}
              required
              value={planDays}
              onChange={(e) => setPlanDays(Number(e.target.value))}
              className="w-full px-3 py-2 rounded-xl bg-[var(--af-surface-2)] border border-[var(--af-border)] text-xs text-[var(--af-text)] focus:outline-none focus:border-[var(--af-accent)]"
            />
          </div>
          <div className="space-y-1">
            <label className="block text-[11px] font-semibold text-[var(--af-text-muted)]">
              مرجع الحوالة (اختياري)
            </label>
            <input
              type="text"
              dir="ltr"
              value={transferRef}
              onChange={(e) => setTransferRef(e.target.value)}
              placeholder="TRX-2026-001"
              className="w-full px-3 py-2 rounded-xl bg-[var(--af-surface-2)] border border-[var(--af-border)] text-xs text-[var(--af-text)] focus:outline-none focus:border-[var(--af-accent)]"
            />
          </div>
          <button
            type="submit"
            disabled={generating}
            className="flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-[var(--af-accent)] hover:bg-[var(--af-accent-hover)] text-[var(--af-accent-contrast)] text-xs font-bold shadow-lg shadow-orange-500/20 cursor-pointer disabled:opacity-60"
          >
            {generating ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Plus className="w-3.5 h-3.5" />
            )}
            <span>توليد كود</span>
          </button>
        </form>

        {codeError && (
          <div className="px-3 py-2 rounded-xl bg-red-500/10 border border-red-500/30 text-xs text-red-400">
            {codeError}
          </div>
        )}

        {generatedCode && (
          <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 rounded-xl bg-emerald-500/10 border border-emerald-500/40">
            <div className="space-y-0.5">
              <div className="text-[11px] font-semibold text-emerald-400">
                تم توليد الكود (يظهر مرة واحدة فقط — انسخه وأرسله للطالب):
              </div>
              <div
                dir="ltr"
                className="font-mono text-sm font-bold text-[var(--af-text)] tracking-wider"
              >
                {generatedCode}
              </div>
            </div>
            <button
              type="button"
              onClick={handleCopyCode}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-300 text-xs font-bold cursor-pointer"
            >
              {copied ? (
                <>
                  <Check className="w-3.5 h-3.5" />
                  <span>تم النسخ</span>
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5" />
                  <span>نسخ الكود</span>
                </>
              )}
            </button>
          </div>
        )}

        {recentCodes.length > 0 && (
          <div className="overflow-x-auto border-t border-[var(--af-border)] pt-3">
            <table className="w-full text-right text-[11px]">
              <thead className="text-[var(--af-text-subtle)]">
                <tr>
                  <th className="py-1.5 font-semibold">البادئة</th>
                  <th className="py-1.5 font-semibold">النقاط</th>
                  <th className="py-1.5 font-semibold">المدة</th>
                  <th className="py-1.5 font-semibold">الحالة</th>
                  <th className="py-1.5 font-semibold">المرجع</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--af-border)]">
                {recentCodes.slice(0, 8).map((c) => (
                  <tr key={c.id}>
                    <td
                      dir="ltr"
                      className="py-1.5 text-right font-mono text-[var(--af-text)]"
                    >
                      {c.code_prefix}...
                    </td>
                    <td className="py-1.5 font-bold text-[var(--af-accent)] tabular-nums">
                      {c.credits}
                    </td>
                    <td className="py-1.5 text-[var(--af-text-muted)]">
                      {c.plan_days} يوم
                    </td>
                    <td className="py-1.5">
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                          c.status === 'active'
                            ? 'bg-emerald-500/15 text-emerald-400'
                            : c.status === 'redeemed'
                            ? 'bg-blue-500/15 text-blue-400'
                            : 'bg-red-500/15 text-red-400'
                        }`}
                      >
                        {c.status === 'active'
                          ? 'نشط'
                          : c.status === 'redeemed'
                          ? 'مستخدم'
                          : 'ملغى'}
                      </span>
                    </td>
                    <td
                      dir="ltr"
                      className="py-1.5 text-right text-[var(--af-text-muted)]"
                    >
                      {c.transfer_ref || '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Real Students Tracking Table */}
      <div className="rounded-2xl bg-[var(--af-surface)] border border-[var(--af-border)] overflow-hidden">
        <div className="px-5 py-3.5 border-b border-[var(--af-border)] flex items-center justify-between">
          <h3 className="text-sm font-bold text-[var(--af-text)]">
            متابعة الطلاب المسجلين ({students.length})
          </h3>
          <button
            type="button"
            disabled={loadingStudents}
            onClick={fetchStudents}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[var(--af-surface-2)] hover:bg-[var(--af-surface)] border border-[var(--af-border)] text-xs font-semibold text-[var(--af-text)] transition-colors cursor-pointer disabled:opacity-60"
          >
            <RefreshCw
              className={`w-3.5 h-3.5 text-[var(--af-accent)] ${
                loadingStudents ? 'animate-spin' : ''
              }`}
            />
            <span>تحديث القائمة</span>
          </button>
        </div>

        {studentsError && (
          <div className="px-5 py-2.5 bg-red-500/10 border-b border-red-500/30 text-xs text-red-400">
            {studentsError}
          </div>
        )}

        <div className="overflow-x-auto">
          <table className="w-full text-right text-xs">
            <thead className="bg-[var(--af-surface-2)] text-[var(--af-text-muted)] border-b border-[var(--af-border)]">
              <tr>
                <th className="px-4 py-3 font-semibold">الطالب</th>
                <th className="px-4 py-3 font-semibold">الإيميل</th>
                <th className="px-4 py-3 font-semibold">تاريخ التسجيل</th>
                <th className="px-4 py-3 font-semibold">المشاريع</th>
                <th className="px-4 py-3 font-semibold">الرصيد المتاح</th>
                <th className="px-4 py-3 font-semibold">التشغيلات</th>
                <th className="px-4 py-3 font-semibold">إجراءات</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--af-border)]">
              {students.length === 0 ? (
                <tr>
                  <td
                    colSpan={7}
                    className="px-4 py-8 text-center text-xs text-[var(--af-text-muted)]"
                  >
                    {loadingStudents
                      ? 'جاري تحميل بيانات الطلاب من Supabase...'
                      : 'لا يوجد طلاب مسجلون بعد'}
                  </td>
                </tr>
              ) : (
                students.map((stu) => (
                  <tr
                    key={stu.id}
                    className="hover:bg-[var(--af-surface-2)]/50"
                  >
                    <td className="px-4 py-3">
                      <div className="font-bold text-[var(--af-text)]">
                        {stu.full_name}
                      </div>
                      <span
                        className={`inline-block mt-0.5 px-1.5 py-0.5 rounded text-[10px] font-semibold ${
                          stu.role === 'admin'
                            ? 'bg-[var(--af-accent)]/15 text-[var(--af-accent)]'
                            : 'bg-emerald-500/15 text-emerald-400'
                        }`}
                      >
                        {stu.role === 'admin' ? 'أدمن' : 'طالب'}
                      </span>
                    </td>
                    <td
                      dir="ltr"
                      className="px-4 py-3 text-right text-[11px] text-[var(--af-text)]"
                    >
                      {stu.email}
                    </td>
                    <td className="px-4 py-3 text-[11px] text-[var(--af-text-muted)]">
                      {formatDate(stu.created_at)}
                    </td>
                    <td className="px-4 py-3 text-[11px] text-[var(--af-text-muted)] max-w-[180px] truncate">
                      {stu.latest_workspace
                        ? `${stu.latest_workspace} (${stu.workspaces_count})`
                        : `${stu.workspaces_count} مشاريع`}
                    </td>
                    <td className="px-4 py-3 font-bold tabular-nums text-[var(--af-text)]">
                      {stu.available_credits}
                      {stu.reserved_credits > 0 && (
                        <span className="mr-1 text-[10px] text-amber-400">
                          (محجوز: {stu.reserved_credits})
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3 tabular-nums text-[var(--af-text-muted)]">
                      {stu.runs_count}
                    </td>
                    <td className="px-4 py-3">
                      <button
                        type="button"
                        disabled={grantingUserId === stu.id}
                        onClick={() => handleGrantCredits(stu.id, 10)}
                        title="إضافة 10 رصيد"
                        className="flex items-center gap-1 px-2.5 py-1 rounded-md bg-[var(--af-accent)]/15 border border-[var(--af-accent)]/40 text-[10px] font-bold text-[var(--af-accent)] hover:bg-[var(--af-accent)]/25 cursor-pointer disabled:opacity-50"
                      >
                        {grantingUserId === stu.id ? (
                          <Loader2 className="w-3 h-3 animate-spin" />
                        ) : (
                          <Plus className="w-3 h-3" />
                        )}
                        <span>10</span>
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Student Home Layout Ordering & Visibility */}
      <div className="rounded-2xl bg-[var(--af-surface)] border border-[var(--af-border)] p-5 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <LayoutList className="w-4 h-4 text-[var(--af-accent)]" />
            <h3 className="text-xs font-bold text-[var(--af-text)]">
              ترتيب الواجهة الرئيسية للطالب
            </h3>
          </div>
          <button
            type="button"
            onClick={handleSaveHomeLayout}
            disabled={savingLayout}
            className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[var(--af-accent)] hover:bg-[var(--af-accent-hover)] text-[var(--af-accent-contrast)] text-xs font-bold shadow-lg shadow-orange-500/20 cursor-pointer disabled:opacity-60"
          >
            {savingLayout ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : layoutSaved ? (
              <Check className="w-3.5 h-3.5" />
            ) : (
              <Save className="w-3.5 h-3.5" />
            )}
            <span>{layoutSaved ? 'تم حفظ الترتيب' : 'حفظ ترتيب الواجهة'}</span>
          </button>
        </div>

        {layoutError && (
          <div className="px-3 py-2 rounded-xl bg-red-500/10 border border-red-500/30 text-xs text-red-400">
            {layoutError}
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {/* Home Sections Order & Visibility */}
          <div className="space-y-2">
            <div className="text-[11px] font-bold text-[var(--af-text-muted)]">
              ترتيب أقسام الرئيسية وإظهارها
            </div>
            <div className="space-y-2">
              {homeSections.map((sec, idx) => (
                <div
                  key={sec.section_key}
                  className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-[var(--af-surface-2)] border border-[var(--af-border)]"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="w-5 h-5 rounded-md bg-[var(--af-surface)] border border-[var(--af-border)] text-[10px] font-mono flex items-center justify-center text-[var(--af-text-muted)] shrink-0">
                      {idx + 1}
                    </span>
                    <span
                      className={`text-xs font-semibold truncate ${
                        sec.is_visible
                          ? 'text-[var(--af-text)]'
                          : 'text-[var(--af-text-subtle)] line-through'
                      }`}
                    >
                      {sec.label_ar}
                    </span>
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      disabled={idx === 0}
                      onClick={() => handleMoveSection(idx, -1)}
                      title="تحريك للأعلى"
                      className="p-1.5 rounded-lg bg-[var(--af-surface)] border border-[var(--af-border)] text-[var(--af-text-muted)] hover:text-[var(--af-text)] disabled:opacity-40 cursor-pointer"
                    >
                      <ArrowUp className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      disabled={idx === homeSections.length - 1}
                      onClick={() => handleMoveSection(idx, 1)}
                      title="تحريك للأسفل"
                      className="p-1.5 rounded-lg bg-[var(--af-surface)] border border-[var(--af-border)] text-[var(--af-text-muted)] hover:text-[var(--af-text)] disabled:opacity-40 cursor-pointer"
                    >
                      <ArrowDown className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleToggleSectionVisible(sec.section_key)}
                      title={sec.is_visible ? 'إخفاء القسم' : 'إظهار القسم'}
                      className={`flex items-center gap-1 px-2.5 py-1 rounded-lg border text-[11px] font-semibold cursor-pointer ${
                        sec.is_visible
                          ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-400'
                          : 'bg-[var(--af-surface)] border-[var(--af-border)] text-[var(--af-text-subtle)]'
                      }`}
                    >
                      {sec.is_visible ? (
                        <>
                          <Eye className="w-3.5 h-3.5" />
                          <span>ظاهر</span>
                        </>
                      ) : (
                        <>
                          <EyeOff className="w-3.5 h-3.5" />
                          <span>مخفي</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Engines Order & Show on Home */}
          <div className="space-y-2">
            <div className="text-[11px] font-bold text-[var(--af-text-muted)]">
              ترتيب المسارات وظهورها في الرئيسية و«مسار ذكي»
            </div>
            <div className="space-y-2 max-h-72 overflow-y-auto arch-scroll">
              {engines.length === 0 ? (
                <div className="px-3 py-6 rounded-xl bg-[var(--af-surface-2)] border border-[var(--af-border)] text-center text-xs text-[var(--af-text-muted)]">
                  لا توجد مسارات لترتيبها بعد.
                </div>
              ) : (
                engines.map((eng, idx) => {
                  const visibleOnHome = eng.show_on_home ?? true;
                  return (
                    <div
                      key={eng.id}
                      className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-[var(--af-surface-2)] border border-[var(--af-border)]"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <input
                          type="number"
                          value={eng.sort_order ?? (idx + 1) * 10}
                          onChange={(e) => {
                            const val = Number(e.target.value);
                            setEngines((prev) =>
                              prev.map((item) =>
                                item.id === eng.id
                                  ? { ...item, sort_order: Number.isFinite(val) ? val : 100 }
                                  : item
                              )
                            );
                            setLayoutSaved(false);
                          }}
                          className="w-12 px-1.5 py-1 rounded-md bg-[var(--af-surface)] border border-[var(--af-border)] text-[11px] font-mono text-center text-[var(--af-text)]"
                          title="رقم الترتيب"
                        />
                        <span className="text-xs font-semibold text-[var(--af-text)] truncate">
                          {eng.name}
                        </span>
                      </div>

                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          disabled={idx === 0}
                          onClick={() => handleMoveEngineOrder(idx, -1)}
                          title="تقديم للأول"
                          className="p-1.5 rounded-lg bg-[var(--af-surface)] border border-[var(--af-border)] text-[var(--af-text-muted)] hover:text-[var(--af-text)] disabled:opacity-40 cursor-pointer"
                        >
                          <ArrowUp className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          disabled={idx === engines.length - 1}
                          onClick={() => handleMoveEngineOrder(idx, 1)}
                          title="تأخير للأسفل"
                          className="p-1.5 rounded-lg bg-[var(--af-surface)] border border-[var(--af-border)] text-[var(--af-text-muted)] hover:text-[var(--af-text)] disabled:opacity-40 cursor-pointer"
                        >
                          <ArrowDown className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleToggleEngineHome(eng.id)}
                          title={visibleOnHome ? 'إخفاء من الرئيسية' : 'إظهار في الرئيسية'}
                          className={`flex items-center gap-1 px-2 py-1 rounded-lg border text-[11px] font-semibold cursor-pointer ${
                            visibleOnHome
                              ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-400'
                              : 'bg-[var(--af-surface)] border-[var(--af-border)] text-[var(--af-text-subtle)]'
                          }`}
                        >
                          {visibleOnHome ? (
                            <Eye className="w-3.5 h-3.5" />
                          ) : (
                            <EyeOff className="w-3.5 h-3.5" />
                          )}
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Vision-to-Prompt Quota & Cost Settings */}
      <div className="rounded-2xl bg-[var(--af-surface)] border border-[var(--af-border)] p-4 flex flex-wrap items-end justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <Wand2 className="w-4 h-4 text-[var(--af-accent)]" />
            <h3 className="text-xs font-bold text-[var(--af-text)]">
              إعدادات زر «اكتب البرومبت من الصورة»
            </h3>
          </div>
          <p className="text-[11px] text-[var(--af-text-muted)]">
            تحكم بالحد اليومي لكل طالب وتكلفة النقاط (0 = مجاني ضمن الحد اليومي).
          </p>
        </div>

        <div className="flex flex-wrap items-end gap-3">
          <div className="space-y-1">
            <label className="block text-[11px] font-semibold text-[var(--af-text-muted)]">
              موديل الرؤية (Model)
            </label>
            <input
              type="text"
              dir="ltr"
              value={visionModel}
              onChange={(e) => setVisionModel(e.target.value)}
              placeholder="openai/gpt-6-luna-saver"
              className="w-56 px-3 py-1.5 rounded-xl bg-[var(--af-surface-2)] border border-[var(--af-border)] text-xs font-mono text-[var(--af-text)] focus:outline-none focus:border-[var(--af-accent)]"
            />
          </div>
          <div className="space-y-1">
            <label className="block text-[11px] font-semibold text-[var(--af-text-muted)]">
              الحد اليومي / طالب
            </label>
            <input
              type="number"
              min={0}
              value={visionDailyLimit}
              onChange={(e) => setVisionDailyLimit(Math.max(0, Number(e.target.value)))}
              className="w-24 px-3 py-1.5 rounded-xl bg-[var(--af-surface-2)] border border-[var(--af-border)] text-xs font-mono text-[var(--af-text)] focus:outline-none focus:border-[var(--af-accent)]"
            />
          </div>
          <div className="space-y-1">
            <label className="block text-[11px] font-semibold text-[var(--af-text-muted)]">
              التكلفة (نقاط)
            </label>
            <input
              type="number"
              min={0}
              value={visionCreditCost}
              onChange={(e) => setVisionCreditCost(Math.max(0, Number(e.target.value)))}
              className="w-24 px-3 py-1.5 rounded-xl bg-[var(--af-surface-2)] border border-[var(--af-border)] text-xs font-mono text-[var(--af-text)] focus:outline-none focus:border-[var(--af-accent)]"
            />
          </div>
          <button
            type="button"
            onClick={handleSaveVisionSettings}
            disabled={savingVision}
            className="flex items-center gap-1.5 px-4 py-1.5 rounded-xl bg-[var(--af-accent)] hover:bg-[var(--af-accent-hover)] text-[var(--af-accent-contrast)] text-xs font-bold cursor-pointer disabled:opacity-60"
          >
            {savingVision ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : visionSaved ? (
              <Check className="w-3.5 h-3.5" />
            ) : (
              <Save className="w-3.5 h-3.5" />
            )}
            <span>{visionSaved ? 'تم الحفظ' : 'حفظ'}</span>
          </button>
        </div>
      </div>

      {/* AI Engines Importer & Manager (RunningHub OpenAPI v2) */}
      <div className="rounded-2xl bg-[var(--af-surface)] border border-[var(--af-border)] p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Cpu className="w-4 h-4 text-[var(--af-accent)]" />
            <h3 className="text-xs font-bold text-[var(--af-text)]">
              إدارة المحركات والمسارات
            </h3>
          </div>
          <button
            type="button"
            onClick={fetchEngines}
            disabled={loadingEngines}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[var(--af-surface-2)] hover:bg-[var(--af-surface-3)] border border-[var(--af-border)] text-[11px] font-semibold text-[var(--af-text)] cursor-pointer disabled:opacity-60"
          >
            <RefreshCw className={`w-3 h-3 ${loadingEngines ? 'animate-spin' : ''}`} />
            <span>تحديث</span>
          </button>
        </div>

        {/* Quick Auto-Import Bar */}
        <div className="rounded-xl bg-[var(--af-surface-2)] border border-[var(--af-border)] p-3 space-y-2">
          <div className="text-[11px] font-bold text-[var(--af-text)]">
            استيراد سريع من رابط RunningHub
          </div>
          <div className="flex flex-col sm:flex-row gap-2">
            <input
              type="text"
              dir="ltr"
              value={inspectUrl}
              onChange={(e) => setInspectUrl(e.target.value)}
              placeholder="https://www.runninghub.ai/ai-detail/1961082835123814402 أو App ID"
              className="flex-1 px-3 py-2 rounded-xl bg-[var(--af-surface)] border border-[var(--af-border)] text-xs font-mono text-[var(--af-text)] focus:outline-none focus:border-[var(--af-accent)]"
            />
            <button
              type="button"
              onClick={handleInspectEngine}
              disabled={inspecting}
              className="flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-[var(--af-surface)] hover:bg-[var(--af-surface-3)] border border-[var(--af-accent)]/50 text-xs font-bold text-[var(--af-accent)] cursor-pointer disabled:opacity-60 shrink-0"
            >
              {inspecting ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Wand2 className="w-3.5 h-3.5" />
              )}
              <span>جلب التفاصيل تلقائياً</span>
            </button>
          </div>
        </div>

        <form
          onSubmit={handleCreateEngine}
          className="grid grid-cols-1 md:grid-cols-4 gap-3 items-end"
        >
          <div className="md:col-span-2 space-y-1">
            <label className="block text-[11px] font-semibold text-[var(--af-text-muted)]">
              رابط API الرسمي (RunningHub v2 Endpoint URL)
            </label>
            <input
              type="url"
              dir="ltr"
              value={engineEndpointUrl}
              onChange={(e) => setEngineEndpointUrl(e.target.value)}
              placeholder="https://www.runninghub.ai/openapi/v2/rhart-image-n-pro-official/edit"
              className="w-full px-3 py-2 rounded-xl bg-[var(--af-surface-2)] border border-[var(--af-border)] text-xs font-mono text-[var(--af-text)] focus:outline-none focus:border-[var(--af-accent)]"
            />
          </div>

          <div className="space-y-1">
            <label className="block text-[11px] font-semibold text-[var(--af-text-muted)]">
              نوع المدخلات (Mode)
            </label>
            <select
              value={engineMode}
              onChange={(e) => setEngineMode(e.target.value as AiEngineMode)}
              className="w-full px-3 py-2 rounded-xl bg-[var(--af-surface-2)] border border-[var(--af-border)] text-xs text-[var(--af-text)] focus:outline-none focus:border-[var(--af-accent)]"
            >
              <option value="image-to-image">صورة إلى صورة (image-to-image)</option>
              <option value="text-to-image">نص إلى صورة (text-to-image)</option>
            </select>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div className="space-y-1">
              <label className="block text-[11px] font-semibold text-[var(--af-text-muted)]">
                الترتيب
              </label>
              <input
                type="number"
                value={engineSortOrder}
                onChange={(e) => setEngineSortOrder(Number(e.target.value))}
                className="w-full px-3 py-2 rounded-xl bg-[var(--af-surface-2)] border border-[var(--af-border)] text-xs font-mono text-[var(--af-text)] focus:outline-none focus:border-[var(--af-accent)]"
              />
            </div>
            <div className="flex items-center pb-2">
              <label className="flex items-center gap-1.5 text-[11px] font-semibold text-[var(--af-text-muted)] cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={engineIsActive}
                  onChange={(e) => setEngineIsActive(e.target.checked)}
                  className="accent-[var(--af-accent)]"
                />
                <span>مفعّل</span>
              </label>
            </div>
          </div>

          <div className="space-y-1">
            <label className="block text-[11px] font-semibold text-[var(--af-text-muted)]">
              اسم المحرك للطالب
            </label>
            <input
              type="text"
              required
              value={engineName}
              onChange={(e) => setEngineName(e.target.value)}
              placeholder="مثال: Nano Banana Ultra"
              className="w-full px-3 py-2 rounded-xl bg-[var(--af-surface-2)] border border-[var(--af-border)] text-xs text-[var(--af-text)] focus:outline-none focus:border-[var(--af-accent)]"
            />
          </div>

          <div className="space-y-1">
            <label className="block text-[11px] font-semibold text-[var(--af-text-muted)]">
              التصنيف
            </label>
            <select
              value={engineCategory}
              onChange={(e) => setEngineCategory(e.target.value as AiEngineCategory)}
              className="w-full px-3 py-2 rounded-xl bg-[var(--af-surface-2)] border border-[var(--af-border)] text-xs text-[var(--af-text)] focus:outline-none focus:border-[var(--af-accent)]"
            >
              <option value="generate">توليد معماري (generate)</option>
              <option value="relight">تعديل إضاءة/خامات (relight)</option>
              <option value="upscale">رفع دقة (upscale)</option>
            </select>
          </div>

          <div className="space-y-1">
            <label className="block text-[11px] font-semibold text-[var(--af-text-muted)]">
              App ID (اختياري عند إدخال رابط API)
            </label>
            <input
              type="text"
              dir="ltr"
              required={!engineEndpointUrl.trim()}
              value={engineAppId}
              onChange={(e) => setEngineAppId(e.target.value)}
              placeholder="اختياري لتطبيقات AI App"
              className="w-full px-3 py-2 rounded-xl bg-[var(--af-surface-2)] border border-[var(--af-border)] text-xs font-mono text-[var(--af-text)] focus:outline-none focus:border-[var(--af-accent)]"
            />
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div className="space-y-1">
              <label className="block text-[11px] font-semibold text-[var(--af-text-muted)]">
                السعر (نقاط)
              </label>
              <input
                type="number"
                min={1}
                required
                value={engineCreditCost}
                onChange={(e) => setEngineCreditCost(Number(e.target.value))}
                className="w-full px-3 py-2 rounded-xl bg-[var(--af-surface-2)] border border-[var(--af-border)] text-xs text-[var(--af-text)] focus:outline-none focus:border-[var(--af-accent)]"
              />
            </div>
            <div className="space-y-1">
              <label className="block text-[11px] font-semibold text-[var(--af-text-muted)]">
                التكلفة ($ USD)
              </label>
              <input
                type="number"
                min={0}
                step="0.001"
                dir="ltr"
                value={engineCostUsd}
                onChange={(e) => setEngineCostUsd(Number(e.target.value))}
                className="w-full px-3 py-2 rounded-xl bg-[var(--af-surface-2)] border border-[var(--af-border)] text-xs font-mono text-[var(--af-text)] focus:outline-none focus:border-[var(--af-accent)]"
              />
            </div>
          </div>

          <div className="space-y-1">
            <label className="block text-[11px] font-semibold text-[var(--af-text-muted)]">
              Image Node ID
            </label>
            <input
              type="text"
              dir="ltr"
              value={engineImageNodeId}
              onChange={(e) => setEngineImageNodeId(e.target.value)}
              placeholder="1"
              className="w-full px-3 py-2 rounded-xl bg-[var(--af-surface-2)] border border-[var(--af-border)] text-xs font-mono text-[var(--af-text)] focus:outline-none focus:border-[var(--af-accent)]"
            />
          </div>

          <div className="space-y-1">
            <label className="block text-[11px] font-semibold text-[var(--af-text-muted)]">
              Prompt Node ID
            </label>
            <input
              type="text"
              dir="ltr"
              value={enginePromptNodeId}
              onChange={(e) => setEnginePromptNodeId(e.target.value)}
              placeholder="5"
              className="w-full px-3 py-2 rounded-xl bg-[var(--af-surface-2)] border border-[var(--af-border)] text-xs font-mono text-[var(--af-text)] focus:outline-none focus:border-[var(--af-accent)]"
            />
          </div>

          <div className="space-y-1">
            <label className="block text-[11px] font-semibold text-[var(--af-text-muted)]">
              Style Node ID (اختياري)
            </label>
            <input
              type="text"
              dir="ltr"
              value={engineStyleNodeId}
              onChange={(e) => setEngineStyleNodeId(e.target.value)}
              placeholder="اختياري"
              className="w-full px-3 py-2 rounded-xl bg-[var(--af-surface-2)] border border-[var(--af-border)] text-xs font-mono text-[var(--af-text)] focus:outline-none focus:border-[var(--af-accent)]"
            />
          </div>

          <div className="flex items-center justify-between gap-2">
            <label className="flex items-center gap-1.5 text-[11px] font-semibold text-[var(--af-text-muted)] cursor-pointer select-none">
              <input
                type="checkbox"
                checked={enginePinned}
                onChange={(e) => setEnginePinned(e.target.checked)}
                className="accent-[var(--af-accent)]"
              />
              <span>تثبيت في الأعلى</span>
            </label>
            <button
              type="submit"
              disabled={savingEngine}
              className="flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-[var(--af-accent)] hover:bg-[var(--af-accent-hover)] text-[var(--af-accent-contrast)] text-xs font-bold shadow-lg shadow-orange-500/20 cursor-pointer disabled:opacity-60"
            >
              {savingEngine ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Plus className="w-3.5 h-3.5" />
              )}
              <span>حفظ وإضافة المسار</span>
            </button>
          </div>

          <div className="md:col-span-2 space-y-1">
            <label className="block text-[11px] font-semibold text-[var(--af-text-muted)]">
              رابط صورة المعاينة (اختياري)
            </label>
            <div className="flex items-center gap-2">
              {enginePreviewUrl.trim() && (
                /* eslint-disable-next-line @next/next/no-img-element */
                <img
                  src={enginePreviewUrl.trim()}
                  alt="معاينة المحرك"
                  className="w-9 h-9 rounded-lg object-cover border border-[var(--af-border)] shrink-0"
                />
              )}
              <input
                type="text"
                dir="ltr"
                value={enginePreviewUrl}
                onChange={(e) => setEnginePreviewUrl(e.target.value)}
                placeholder="https://..."
                className="w-full px-3 py-2 rounded-xl bg-[var(--af-surface-2)] border border-[var(--af-border)] text-xs font-mono text-[var(--af-text)] focus:outline-none focus:border-[var(--af-accent)]"
              />
            </div>
          </div>

          <div className="md:col-span-2 space-y-1">
            <label className="block text-[11px] font-semibold text-[var(--af-text-muted)]">
              وصف مختصر للطالب (اختياري)
            </label>
            <input
              type="text"
              value={engineDesc}
              onChange={(e) => setEngineDesc(e.target.value)}
              placeholder="تحويل اللقطات النهارية إلى إضاءة ليلية دافئة مع الحفاظ على الكتلة المعمارية"
              className="w-full px-3 py-2 rounded-xl bg-[var(--af-surface-2)] border border-[var(--af-border)] text-xs text-[var(--af-text)] focus:outline-none focus:border-[var(--af-accent)]"
            />
          </div>

          <div className="md:col-span-4 space-y-1">
            <label className="block text-[11px] font-semibold text-[var(--af-text-muted)]">
              البرومبت الافتراضي المقترح (اختياري)
            </label>
            <textarea
              rows={2}
              dir="auto"
              value={engineDefaultPrompt}
              onChange={(e) => setEngineDefaultPrompt(e.target.value)}
              placeholder="Architectural night lighting transformation, warm interior glow..."
              className="w-full px-3 py-2 rounded-xl bg-[var(--af-surface-2)] border border-[var(--af-border)] text-xs text-[var(--af-text)] focus:outline-none focus:border-[var(--af-accent)] resize-none"
            />
          </div>
        </form>

        {engineError && (
          <div className="px-3 py-2 rounded-xl bg-red-500/10 border border-red-500/30 text-xs text-red-400">
            {engineError}
          </div>
        )}

        <div className="overflow-x-auto">
          <table className="w-full text-right text-xs">
            <thead>
              <tr className="border-b border-[var(--af-border)] text-[var(--af-text-subtle)] text-[11px]">
                <th className="py-2 px-3">المحرك</th>
                <th className="py-2 px-3">التصنيف</th>
                <th className="py-2 px-3">App ID</th>
                <th className="py-2 px-3">العُقد (Img / Prompt / Style)</th>
                <th className="py-2 px-3">النقاط / التكلفة</th>
                <th className="py-2 px-3">إجراءات</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--af-border)]">
              {engines.length === 0 ? (
                <tr>
                  <td
                    colSpan={6}
                    className="py-6 text-center text-[var(--af-text-muted)] text-xs"
                  >
                    لا توجد محركات مضافة بعد.
                  </td>
                </tr>
              ) : (
                engines.map((eng) => (
                  <tr key={eng.id} className="hover:bg-[var(--af-surface-2)]/50">
                    <td className="py-2.5 px-3">
                      <div className="flex items-center gap-2">
                        {eng.preview_image_url && (
                          /* eslint-disable-next-line @next/next/no-img-element */
                          <img
                            src={eng.preview_image_url}
                            alt={eng.name}
                            className="w-8 h-8 rounded-lg object-cover border border-[var(--af-border)] shrink-0"
                          />
                        )}
                        <div className="min-w-0">
                          <div className="font-bold text-[var(--af-text)]">{eng.name}</div>
                          {eng.description && (
                            <div className="text-[10px] text-[var(--af-text-muted)] truncate max-w-[220px]">
                              {eng.description}
                            </div>
                          )}
                        </div>
                      </div>
                    </td>
                    <td className="py-2.5 px-3">
                      <div className="flex flex-col gap-1 items-start">
                        <span className="px-2 py-0.5 rounded-full bg-[var(--af-surface-2)] border border-[var(--af-border)] text-[10px] font-mono text-[var(--af-text-muted)]">
                          {eng.category}
                        </span>
                        <span className="text-[10px] font-mono text-[var(--af-text-subtle)]">
                          {eng.mode === 'text-to-image' ? 'text-to-image' : 'image-to-image'}
                        </span>
                      </div>
                    </td>
                    <td className="py-2.5 px-3 font-mono text-[11px] text-[var(--af-text-muted)] max-w-[200px] truncate" dir="ltr" title={eng.endpoint_url || eng.app_id || ''}>
                      {eng.endpoint_url
                        ? eng.endpoint_url.replace(/^https?:\/\/[^/]+/, '')
                        : eng.app_id || '—'}
                    </td>
                    <td className="py-2.5 px-3 font-mono text-[11px] text-[var(--af-text-muted)]" dir="ltr">
                      {eng.image_node_id || '—'} / {eng.prompt_node_id || '—'} /{' '}
                      {eng.style_node_id || '—'}
                    </td>
                    <td className="py-2.5 px-3">
                      <span className="font-bold text-[var(--af-accent)]">
                        {eng.credit_cost}
                      </span>
                      <span className="text-[10px] text-[var(--af-text-subtle)] font-mono mr-1.5" dir="ltr">
                        (${Number(eng.cost_usd ?? 0.07).toFixed(3)})
                      </span>
                    </td>
                    <td className="py-2.5 px-3">
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() =>
                            handleToggleEngine(eng.id, { is_pinned: !eng.is_pinned })
                          }
                          title={eng.is_pinned ? 'إلغاء التثبيت' : 'تثبيت في Pinned'}
                          className={`p-1.5 rounded-lg border cursor-pointer ${
                            eng.is_pinned
                              ? 'bg-[var(--af-accent)]/15 border-[var(--af-accent)]/40 text-[var(--af-accent)]'
                              : 'bg-[var(--af-surface-2)] border-[var(--af-border)] text-[var(--af-text-subtle)]'
                          }`}
                        >
                          <Pin className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            handleToggleEngine(eng.id, { is_active: !eng.is_active })
                          }
                          title={eng.is_active ? 'تعطيل المحرك' : 'تفعيل المحرك'}
                          className={`p-1.5 rounded-lg border cursor-pointer ${
                            eng.is_active
                              ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-400'
                              : 'bg-[var(--af-surface-2)] border-[var(--af-border)] text-[var(--af-text-subtle)]'
                          }`}
                        >
                          <Power className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteEngine(eng.id)}
                          title="حذف المحرك"
                          className="p-1.5 rounded-lg bg-[var(--af-surface-2)] border border-[var(--af-border)] text-[var(--af-text-subtle)] hover:text-red-400 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Shared Board Items Management */}
      <div className="rounded-2xl bg-[var(--af-surface)] border border-[var(--af-border)] p-4 space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-xs font-bold text-[var(--af-text)]">
            المحتوى المشترك على اللوحة ({sharedItems.length})
          </h3>
          <button
            type="button"
            onClick={onOpenShare}
            className="text-[11px] font-semibold text-[var(--af-accent)] hover:underline cursor-pointer"
          >
            + إضافة مشاركة
          </button>
        </div>

        <div className="space-y-2 max-h-60 overflow-y-auto arch-scroll">
          {sharedItems.map((item) => (
            <div
              key={item.id}
              className="flex items-start justify-between gap-2 px-3 py-2.5 rounded-xl bg-[var(--af-surface-2)] border border-[var(--af-border)] text-xs"
            >
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <span className="px-1.5 py-0.5 rounded bg-[var(--af-accent)]/15 text-[var(--af-accent)] text-[10px] font-bold">
                    {item.kind === 'flow' ? 'مسار Flow' : 'برومبت'}
                  </span>
                  <span className="font-bold text-[var(--af-text)] truncate">
                    {item.title}
                  </span>
                </div>
                <p className="text-[11px] text-[var(--af-text-muted)] truncate mt-0.5">
                  {item.description}
                </p>
              </div>
              <button
                type="button"
                onClick={() => removeSharedItem(item.id)}
                title="حذف من اللوحة"
                className="p-1 text-[var(--af-text-subtle)] hover:text-red-400 cursor-pointer shrink-0"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
