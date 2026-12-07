'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowUp,
  Check,
  ChevronDown,
  Copy,
  Layers,
  LogIn,
  LogOut,
  Mic,
  Moon,
  Paperclip,
  Plug,
  Search,
  Sparkles,
  Sun,
  X,
} from 'lucide-react';
import { SPACE_TEMPLATES, type SpaceTemplate } from '@/lib/templates';
import { compressImageToObjectUrl } from '@/lib/imageCompression';
import type { PublicAiEngine } from '@/lib/ai/engines';
import {
  DEFAULT_HOME_SECTIONS,
  type HomeSectionConfig,
  type HomeSectionKey,
} from '@/lib/ai/homeLayout';
import { useWorkflowStore } from '@/store/workflowStore';
import { useAuthStore } from '@/store/authStore';
import Link from 'next/link';
import { LightboxModal } from './LightboxModal';
import { InstructorPanel } from './InstructorPanel';
import { StudentAuthModal } from './StudentAuthModal';
import { ShareModal } from './ShareModal';
import { ApiSettingsModal } from './ApiSettingsModal';
import { RedeemCodeModal } from './RedeemCodeModal';
import { CreditBalancePopover } from './CreditBalancePopover';
import type { AppNode, GeneratorModel } from '@/types/workflow';

type SharedBoardItem = ReturnType<typeof useWorkflowStore.getState>['sharedItems'][number];

type DashboardTab = 'home' | 'templates' | 'instructor';
type SmartModeId = 'exterior' | 'interior' | 'sketch' | 'upscale4k';

const SMART_MODES: {
  id: SmartModeId;
  label: string;
  templateId: string;
}[] = [
  { id: 'exterior', label: 'رندر خارجي', templateId: 'modern-villa-4k' },
  {
    id: 'interior',
    label: 'تصميم داخلي',
    templateId: 'daylight-interior-refine',
  },
  {
    id: 'sketch',
    label: 'سكتش إلى رندر',
    templateId: 'sketch-to-render-flow',
  },
  { id: 'upscale4k', label: 'رفع دقة 4K', templateId: 'modern-villa-4k' },
];

const TEMPLATE_DISPLAY: Record<
  string,
  { title: string; subtitle: string; cost: string }
> = {
  'modern-villa-4k': {
    title: 'فيلا خارجية 4K',
    subtitle: 'إظهار خارجي واقعي متكامل مع مقارنة قبل وبعد.',
    cost: 'تبدأ من 7 نقاط',
  },
  'daylight-interior-refine': {
    title: 'تصميم داخلي نهاري',
    subtitle: 'تحسين الإضاءة الطبيعية وتوزيع الخامات الداخلية.',
    cost: 'تبدأ من 7 نقاط',
  },
  'sketch-to-render-flow': {
    title: 'سكتش إلى رندر',
    subtitle: 'تحويل الكتلة الأولية إلى منظور معماري واقعي.',
    cost: 'تبدأ من 7 نقاط',
  },
  'multi-style-list-study': {
    title: 'مقارنة 4 بدائل خامات',
    subtitle: 'اختبار أربعة اتجاهات سريعة لمواد الإكساء والواجهات.',
    cost: 'تبدأ من 7 نقاط',
  },
};

function getSpacePreviewImage(spaceNodes: AppNode[]): string | null {
  for (let i = spaceNodes.length - 1; i >= 0; i--) {
    const n = spaceNodes[i];
    if (
      (n.type === 'imageUpscalerNode' || n.type === 'imageGeneratorNode') &&
      n.data.outputUrl
    ) {
      return n.data.outputUrl;
    }
    if (n.type === 'mediaUploadNode' && n.data.imageUrl) {
      return n.data.imageUrl;
    }
  }
  return null;
}

export function HomeDashboard() {
  const [tab, setTab] = useState<DashboardTab>('home');
  const [search, setSearch] = useState('');
  const [promptInput, setPromptInput] = useState('');
  const [smartMode, setSmartMode] = useState<SmartModeId>('exterior');
  const [selectedEngineId, setSelectedEngineId] = useState<string | null>(null);
  const [dynamicEngines, setDynamicEngines] = useState<PublicAiEngine[]>([]);
  const [homeSections, setHomeSections] = useState<HomeSectionConfig[]>(
    DEFAULT_HOME_SECTIONS
  );
  const [copiedPromptId, setCopiedPromptId] = useState<string | null>(null);
  const [modeMenuOpen, setModeMenuOpen] = useState(false);
  const [attachedImage, setAttachedImage] = useState<{
    dataUrl: string;
    fileName: string;
    dimensions: string;
    sizeLabel: string;
  } | null>(null);

  const [authOpen, setAuthOpen] = useState(false);
  const [shareOpen, setShareOpen] = useState(false);
  const [apiSettingsOpen, setApiSettingsOpen] = useState(false);
  const [redeemOpen, setRedeemOpen] = useState(false);
  const [userMenuOpen, setUserMenuOpen] = useState(false);

  const userMenuRef = useRef<HTMLDivElement>(null);
  const modeMenuRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const authUser = useAuthStore((s) => s.user);
  const availableCredits = useAuthStore((s) => s.availableCredits);
  const isAdmin = useAuthStore((s) => s.isAdmin);
  const signOut = useAuthStore((s) => s.signOut);

  const theme = useWorkflowStore((s) => s.theme);
  const toggleTheme = useWorkflowStore((s) => s.toggleTheme);
  const spaces = useWorkflowStore((s) => s.spaces);
  const activeSpaceId = useWorkflowStore((s) => s.activeSpaceId);
  const projectTitle = useWorkflowStore((s) => s.projectTitle);
  const nodes = useWorkflowStore((s) => s.nodes);
  const sharedItems = useWorkflowStore((s) => s.sharedItems);
  const setView = useWorkflowStore((s) => s.setView);
  const createNewSpace = useWorkflowStore((s) => s.createNewSpace);
  const switchSpace = useWorkflowStore((s) => s.switchSpace);
  const loadTemplate = useWorkflowStore((s) => s.loadTemplate);
  const showToast = useWorkflowStore((s) => s.showToast);

  useEffect(() => {
    if (tab === 'instructor') return;
    let active = true;
    (async () => {
      try {
        const [engRes, layoutRes] = await Promise.all([
          fetch('/api/engines', { cache: 'no-store' }),
          fetch('/api/home-layout', { cache: 'no-store' }),
        ]);
        if (!active) return;
        if (engRes.ok) {
          const json = (await engRes.json()) as { ok?: boolean; engines?: PublicAiEngine[] };
          if (active && json.ok && Array.isArray(json.engines)) {
            setDynamicEngines(json.engines);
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
      } catch {
        // ignore fetch errors
      }
    })();
    return () => {
      active = false;
    };
  }, [tab]);

  useEffect(() => {
    if (!userMenuOpen && !modeMenuOpen) return;
    const onPointerDown = (e: PointerEvent) => {
      if (userMenuOpen && !userMenuRef.current?.contains(e.target as Node)) {
        setUserMenuOpen(false);
      }
      if (modeMenuOpen && !modeMenuRef.current?.contains(e.target as Node)) {
        setModeMenuOpen(false);
      }
    };
    window.addEventListener('pointerdown', onPointerDown);
    return () => window.removeEventListener('pointerdown', onPointerDown);
  }, [userMenuOpen, modeMenuOpen]);

  const displayName = authUser
    ? authUser.fullName?.trim() || authUser.email.split('@')[0] || 'مبدع'
    : 'زائر';
  const avatarInitial = displayName.charAt(0).toUpperCase();

  const q = search.trim().toLowerCase();

  const filteredTemplates = useMemo(() => {
    return SPACE_TEMPLATES.filter((t) => {
      if (!q) return true;
      const meta = TEMPLATE_DISPLAY[t.id];
      return (
        t.title.toLowerCase().includes(q) ||
        t.subtitle.toLowerCase().includes(q) ||
        (meta?.title.toLowerCase().includes(q) ?? false) ||
        (meta?.subtitle.toLowerCase().includes(q) ?? false)
      );
    });
  }, [q]);

  const filteredEngines = useMemo(() => {
    return dynamicEngines.filter((eng) => {
      if (!q) return true;
      return (
        eng.name.toLowerCase().includes(q) ||
        eng.description.toLowerCase().includes(q) ||
        eng.category.toLowerCase().includes(q)
      );
    });
  }, [dynamicEngines, q]);

  const homeEngines = useMemo(() => {
    return filteredEngines.filter((eng) => eng.show_on_home !== false);
  }, [filteredEngines]);

  const filteredSharedItems = useMemo(() => {
    return sharedItems.filter((item) => {
      if (!q) return true;
      return (
        item.title.toLowerCase().includes(q) ||
        item.description.toLowerCase().includes(q) ||
        (item.promptText?.toLowerCase().includes(q) ?? false)
      );
    });
  }, [sharedItems, q]);

  const filteredSpaces = useMemo(() => {
    return spaces.filter((sp) => {
      const name = sp.id === activeSpaceId ? projectTitle : sp.title;
      return !q || name.toLowerCase().includes(q);
    });
  }, [spaces, activeSpaceId, projectTitle, q]);

  const handleEmptySpace = () => {
    createNewSpace('مساحة عمل جديدة');
    setView('canvas');
  };

  const handleOpenSpace = (spaceId: string) => {
    switchSpace(spaceId);
    setView('canvas');
  };

  const handleOpenTemplate = (tpl: SpaceTemplate) => {
    const meta = TEMPLATE_DISPLAY[tpl.id];
    loadTemplate({
      ...tpl,
      title: meta?.title ?? tpl.title,
      thumbnail: tpl.thumbnail,
    });
    setView('canvas');
  };

  const launchEngineInCanvas = (eng: PublicAiEngine, customPrompt?: string) => {
    const useSketchFlow = Boolean(attachedImage) || eng.category === 'relight';
    const baseTemplate =
      SPACE_TEMPLATES.find((t) =>
        t.id === (useSketchFlow ? 'sketch-to-render-flow' : 'modern-villa-4k')
      ) ?? SPACE_TEMPLATES[0];

    const effectivePrompt = customPrompt?.trim() || eng.default_prompt?.trim() || '';
    const injectedNodes: AppNode[] = baseTemplate.nodes.map((node) => {
      if (node.type === 'textNode' && effectivePrompt) {
        return {
          ...node,
          data: {
            ...node.data,
            text: effectivePrompt,
          },
        };
      }
      if (node.type === 'mediaUploadNode' && attachedImage) {
        return {
          ...node,
          data: {
            ...node.data,
            imageUrl: attachedImage.dataUrl,
            fileName: attachedImage.fileName,
            dimensions: attachedImage.dimensions,
            fileSizeLabel: attachedImage.sizeLabel,
          },
        };
      }
      if (node.type === 'imageGeneratorNode') {
        return {
          ...node,
          data: {
            ...node.data,
            model: eng.name as GeneratorModel,
            engineId: eng.id,
            engineName: eng.name,
            engineCost: eng.credit_cost,
            engineDefaultPrompt: eng.default_prompt ?? undefined,
            provider: 'runninghub',
            ...(effectivePrompt ? { prompt: effectivePrompt } : {}),
          },
        };
      }
      return node;
    });

    createNewSpace(eng.name);
    loadTemplate({
      ...baseTemplate,
      title: eng.name,
      nodes: injectedNodes,
    });
    setView('canvas');
  };

  const handleLaunchSharedItem = (item: SharedBoardItem) => {
    if (item.kind === 'flow' && item.nodes && item.nodes.length > 0) {
      createNewSpace(item.title);
      loadTemplate({
        id: `shared-${item.id}`,
        title: item.title,
        subtitle: item.description,
        category: 'Exterior',
        thumbnail: '',
        nodes: item.nodes,
        edges: item.edges ?? [],
      });
      setView('canvas');
      return;
    }

    const baseTemplate =
      SPACE_TEMPLATES.find((t) => t.id === 'modern-villa-4k') ?? SPACE_TEMPLATES[0];
    const promptVal = item.promptText?.trim() || item.description || '';
    const injectedNodes: AppNode[] = baseTemplate.nodes.map((node) => {
      if (node.type === 'textNode' && promptVal) {
        return { ...node, data: { ...node.data, text: promptVal } };
      }
      if (node.type === 'imageGeneratorNode' && promptVal) {
        return { ...node, data: { ...node.data, prompt: promptVal } };
      }
      return node;
    });

    createNewSpace(item.title);
    loadTemplate({
      ...baseTemplate,
      title: item.title,
      nodes: injectedNodes,
    });
    setView('canvas');
  };

  const handleCopySharedPrompt = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedPromptId(id);
      showToast('تم نسخ البرومبت إلى الحافظة', 'success');
      setTimeout(() => setCopiedPromptId(null), 1800);
    } catch {
      showToast('تعذر نسخ البرومبت', 'error');
    }
  };

  const handleAttachFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      showToast('يرجى اختيار ملف صورة صالح (PNG, JPG, WebP)', 'error');
      return;
    }
    try {
      const compressed = await compressImageToObjectUrl(file);
      setAttachedImage({
        dataUrl: compressed.objectUrl,
        fileName: file.name,
        dimensions: `${compressed.width}×${compressed.height}`,
        sizeLabel: compressed.sizeLabel,
      });
    } catch {
      showToast('تعذر معالجة الصورة المرفقة', 'error');
    }
  };

  const handleSmartLaunch = () => {
    const selectedEngine = selectedEngineId
      ? dynamicEngines.find((e) => e.id === selectedEngineId)
      : null;

    if (selectedEngine) {
      launchEngineInCanvas(selectedEngine, promptInput.trim());
      return;
    }

    const chosenMode = SMART_MODES.find((m) => m.id === smartMode) ?? SMART_MODES[0];
    const targetTemplateId = attachedImage
      ? 'sketch-to-render-flow'
      : chosenMode.templateId;
    const baseTemplate =
      SPACE_TEMPLATES.find((t) => t.id === targetTemplateId) ?? SPACE_TEMPLATES[0];

    const cleanPrompt = promptInput.trim();
    const injectedNodes: AppNode[] = baseTemplate.nodes.map((node) => {
      if (node.type === 'textNode' && cleanPrompt) {
        return {
          ...node,
          data: {
            ...node.data,
            text: cleanPrompt,
          },
        };
      }
      if (node.type === 'mediaUploadNode' && attachedImage) {
        return {
          ...node,
          data: {
            ...node.data,
            imageUrl: attachedImage.dataUrl,
            fileName: attachedImage.fileName,
            dimensions: attachedImage.dimensions,
            fileSizeLabel: attachedImage.sizeLabel,
          },
        };
      }
      return node;
    });

    createNewSpace('مساحة عمل جديدة');
    loadTemplate({
      ...baseTemplate,
      title: 'مساحة عمل جديدة',
      nodes: injectedNodes,
    });
    setView('canvas');
  };

  const handleTryShowcase = () => {
    const sketchTpl =
      SPACE_TEMPLATES.find((t) => t.id === 'sketch-to-render-flow') ??
      SPACE_TEMPLATES[0];
    handleOpenTemplate(sketchTpl);
  };

  const formatUpdatedAt = (ts: number) => {
    if (!ts) return 'الآن';
    try {
      return new Date(ts).toLocaleDateString('ar-EG', {
        month: 'short',
        day: 'numeric',
      });
    } catch {
      return 'محدث';
    }
  };

  const activeModeObj =
    SMART_MODES.find((m) => m.id === smartMode) ?? SMART_MODES[0];
  const activeEngineObj = selectedEngineId
    ? dynamicEngines.find((e) => e.id === selectedEngineId) ?? null
    : null;

  return (
    <div
      dir="rtl"
      className="min-h-screen h-screen w-screen overflow-y-auto arch-scroll bg-[#F7F7F8] text-[#111113] dark:bg-[#141416] dark:text-[#F4F4F5] font-sans antialiased selection:bg-[#F97316] selection:text-[#111214] flex flex-col transition-colors duration-150"
    >
      {/* Hidden File Input for Smart Launcher */}
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={handleAttachFile}
      />

      {/* 1. SLIM TOP BAR (h-14, max-w-[1520px]) */}
      <header className="sticky top-0 z-30 w-full h-14 bg-[#F7F7F8]/95 dark:bg-[#141416]/95 backdrop-blur-md border-b border-[#E4E4E7] dark:border-[#28282D] shrink-0">
        <div className="w-full max-w-[1520px] mx-auto h-full px-6 lg:px-10 flex items-center justify-between gap-4">
          {/* Right Side (RTL Start): ArchFlow Logo + Calm Tabs */}
          <div className="flex items-center gap-6 sm:gap-8">
            <button
              type="button"
              onClick={() => setTab('home')}
              className="flex items-center gap-2 rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F97316] cursor-pointer"
            >
              <span className="w-7 h-7 rounded-md bg-[#F97316] text-[#111214] flex items-center justify-center shrink-0">
                <Layers className="w-4 h-4 stroke-[2.25]" />
              </span>
              <span className="text-[14px] font-semibold tracking-tight text-[#111113] dark:text-[#F4F4F5]">
                ArchFlow
              </span>
            </button>

            <nav aria-label="التنقل الرئيسي" className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => setTab('home')}
                className={`px-3 py-1 rounded-full text-[12px] font-medium transition-colors duration-150 cursor-pointer border ${
                  tab === 'home'
                    ? 'bg-[#FFFFFF] dark:bg-[#1B1B1F] border-[#E4E4E7] dark:border-[#28282D] text-[#111113] dark:text-[#F4F4F5]'
                    : 'bg-transparent border-transparent text-[#52525B] dark:text-[#A1A1AA] hover:text-[#111113] dark:hover:text-[#F4F4F5]'
                }`}
              >
                الرئيسية
              </button>
              <button
                type="button"
                onClick={() => setTab('templates')}
                className={`px-3 py-1 rounded-full text-[12px] font-medium transition-colors duration-150 cursor-pointer border ${
                  tab === 'templates'
                    ? 'bg-[#FFFFFF] dark:bg-[#1B1B1F] border-[#E4E4E7] dark:border-[#28282D] text-[#111113] dark:text-[#F4F4F5]'
                    : 'bg-transparent border-transparent text-[#52525B] dark:text-[#A1A1AA] hover:text-[#111113] dark:hover:text-[#F4F4F5]'
                }`}
              >
                القوالب
              </button>
              {isAdmin && (
                <button
                  type="button"
                  onClick={() => setTab('instructor')}
                  className={`px-3 py-1 rounded-full text-[12px] font-medium transition-colors duration-150 cursor-pointer border ${
                    tab === 'instructor'
                      ? 'bg-[#FFFFFF] dark:bg-[#1B1B1F] border-[#E4E4E7] dark:border-[#28282D] text-[#111113] dark:text-[#F4F4F5]'
                      : 'bg-transparent border-transparent text-[#52525B] dark:text-[#A1A1AA] hover:text-[#111113] dark:hover:text-[#F4F4F5]'
                  }`}
                >
                  لوحة المدرب
                </button>
              )}
            </nav>
          </div>

          {/* Left Side (RTL End): Credit Balance Popover (logged-in only) + Theme Toggle + Account Menu */}
          <div className="flex items-center gap-2">
            {authUser && (
              <CreditBalancePopover
                onOpenTopUp={() => setRedeemOpen(true)}
                fallbackCredits={availableCredits}
              />
            )}

            <button
              type="button"
              onClick={toggleTheme}
              aria-label="تبديل الوضع الليلي والنهاري"
              className="inline-flex items-center justify-center w-8 h-8 rounded-full bg-[#FFFFFF] dark:bg-[#1B1B1F] border border-[#E4E4E7] dark:border-[#28282D] hover:border-[#D4D4D8] dark:hover:border-[#3A3A42] text-[#52525B] dark:text-[#A1A1AA] hover:text-[#111113] dark:hover:text-[#F4F4F5] transition-colors cursor-pointer"
            >
              {theme === 'dark' ? (
                <Sun className="w-4 h-4" />
              ) : (
                <Moon className="w-4 h-4" />
              )}
            </button>

            {authUser ? (
              <div ref={userMenuRef} className="relative">
                <button
                  type="button"
                  onClick={() => setUserMenuOpen((v) => !v)}
                  className="inline-flex items-center gap-1.5 pl-3 pr-1 py-1 rounded-full bg-[#FFFFFF] dark:bg-[#1B1B1F] border border-[#E4E4E7] dark:border-[#28282D] hover:border-[#D4D4D8] dark:hover:border-[#3A3A42] text-[#111113] dark:text-[#F4F4F5] transition-colors cursor-pointer"
                >
                  <span className="w-6 h-6 rounded-full bg-[#EEEEF0] dark:bg-[#1C1C22] border border-[#D4D4D8] dark:border-[#3A3A42] flex items-center justify-center text-[11px] font-semibold">
                    {avatarInitial}
                  </span>
                  <span className="text-[12px] font-medium max-w-[110px] truncate">
                    {displayName}
                  </span>
                  <ChevronDown className="w-3.5 h-3.5 text-[#52525B] dark:text-[#A1A1AA]" />
                </button>

                {userMenuOpen && (
                  <div className="absolute left-0 top-full mt-1.5 w-52 rounded-xl border border-[#E4E4E7] dark:border-[#28282D] bg-[#FFFFFF] dark:bg-[#1B1B1F] shadow-xl p-1.5 z-50">
                    <div className="px-2.5 py-2 border-b border-[#E4E4E7] dark:border-[#28282D]">
                      <div className="text-xs font-semibold truncate">
                        {displayName}
                      </div>
                      <div
                        dir="ltr"
                        className="text-[11px] text-[#52525B] dark:text-[#A1A1AA] truncate text-right"
                      >
                        {authUser.email}
                      </div>
                    </div>

                    {isAdmin && (
                      <>
                        <Link
                          href="/admin"
                          onClick={() => setUserMenuOpen(false)}
                          className="w-full flex items-center gap-2 px-2.5 py-2 rounded-lg text-xs text-[#F97316] font-semibold hover:bg-[#EEEEF0] dark:hover:bg-[#1C1C22]"
                        >
                          <Layers className="w-3.5 h-3.5" />
                          <span>لوحة الإدارة (/admin)</span>
                        </Link>
                        <button
                          type="button"
                          onClick={() => {
                            setUserMenuOpen(false);
                            setApiSettingsOpen(true);
                          }}
                          className="w-full flex items-center gap-2 px-2.5 py-2 rounded-lg text-xs text-[#52525B] dark:text-[#A1A1AA] hover:text-[#111113] dark:hover:text-[#F4F4F5] hover:bg-[#EEEEF0] dark:hover:bg-[#1C1C22] cursor-pointer"
                        >
                          <Plug className="w-3.5 h-3.5" />
                          <span>إعدادات API</span>
                        </button>
                      </>
                    )}

                    <button
                      type="button"
                      onClick={async () => {
                        setUserMenuOpen(false);
                        await signOut();
                      }}
                      className="w-full flex items-center gap-2 px-2.5 py-2 rounded-lg text-xs text-red-500 hover:bg-red-500/10 cursor-pointer"
                    >
                      <LogOut className="w-3.5 h-3.5" />
                      <span>تسجيل الخروج</span>
                    </button>
                  </div>
                )}
              </div>
            ) : (
              <Link
                href="/login"
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[#F97316] hover:bg-[#FB923C] text-[#111214] text-[12px] font-bold transition-colors shadow-md shadow-orange-500/20"
              >
                <LogIn className="w-3.5 h-3.5" />
                <span>تسجيل الدخول</span>
              </Link>
            )}
          </div>
        </div>
      </header>

      {/* MAIN CONTENT */}
      <main className="flex-1 w-full max-w-[1520px] mx-auto px-6 lg:px-10 py-8 flex flex-col gap-10">
        {!authUser && tab === 'home' && (
          <section
            aria-label="الشفافية والتجربة المجانية"
            className="w-full max-w-4xl mx-auto rounded-3xl bg-gradient-to-br from-[#F97316]/12 via-[#FFFFFF] to-[#FFFFFF] dark:from-[#F97316]/15 dark:via-[#1B1B1F] dark:to-[#1B1B1F] border border-[#F97316]/30 p-6 sm:p-8 flex flex-col items-center text-center gap-4 shadow-xl"
          >
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#F97316]/15 border border-[#F97316]/30 text-[11px] font-bold text-[#F97316]">
              <Sparkles className="w-3.5 h-3.5" />
              <span>ArchFlow Studio • شفافية كاملة للطلاب والمعماريين</span>
            </div>
            <h2 className="text-lg sm:text-2xl font-bold leading-relaxed text-[#111113] dark:text-[#F4F4F5] max-w-2xl">
              لا نبيعك اشتراكاً مفتوحاً وهمياً يُبطئ عملك في الخفاء — رصيدك ملكك للأبد وبشفافية كاملة لتكلفة كل لقطة
            </h2>
            <p className="text-xs sm:text-sm text-[#52525B] dark:text-[#A1A1AA] max-w-xl">
              جرّب محركات الإظهار المعماري الحديثة (Flux 3 Klein و Flux 3 و Nano Banana Pro 4K) مع أداة استخراج البرومبت المجانية دون أي قيود شهرية.
            </p>
            <Link
              href="/login"
              className="mt-1 inline-flex items-center justify-center gap-2 px-7 py-3 rounded-2xl bg-[#F97316] hover:bg-[#FB923C] text-[#111214] text-sm font-extrabold shadow-lg shadow-orange-500/25 transition-all"
            >
              <span>سجّل دخولك واحصل على 20 كريديت مجانية الآن ←</span>
            </Link>
          </section>
        )}

        {isAdmin && tab === 'instructor' ? (
          <InstructorPanel onOpenShare={() => setShareOpen(true)} />
        ) : (() => {
          const renderSection = (key: HomeSectionKey): React.ReactNode => {
            switch (key) {
              case 'quick_prompt':
                return (
                  <section
                    key="quick_prompt"
                    aria-label="المشغّل الذكي"
                    className="w-full py-2 flex flex-col items-center gap-4"
                  >
                    <div className="w-full max-w-4xl mx-auto flex flex-col gap-4">
                      {/* Top Row: Calm Greeting on Right + 2 Pill Actions on Left */}
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <h1 className="text-[22px] sm:text-[24px] leading-8 font-semibold tracking-tight text-[#111113] dark:text-[#F4F4F5]">
                          مرحباً {displayName}.. ماذا سنُظهر اليوم؟
                        </h1>

                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            onClick={handleEmptySpace}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#FFFFFF] dark:bg-[#1B1B1F] border border-[#E4E4E7] dark:border-[#28282D] hover:border-[#D4D4D8] dark:hover:border-[#3A3A42] text-[12px] font-medium text-[#52525B] dark:text-[#A1A1AA] hover:text-[#111113] dark:hover:text-[#F4F4F5] transition-colors cursor-pointer"
                          >
                            <span>+ مساحة عُقدية فارغة</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => fileInputRef.current?.click()}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#FFFFFF] dark:bg-[#1B1B1F] border border-[#E4E4E7] dark:border-[#28282D] hover:border-[#D4D4D8] dark:hover:border-[#3A3A42] text-[12px] font-medium text-[#52525B] dark:text-[#A1A1AA] hover:text-[#111113] dark:hover:text-[#F4F4F5] transition-colors cursor-pointer"
                          >
                            <span>+ ارفع سكتش أو لقطة 3D</span>
                          </button>
                        </div>
                      </div>

                      {/* Calm Prompt Input Box */}
                      <div className="w-full rounded-2xl bg-[#FFFFFF] dark:bg-[#1B1B1F] border border-[#E4E4E7] dark:border-[#28282D] focus-within:border-[#D4D4D8] dark:focus-within:border-[#3A3A42] p-4 flex flex-col gap-3 transition-colors">
                        {attachedImage && (
                          <div className="flex items-center gap-3 p-2 rounded-xl bg-[#EEEEF0] dark:bg-[#1C1C22] border border-[#E4E4E7] dark:border-[#28282D] w-fit">
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img
                              src={attachedImage.dataUrl}
                              alt={attachedImage.fileName}
                              className="w-12 h-12 rounded-lg object-cover border border-[#E4E4E7] dark:border-[#28282D]"
                            />
                            <div className="text-[11px] space-y-0.5">
                              <div className="font-medium text-[#111113] dark:text-[#F4F4F5] max-w-[160px] truncate">
                                {attachedImage.fileName}
                              </div>
                              <div className="text-[#52525B] dark:text-[#A1A1AA]">
                                {attachedImage.dimensions} • {attachedImage.sizeLabel}
                              </div>
                            </div>
                            <button
                              type="button"
                              onClick={() => setAttachedImage(null)}
                              aria-label="إزالة الصورة المرفقة"
                              className="p-1 rounded-full text-[#52525B] dark:text-[#A1A1AA] hover:text-red-500 cursor-pointer"
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        )}

                        <textarea
                          rows={3}
                          value={promptInput}
                          onChange={(e) => setPromptInput(e.target.value)}
                          onKeyDown={(e) => {
                            if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
                              e.preventDefault();
                              handleSmartLaunch();
                            }
                          }}
                          aria-label="اوصف اللقطة المعمارية"
                          placeholder="اوصف اللقطة المعمارية التي تريدها أو أرفق سكتش لنبني لك مسار العُقد تلقائياً..."
                          className="w-full bg-transparent border-0 p-0 text-[14px] leading-[22px] text-[#111113] dark:text-[#F4F4F5] placeholder:text-[#71717A] dark:placeholder:text-[#828995] focus:outline-none focus:ring-0 resize-none"
                        />

                        {/* Bottom Toolbar Inside Prompt Box */}
                        <div className="flex items-center justify-between gap-3 pt-2.5 border-t border-[#E4E4E7] dark:border-[#28282D]">
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => fileInputRef.current?.click()}
                              aria-label="إرفاق صورة"
                              title="إرفاق سكتش أو صورة مرجعية"
                              className="inline-flex items-center justify-center w-8 h-8 rounded-full bg-[#EEEEF0]/80 dark:bg-[#1C1C22]/70 hover:bg-[#EEEEF0] dark:hover:bg-[#1C1C22] text-[#52525B] dark:text-[#A1A1AA] hover:text-[#111113] dark:hover:text-[#F4F4F5] transition-colors cursor-pointer"
                            >
                              <Paperclip className="w-4 h-4" />
                            </button>

                            <button
                              type="button"
                              onClick={() =>
                                showToast('الإدخال الصوتي غير مفعّل بعد', 'info')
                              }
                              aria-label="إدخال صوتي"
                              className="inline-flex items-center justify-center w-8 h-8 rounded-full bg-[#EEEEF0]/80 dark:bg-[#1C1C22]/70 hover:bg-[#EEEEF0] dark:hover:bg-[#1C1C22] text-[#52525B] dark:text-[#A1A1AA] hover:text-[#111113] dark:hover:text-[#F4F4F5] transition-colors cursor-pointer"
                            >
                              <Mic className="w-4 h-4" />
                            </button>

                            {/* Smart Mode Selector */}
                            <div ref={modeMenuRef} className="relative">
                              <button
                                type="button"
                                onClick={() => setModeMenuOpen((v) => !v)}
                                className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#EEEEF0] dark:bg-[#1C1C22] border border-[#E4E4E7] dark:border-[#28282D] hover:border-[#D4D4D8] dark:hover:border-[#3A3A42] text-[#111113] dark:text-[#F4F4F5] transition-colors cursor-pointer"
                              >
                                <span className="text-[12px] font-medium max-w-[190px] truncate">
                                  مسار ذكي: {activeEngineObj ? activeEngineObj.name : activeModeObj.label} ▾
                                </span>
                                <span className="px-2 py-0.5 rounded-full bg-[#F97316]/15 text-[#F97316] text-[11px] font-medium shrink-0">
                                  {activeEngineObj ? `${activeEngineObj.credit_cost} نقاط` : 'جديد'}
                                </span>
                              </button>

                              {modeMenuOpen && (
                                <div className="absolute right-0 bottom-full mb-1.5 w-72 max-h-80 overflow-y-auto arch-scroll rounded-xl border border-[#E4E4E7] dark:border-[#28282D] bg-[#FFFFFF] dark:bg-[#1B1B1F] shadow-xl p-1.5 z-50 space-y-1">
                                  {dynamicEngines.length > 0 && (
                                    <div className="space-y-0.5 pb-1 border-b border-[#E4E4E7] dark:border-[#28282D]">
                                      <div className="px-2.5 py-1 text-[10px] font-bold text-[#71717A] dark:text-[#828995]">
                                        مسارات المدرب الذكية
                                      </div>
                                      {dynamicEngines.map((eng) => {
                                        const isSelected = selectedEngineId === eng.id;
                                        return (
                                          <button
                                            key={eng.id}
                                            type="button"
                                            onClick={() => {
                                              setSelectedEngineId(eng.id);
                                              setModeMenuOpen(false);
                                            }}
                                            className={`w-full text-right px-2.5 py-2 rounded-lg transition-colors cursor-pointer ${
                                              isSelected
                                                ? 'bg-[#F97316]/15 text-[#F97316]'
                                                : 'text-[#111113] dark:text-[#F4F4F5] hover:bg-[#EEEEF0] dark:hover:bg-[#1C1C22]'
                                            }`}
                                          >
                                            <div className="flex items-center justify-between gap-2 text-xs font-semibold">
                                              <span className="truncate">{eng.name}</span>
                                              <span className="shrink-0 font-mono text-[10px] px-1.5 py-0.5 rounded bg-[#F97316]/15 text-[#F97316]">
                                                {eng.credit_cost} نقاط
                                              </span>
                                            </div>
                                            {eng.description && (
                                              <p className="text-[11px] text-[#52525B] dark:text-[#A1A1AA] line-clamp-1 mt-0.5">
                                                {eng.description}
                                              </p>
                                            )}
                                          </button>
                                        );
                                      })}
                                    </div>
                                  )}

                                  <div className="space-y-0.5">
                                    <div className="px-2.5 py-1 text-[10px] font-bold text-[#71717A] dark:text-[#828995]">
                                      أوضاع سريعة
                                    </div>
                                    {SMART_MODES.map((m) => (
                                      <button
                                        key={m.id}
                                        type="button"
                                        onClick={() => {
                                          setSelectedEngineId(null);
                                          setSmartMode(m.id);
                                          setModeMenuOpen(false);
                                        }}
                                        className={`w-full text-right px-2.5 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                                          !selectedEngineId && smartMode === m.id
                                            ? 'bg-[#F97316]/15 text-[#F97316]'
                                            : 'text-[#52525B] dark:text-[#A1A1AA] hover:bg-[#EEEEF0] dark:hover:bg-[#1C1C22] hover:text-[#111113] dark:hover:text-[#F4F4F5]'
                                        }`}
                                      >
                                        {m.label}
                                      </button>
                                    ))}
                                  </div>
                                </div>
                              )}
                            </div>
                          </div>

                          <button
                            type="button"
                            onClick={handleSmartLaunch}
                            aria-label="إرسال وتشغيل المسار"
                            title="تشغيل المسار (Ctrl + Enter)"
                            className="inline-flex items-center justify-center w-8 h-8 rounded-full bg-[#F97316] hover:bg-[#FB923C] text-[#111214] transition-colors cursor-pointer"
                          >
                            <ArrowUp className="w-4 h-4 stroke-[2.25]" />
                          </button>
                        </div>
                      </div>

                      {/* Centered Suggestion Pill Below Prompt Box */}
                      <div className="flex justify-center">
                        <button
                          type="button"
                          onClick={handleTryShowcase}
                          className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-[#FFFFFF] dark:bg-[#1B1B1F] border border-[#E4E4E7] dark:border-[#28282D] hover:border-[#D4D4D8] dark:hover:border-[#3A3A42] text-[12px] font-medium text-[#52525B] dark:text-[#A1A1AA] hover:text-[#111113] dark:hover:text-[#F4F4F5] transition-colors cursor-pointer"
                        >
                          <span>جرّب الآن ← حوّل سكتش إلى رندر 4K بـ 3 عُقد جاهزة</span>
                        </button>
                      </div>
                    </div>
                  </section>
                );

              case 'recent_projects':
                return (
                  <section
                    key="recent_projects"
                    aria-labelledby="projects-heading"
                    className="flex flex-col gap-4"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <h2
                        id="projects-heading"
                        className="text-[16px] leading-6 font-semibold text-[#111113] dark:text-[#F4F4F5]"
                      >
                        مشاريعك الأخيرة
                      </h2>

                      <div className="relative w-full sm:w-64">
                        <Search className="w-4 h-4 text-[#71717A] dark:text-[#828995] absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                        <input
                          type="search"
                          value={search}
                          onChange={(e) => setSearch(e.target.value)}
                          placeholder="ابحث في مشاريعك..."
                          aria-label="ابحث في مشاريعك"
                          className="w-full pr-9 pl-3 py-1.5 rounded-full bg-[#FFFFFF] dark:bg-[#1B1B1F] border border-[#E4E4E7] dark:border-[#28282D] focus:border-[#D4D4D8] dark:focus:border-[#3A3A42] focus:outline-none text-[13px] text-[#111113] dark:text-[#F4F4F5] placeholder:text-[#71717A] dark:placeholder:text-[#828995] transition-colors"
                        />
                      </div>
                    </div>

                    {filteredSpaces.length === 0 ? (
                      <div className="rounded-xl border border-dashed border-[#D4D4D8] dark:border-[#3A3A42] bg-[#FFFFFF]/60 dark:bg-[#1B1B1F]/50 p-10 text-center space-y-3">
                        <div className="text-[14px] font-semibold">
                          لا توجد مشاريع مطابقة
                        </div>
                        <p className="text-[12px] text-[#52525B] dark:text-[#A1A1AA]">
                          أنشئ مساحة عُقدية جديدة أو ابدأ من أحد القوالب بالأسفل.
                        </p>
                        <button
                          type="button"
                          onClick={handleEmptySpace}
                          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#F97316] hover:bg-[#FB923C] text-[#111214] text-[12px] font-semibold transition-colors cursor-pointer"
                        >
                          <span>+ مساحة عُقدية فارغة</span>
                        </button>
                      </div>
                    ) : (
                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 items-stretch">
                        {filteredSpaces.map((sp) => {
                          const isActive = sp.id === activeSpaceId;
                          const title = isActive ? projectTitle : sp.title;
                          const spaceNodes = isActive ? nodes : sp.nodes;
                          const previewUrl = getSpacePreviewImage(spaceNodes);

                          return (
                            <button
                              key={sp.id}
                              type="button"
                              onClick={() => handleOpenSpace(sp.id)}
                              className="group text-right flex flex-col bg-[#FFFFFF] dark:bg-[#1B1B1F] border border-[#E4E4E7] dark:border-[#28282D] hover:border-[#D4D4D8] dark:hover:border-[#3A3A42] rounded-lg overflow-hidden transition-colors h-full cursor-pointer"
                            >
                              <div className="aspect-[16/10] w-full bg-[#EEEEF0] dark:bg-[#1C1C22] overflow-hidden relative">
                                {previewUrl ? (
                                  /* eslint-disable-next-line @next/next/no-img-element */
                                  <img
                                    src={previewUrl}
                                    alt={title}
                                    className="w-full h-full object-cover group-hover:scale-[1.02] transition-transform duration-300"
                                  />
                                ) : (
                                  <div
                                    className="w-full h-full flex items-center justify-center relative"
                                    style={{
                                      backgroundImage:
                                        'radial-gradient(circle, rgba(161,161,170,0.28) 1px, transparent 1px)',
                                      backgroundSize: '14px 14px',
                                    }}
                                  >
                                    <div className="w-16 h-10 rounded border border-dashed border-[#D4D4D8] dark:border-[#3A3A42] flex items-center justify-center text-[10px] font-mono text-[#71717A] dark:text-[#828995]">
                                      {spaceNodes.length} عقد
                                    </div>
                                  </div>
                                )}
                              </div>

                              <div className="flex flex-col flex-1 justify-between p-3 gap-2 w-full">
                                <div className="flex items-center justify-between gap-2 w-full">
                                  <h3
                                    dir="auto"
                                    className="text-[14px] leading-5 font-semibold text-[#111113] dark:text-[#F4F4F5] truncate"
                                  >
                                    {title}
                                  </h3>
                                  {isActive && (
                                    <span className="shrink-0 px-2 py-0.5 rounded-full bg-[#EEEEF0] dark:bg-[#1C1C22] border border-[#E4E4E7] dark:border-[#28282D] text-[#52525B] dark:text-[#A1A1AA] text-[11px] font-medium">
                                      نشط
                                    </span>
                                  )}
                                </div>
                                <span className="text-[12px] text-[#71717A] dark:text-[#828995]">
                                  آخر تعديل: {formatUpdatedAt(sp.updatedAt)}
                                </span>
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </section>
                );

              case 'starter_templates':
                return (
                  <section
                    key="starter_templates"
                    aria-labelledby="templates-heading"
                    className="flex flex-col gap-4"
                  >
                    <div className="flex items-center justify-between gap-4">
                      <h2
                        id="templates-heading"
                        className="text-[16px] leading-6 font-semibold text-[#111113] dark:text-[#F4F4F5]"
                      >
                        ابدأ بقالب معماري
                      </h2>
                      {tab === 'home' && (
                        <button
                          type="button"
                          onClick={() => setTab('templates')}
                          className="text-[12px] font-medium text-[#52525B] dark:text-[#A1A1AA] hover:text-[#111113] dark:hover:text-[#F4F4F5] transition-colors cursor-pointer"
                        >
                          عرض الكل
                        </button>
                      )}
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 items-stretch">
                      {(tab === 'templates'
                        ? filteredTemplates
                        : SPACE_TEMPLATES.slice(0, 4)
                      ).map((tpl) => {
                        const meta = TEMPLATE_DISPLAY[tpl.id];
                        return (
                          <button
                            key={tpl.id}
                            type="button"
                            onClick={() => handleOpenTemplate(tpl)}
                            className="group text-right flex flex-col bg-[#FFFFFF] dark:bg-[#1B1B1F] border border-[#E4E4E7] dark:border-[#28282D] hover:border-[#D4D4D8] dark:hover:border-[#3A3A42] rounded-lg overflow-hidden transition-colors h-full cursor-pointer"
                          >
                            <div className="aspect-[16/10] w-full bg-[#EEEEF0] dark:bg-[#1C1C22] overflow-hidden">
                              {tpl.thumbnail ? (
                                /* eslint-disable-next-line @next/next/no-img-element */
                                <img
                                  src={tpl.thumbnail}
                                  alt={meta?.title ?? tpl.title}
                                  className="w-full h-full object-cover group-hover:scale-[1.02] transition-transform duration-300"
                                />
                              ) : (
                                <div
                                  className="w-full h-full flex items-center justify-center"
                                  style={{
                                    backgroundImage:
                                      'radial-gradient(circle, rgba(161,161,170,0.28) 1px, transparent 1px)',
                                    backgroundSize: '14px 14px',
                                  }}
                                >
                                  <div className="px-2.5 py-1 rounded border border-dashed border-[#D4D4D8] dark:border-[#3A3A42] text-[10px] font-mono text-[#71717A] dark:text-[#828995]">
                                    {tpl.nodes.length} عقد
                                  </div>
                                </div>
                              )}
                            </div>

                            <div className="flex flex-col flex-1 justify-between p-4 gap-3 w-full">
                              <div className="flex flex-col gap-1">
                                <h3 className="text-[14px] leading-5 font-semibold text-[#111113] dark:text-[#F4F4F5]">
                                  {meta?.title ?? tpl.title}
                                </h3>
                                <p className="text-[13px] leading-5 text-[#52525B] dark:text-[#A1A1AA]">
                                  {meta?.subtitle ?? tpl.subtitle}
                                </p>
                              </div>

                              <div className="flex items-center justify-between pt-2.5 border-t border-[#E4E4E7] dark:border-[#28282D] w-full">
                                <span className="font-mono text-[12px] font-medium text-[#71717A] dark:text-[#828995] tabular-nums">
                                  {meta?.cost ?? 'تبدأ من 7 نقاط'}
                                </span>
                                <span className="text-[12px] font-medium text-[#111113] dark:text-[#F4F4F5] group-hover:text-[#F97316] transition-colors">
                                  استخدام ←
                                </span>
                              </div>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </section>
                );

              case 'instructor_engines': {
                const list = tab === 'home' ? homeEngines : filteredEngines;
                if (list.length === 0) return null;
                return (
                  <section
                    key="instructor_engines"
                    aria-labelledby="instructor-engines-heading"
                    className="flex flex-col gap-4"
                  >
                    <div className="flex items-center justify-between gap-4">
                      <div className="flex items-center gap-2">
                        <Sparkles className="w-4 h-4 text-[#F97316]" />
                        <h2
                          id="instructor-engines-heading"
                          className="text-[16px] leading-6 font-semibold text-[#111113] dark:text-[#F4F4F5]"
                        >
                          مسارات وقوالب المدرب المعمارية
                        </h2>
                      </div>
                      {tab === 'home' && (
                        <button
                          type="button"
                          onClick={() => setTab('templates')}
                          className="text-[12px] font-medium text-[#52525B] dark:text-[#A1A1AA] hover:text-[#111113] dark:hover:text-[#F4F4F5] transition-colors cursor-pointer"
                        >
                          عرض الكل
                        </button>
                      )}
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 items-stretch">
                      {list.map((eng) => {
                        const remainingCount = Math.floor(
                          Math.max(0, availableCredits) / Math.max(1, eng.credit_cost)
                        );

                        return (
                          <button
                            key={eng.id}
                            type="button"
                            onClick={() => launchEngineInCanvas(eng)}
                            className="group text-right flex flex-col bg-[#FFFFFF] dark:bg-[#1B1B1F] border border-[#E4E4E7] dark:border-[#28282D] hover:border-[#F97316]/60 rounded-lg overflow-hidden transition-colors h-full cursor-pointer"
                          >
                            <div className="aspect-[16/10] w-full bg-[#EEEEF0] dark:bg-[#1C1C22] overflow-hidden relative">
                              {eng.preview_image_url ? (
                                /* eslint-disable-next-line @next/next/no-img-element */
                                <img
                                  src={eng.preview_image_url}
                                  alt={eng.name}
                                  className="w-full h-full object-cover group-hover:scale-[1.02] transition-transform duration-300"
                                />
                              ) : (
                                <div
                                  className="w-full h-full flex items-center justify-center"
                                  style={{
                                    backgroundImage:
                                      'radial-gradient(circle, rgba(161,161,170,0.28) 1px, transparent 1px)',
                                    backgroundSize: '14px 14px',
                                  }}
                                >
                                  <Sparkles className="w-6 h-6 text-[#F97316]/60" />
                                </div>
                              )}
                              <span className="absolute top-2.5 right-2.5 px-2 py-0.5 rounded-full bg-black/70 text-[10px] font-medium text-emerald-300 border border-white/15">
                                يكفي لـ ~{remainingCount} صورة
                              </span>
                            </div>

                            <div className="flex flex-col flex-1 justify-between p-4 gap-3 w-full">
                              <div className="flex flex-col gap-1">
                                <h3 className="text-[14px] leading-5 font-semibold text-[#111113] dark:text-[#F4F4F5]">
                                  {eng.name}
                                </h3>
                                <p className="text-[13px] leading-5 text-[#52525B] dark:text-[#A1A1AA] line-clamp-2">
                                  {eng.description || 'مسار معماري ذكي جاهز للتشغيل المباشر.'}
                                </p>
                              </div>

                              <div className="flex items-center justify-between pt-2.5 border-t border-[#E4E4E7] dark:border-[#28282D] w-full">
                                <span className="font-mono text-[12px] font-medium text-[#71717A] dark:text-[#828995] tabular-nums">
                                  تبدأ من {eng.credit_cost} نقاط
                                </span>
                                <span className="text-[12px] font-medium text-[#111113] dark:text-[#F4F4F5] group-hover:text-[#F97316] transition-colors">
                                  تشغيل في الكانفاس ←
                                </span>
                              </div>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </section>
                );
              }

              case 'shared_prompts':
                if (filteredSharedItems.length === 0) return null;
                return (
                  <section
                    key="shared_prompts"
                    aria-labelledby="shared-prompts-heading"
                    className="flex flex-col gap-4"
                  >
                    <div className="flex items-center justify-between gap-4">
                      <h2
                        id="shared-prompts-heading"
                        className="text-[16px] leading-6 font-semibold text-[#111113] dark:text-[#F4F4F5]"
                      >
                        البرومبتات والمشاركات المعمارية
                      </h2>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 items-stretch">
                      {filteredSharedItems.map((item) => (
                        <div
                          key={item.id}
                          className="flex flex-col justify-between bg-[#FFFFFF] dark:bg-[#1B1B1F] border border-[#E4E4E7] dark:border-[#28282D] rounded-lg p-4 gap-3"
                        >
                          <div className="space-y-2">
                            <div className="flex items-center justify-between gap-2">
                              <span className="px-2 py-0.5 rounded-full bg-[#F97316]/15 text-[#F97316] text-[10px] font-bold">
                                {item.kind === 'flow' ? 'مسار مشترك' : 'برومبت مشترك'}
                              </span>
                              <span className="text-[11px] text-[#71717A] dark:text-[#828995]">
                                {item.category}
                              </span>
                            </div>
                            <h3 className="text-[14px] leading-5 font-semibold text-[#111113] dark:text-[#F4F4F5]">
                              {item.title}
                            </h3>
                            {item.description && (
                              <p className="text-[12px] leading-5 text-[#52525B] dark:text-[#A1A1AA] line-clamp-2">
                                {item.description}
                              </p>
                            )}
                            {item.promptText && (
                              <p
                                dir="auto"
                                className="text-[11px] leading-relaxed text-[#52525B] dark:text-[#A1A1AA] bg-[#F7F7F8] dark:bg-[#141416] border border-[#E4E4E7] dark:border-[#28282D] rounded-md p-2.5 line-clamp-3 font-mono"
                              >
                                {item.promptText}
                              </p>
                            )}
                          </div>

                          <div className="flex items-center justify-between gap-2 pt-2.5 border-t border-[#E4E4E7] dark:border-[#28282D]">
                            {item.promptText ? (
                              <button
                                type="button"
                                onClick={() =>
                                  handleCopySharedPrompt(item.id, item.promptText!)
                                }
                                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#EEEEF0] dark:bg-[#1C1C22] hover:bg-[#E4E4E7] dark:hover:bg-[#28282D] text-[11px] font-medium text-[#111113] dark:text-[#F4F4F5] transition-colors cursor-pointer"
                              >
                                {copiedPromptId === item.id ? (
                                  <>
                                    <Check className="w-3.5 h-3.5 text-emerald-500" />
                                    <span>تم النسخ</span>
                                  </>
                                ) : (
                                  <>
                                    <Copy className="w-3.5 h-3.5" />
                                    <span>نسخ البرومبت</span>
                                  </>
                                )}
                              </button>
                            ) : (
                              <span />
                            )}

                            <button
                              type="button"
                              onClick={() => handleLaunchSharedItem(item)}
                              className="inline-flex items-center gap-1 text-[12px] font-semibold text-[#F97316] hover:text-[#FB923C] transition-colors cursor-pointer"
                            >
                              <span>تشغيل في الكانفاس ←</span>
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  </section>
                );

              default:
                return null;
            }
          };

          if (tab === 'templates') {
            return (
              <>
                {renderSection('starter_templates')}
                {renderSection('instructor_engines')}
                {renderSection('shared_prompts')}
              </>
            );
          }

          return (
            <>
              {[...homeSections]
                .sort((a, b) => a.sort_order - b.sort_order)
                .filter((sec) => sec.is_visible)
                .map((sec) => renderSection(sec.section_key))}
            </>
          );
        })()}
      </main>

      {authOpen && (
        <StudentAuthModal isOpen={authOpen} onClose={() => setAuthOpen(false)} />
      )}
      {shareOpen && (
        <ShareModal isOpen={shareOpen} onClose={() => setShareOpen(false)} />
      )}
      {isAdmin && apiSettingsOpen && (
        <ApiSettingsModal
          isOpen={apiSettingsOpen}
          onClose={() => setApiSettingsOpen(false)}
        />
      )}
      {redeemOpen && (
        <RedeemCodeModal
          isOpen={redeemOpen}
          onClose={() => setRedeemOpen(false)}
        />
      )}
      <LightboxModal />
    </div>
  );
}
