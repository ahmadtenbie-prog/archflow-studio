'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowUpLeft,
  ChevronDown,
  Coins,
  FolderOpen,
  Layers,
  LogIn,
  LogOut,
  Moon,
  Plug,
  Plus,
  Search,
  Sparkles,
  Sun,
  Ticket,
} from 'lucide-react';
import { SPACE_TEMPLATES, type SpaceTemplate } from '@/lib/templates';
import { useWorkflowStore } from '@/store/workflowStore';
import { useAuthStore } from '@/store/authStore';
import { LightboxModal } from './LightboxModal';
import { InstructorPanel } from './InstructorPanel';
import { StudentAuthModal } from './StudentAuthModal';
import { ShareModal } from './ShareModal';
import { ApiSettingsModal } from './ApiSettingsModal';
import { RedeemCodeModal } from './RedeemCodeModal';

type DashboardTab = 'home' | 'templates' | 'instructor';

const TEMPLATE_ARABIC_COPY: Record<
  string,
  { title: string; subtitle: string; category: string }
> = {
  'modern-villa-4k': {
    title: 'فيلا حديثة — 4K',
    subtitle: 'سلسلة إظهار خارجي متكاملة مع تكبير 4x ومقارنة قبل وبعد.',
    category: 'خارجي',
  },
  'daylight-interior-refine': {
    title: 'إضاءة داخلية نهارية',
    subtitle: 'تحسين البرومبت بالذكاء الاصطناعي مع التوليد والتكبير.',
    category: 'داخلي',
  },
  'sketch-to-render-flow': {
    title: 'تحويل السكتش لريندر',
    subtitle: 'رفع كتلة أولية مع وصف معماري وإخراج واقعي متكامل.',
    category: 'سكتش إلى ريندر',
  },
  'multi-style-list-study': {
    title: 'دراسة بدائل متعددة',
    subtitle: 'اختبار سريع لأربعة اتجاهات معمارية ومواد مختلفة.',
    category: 'دراسة مواد',
  },
};

export function HomeDashboard() {
  const [tab, setTab] = useState<DashboardTab>('home');
  const [search, setSearch] = useState('');
  const [authOpen, setAuthOpen] = useState(false);
  const [shareOpen, setShareOpen] = useState(false);
  const [apiSettingsOpen, setApiSettingsOpen] = useState(false);
  const [redeemOpen, setRedeemOpen] = useState(false);
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const userMenuRef = useRef<HTMLDivElement>(null);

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
  const setView = useWorkflowStore((s) => s.setView);
  const createNewSpace = useWorkflowStore((s) => s.createNewSpace);
  const switchSpace = useWorkflowStore((s) => s.switchSpace);
  const loadTemplate = useWorkflowStore((s) => s.loadTemplate);

  useEffect(() => {
    if (!userMenuOpen) return;
    const onPointerDown = (e: PointerEvent) => {
      if (!userMenuRef.current?.contains(e.target as Node)) {
        setUserMenuOpen(false);
      }
    };
    window.addEventListener('pointerdown', onPointerDown);
    return () => window.removeEventListener('pointerdown', onPointerDown);
  }, [userMenuOpen]);

  const displayName = authUser
    ? authUser.fullName?.trim() || authUser.email.split('@')[0] || 'مبدع'
    : 'زائر';

  const q = search.trim().toLowerCase();

  const filteredTemplates = useMemo(() => {
    return SPACE_TEMPLATES.filter((t) => {
      if (!q) return true;
      const ar = TEMPLATE_ARABIC_COPY[t.id];
      return (
        t.title.toLowerCase().includes(q) ||
        t.subtitle.toLowerCase().includes(q) ||
        (ar?.title.toLowerCase().includes(q) ?? false) ||
        (ar?.subtitle.toLowerCase().includes(q) ?? false)
      );
    });
  }, [q]);

  const filteredSpaces = useMemo(() => {
    return spaces.filter((sp) => {
      const name = sp.id === activeSpaceId ? projectTitle : sp.title;
      return !q || name.toLowerCase().includes(q);
    });
  }, [spaces, activeSpaceId, projectTitle, q]);

  const handleNewProject = () => {
    createNewSpace();
    setView('canvas');
  };

  const handleOpenSpace = (spaceId: string) => {
    switchSpace(spaceId);
    setView('canvas');
  };

  const handleOpenTemplate = (tpl: SpaceTemplate) => {
    loadTemplate(tpl);
    setView('canvas');
  };

  const formatUpdatedAt = (ts: number) => {
    if (!ts) return 'تحديث أخير الآن';
    try {
      return new Date(ts).toLocaleDateString('ar-EG', {
        month: 'short',
        day: 'numeric',
      });
    } catch {
      return 'محدث';
    }
  };

  return (
    <div
      dir="rtl"
      className="min-h-screen h-screen w-screen overflow-y-auto arch-scroll bg-zinc-50 text-zinc-900 dark:bg-zinc-950 dark:text-zinc-100 transition-colors"
    >
      {/* أ) الشريط العلوي الرفيع */}
      <header className="sticky top-0 z-30 border-b border-zinc-200 dark:border-zinc-800/80 bg-white/80 dark:bg-zinc-950/80 backdrop-blur-md">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-14 flex items-center justify-between gap-4">
          {/* اليمين: شعار ArchFlow + التبويبات */}
          <div className="flex items-center gap-6">
            <button
              type="button"
              onClick={() => setTab('home')}
              className="flex items-center gap-2.5 cursor-pointer"
            >
              <div className="w-7 h-7 rounded-lg bg-orange-500 text-zinc-950 flex items-center justify-center">
                <Layers className="w-4 h-4 stroke-[2.25]" />
              </div>
              <span className="text-sm font-bold tracking-tight">ArchFlow</span>
            </button>

            <nav className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => setTab('home')}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                  tab === 'home'
                    ? 'bg-zinc-200/70 dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100'
                    : 'text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-200'
                }`}
              >
                الرئيسية
              </button>
              <button
                type="button"
                onClick={() => setTab('templates')}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                  tab === 'templates'
                    ? 'bg-zinc-200/70 dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100'
                    : 'text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-200'
                }`}
              >
                القوالب
              </button>
              {isAdmin && (
                <button
                  type="button"
                  onClick={() => setTab('instructor')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                    tab === 'instructor'
                      ? 'bg-zinc-200/70 dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100'
                      : 'text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-200'
                  }`}
                >
                  لوحة المدرب
                </button>
              )}
            </nav>
          </div>

          {/* اليسار: الرصيد + شحن كود + الوضع الليلي/النهاري + قائمة الحساب */}
          <div className="flex items-center gap-2">
            <div className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-zinc-100/70 dark:bg-zinc-900 text-xs font-medium tabular-nums">
              <Coins className="w-3.5 h-3.5 text-orange-500" />
              <span>{availableCredits} نقطة</span>
            </div>

            <button
              type="button"
              onClick={() => setRedeemOpen(true)}
              className="hidden sm:flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-zinc-200 dark:border-zinc-800 hover:border-zinc-300 dark:hover:border-zinc-700 bg-white dark:bg-zinc-900 text-xs font-medium text-zinc-700 dark:text-zinc-300 transition-colors cursor-pointer"
            >
              <Ticket className="w-3.5 h-3.5 text-orange-500" />
              <span>شحن كود</span>
            </button>

            <button
              type="button"
              onClick={toggleTheme}
              aria-label="تبديل الوضع الليلي والنهاري"
              className="p-1.5 rounded-lg border border-zinc-200 dark:border-zinc-800 hover:border-zinc-300 dark:hover:border-zinc-700 bg-white dark:bg-zinc-900 text-zinc-600 dark:text-zinc-400 transition-colors cursor-pointer"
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
                  className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-zinc-200 dark:border-zinc-800 hover:border-zinc-300 dark:hover:border-zinc-700 bg-white dark:bg-zinc-900 text-xs font-medium transition-colors cursor-pointer"
                >
                  <span className="max-w-[110px] truncate">{displayName}</span>
                  <ChevronDown className="w-3.5 h-3.5 text-zinc-400" />
                </button>

                {userMenuOpen && (
                  <div className="absolute left-0 top-full mt-1.5 w-52 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 shadow-xl p-1.5 z-50">
                    <div className="px-2.5 py-2 border-b border-zinc-100 dark:border-zinc-800">
                      <div className="text-xs font-semibold truncate">
                        {displayName}
                      </div>
                      <div
                        dir="ltr"
                        className="text-[11px] text-zinc-500 dark:text-zinc-400 truncate text-right"
                      >
                        {authUser.email}
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        setUserMenuOpen(false);
                        setRedeemOpen(true);
                      }}
                      className="w-full sm:hidden flex items-center gap-2 px-2.5 py-2 rounded-lg text-xs text-zinc-700 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800 cursor-pointer"
                    >
                      <Ticket className="w-3.5 h-3.5 text-orange-500" />
                      <span>شحن كود</span>
                    </button>

                    {isAdmin && (
                      <button
                        type="button"
                        onClick={() => {
                          setUserMenuOpen(false);
                          setApiSettingsOpen(true);
                        }}
                        className="w-full flex items-center gap-2 px-2.5 py-2 rounded-lg text-xs text-zinc-700 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800 cursor-pointer"
                      >
                        <Plug className="w-3.5 h-3.5 text-zinc-400" />
                        <span>إعدادات API</span>
                      </button>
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
              <button
                type="button"
                onClick={() => setAuthOpen(true)}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-zinc-200 dark:border-zinc-800 hover:border-zinc-300 dark:hover:border-zinc-700 bg-white dark:bg-zinc-900 text-xs font-medium transition-colors cursor-pointer"
              >
                <LogIn className="w-3.5 h-3.5 text-orange-500" />
                <span>تسجيل الدخول</span>
              </button>
            )}
          </div>
        </div>
      </header>

      {/* المحتوى الرئيسي */}
      <main className="max-w-6xl mx-auto px-4 sm:px-6 py-8 space-y-10">
        {isAdmin && tab === 'instructor' ? (
          <InstructorPanel onOpenShare={() => setShareOpen(true)} />
        ) : (
          <>
            {/* ب) ترويسة عمل مدمجة */}
            <section className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-zinc-200 dark:border-zinc-800/80">
              <div className="space-y-1">
                <h1 className="text-xl sm:text-2xl font-bold tracking-tight">
                  مرحباً، {displayName}
                </h1>
                <p className="text-xs sm:text-sm text-zinc-500 dark:text-zinc-400">
                  اختر قالباً جاهزاً أو تابع العمل على مشاريعك
                </p>
              </div>

              <div className="flex items-center gap-2.5 shrink-0">
                <button
                  type="button"
                  onClick={() => setView('canvas')}
                  className="px-3.5 py-2 rounded-xl border border-zinc-200 dark:border-zinc-800 hover:border-zinc-300 dark:hover:border-zinc-700 bg-white dark:bg-zinc-900 text-xs font-medium text-zinc-700 dark:text-zinc-300 transition-colors cursor-pointer"
                >
                  متابعة آخر مساحة
                </button>
                <button
                  type="button"
                  onClick={handleNewProject}
                  className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-orange-500 hover:bg-orange-400 text-zinc-950 text-xs font-bold transition-colors cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5 stroke-[2.5]" />
                  <span>مشروع جديد</span>
                </button>
              </div>
            </section>

            {/* ج) القسم 1 — ابدأ بقالب معماري */}
            <section className="space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-semibold text-zinc-800 dark:text-zinc-200">
                  ابدأ بقالب معماري
                </h2>
                {tab === 'home' && (
                  <button
                    type="button"
                    onClick={() => setTab('templates')}
                    className="text-xs text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-200 transition-colors cursor-pointer"
                  >
                    عرض الكل
                  </button>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                {(tab === 'templates'
                  ? filteredTemplates
                  : SPACE_TEMPLATES.slice(0, 4)
                ).map((tpl) => {
                  const ar = TEMPLATE_ARABIC_COPY[tpl.id];
                  return (
                    <div
                      key={tpl.id}
                      onClick={() => handleOpenTemplate(tpl)}
                      className="group rounded-xl border border-zinc-200 dark:border-zinc-800 hover:border-zinc-300 dark:hover:border-zinc-700 bg-white dark:bg-zinc-900/60 overflow-hidden flex flex-col justify-between transition-all cursor-pointer"
                    >
                      <div>
                        <div className="relative h-32 w-full bg-zinc-100 dark:bg-zinc-900 overflow-hidden">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={tpl.thumbnail}
                            alt={ar?.title ?? tpl.title}
                            className="w-full h-full object-cover group-hover:scale-[1.02] transition-transform duration-300"
                          />
                          <span className="absolute top-2.5 right-2.5 px-2 py-0.5 rounded-md bg-zinc-950/75 text-zinc-100 text-[10px] font-medium backdrop-blur-sm">
                            {ar?.category ?? tpl.category}
                          </span>
                        </div>

                        <div className="p-3.5 space-y-1">
                          <h3 className="text-xs font-bold text-zinc-900 dark:text-zinc-100">
                            {ar?.title ?? tpl.title}
                          </h3>
                          <p className="text-[11px] text-zinc-500 dark:text-zinc-400 line-clamp-2 leading-relaxed">
                            {ar?.subtitle ?? tpl.subtitle}
                          </p>
                        </div>
                      </div>

                      <div className="px-3.5 pb-3.5 pt-1 flex items-center justify-between text-[11px] font-medium text-zinc-500 dark:text-zinc-400">
                        <span>{tpl.nodes.length} عقد</span>
                        <span className="inline-flex items-center gap-1 text-orange-500 opacity-80 group-hover:opacity-100 transition-opacity">
                          <span>استخدام</span>
                          <ArrowUpLeft className="w-3 h-3" />
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>

            {/* القسم 2 — مشاريعك الأخيرة */}
            {tab === 'home' && (
              <section className="space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <h2 className="text-sm font-semibold text-zinc-800 dark:text-zinc-200">
                    مشاريعك الأخيرة
                  </h2>

                  <div className="relative w-full sm:w-64">
                    <Search className="w-3.5 h-3.5 text-zinc-400 absolute right-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={search}
                      onChange={(e) => setSearch(e.target.value)}
                      placeholder="بحث في المشاريع..."
                      className="w-full pr-8 pl-3 py-1.5 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 text-xs text-zinc-900 dark:text-zinc-100 placeholder:text-zinc-400 focus:outline-none focus:border-zinc-400 dark:focus:border-zinc-600"
                    />
                  </div>
                </div>

                {filteredSpaces.length === 0 ? (
                  <div className="rounded-xl border border-dashed border-zinc-300 dark:border-zinc-800 bg-white/50 dark:bg-zinc-900/30 p-10 text-center space-y-3">
                    <div className="w-10 h-10 rounded-xl bg-zinc-100 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 flex items-center justify-center mx-auto text-zinc-400">
                      <Sparkles className="w-4 h-4" />
                    </div>
                    <div className="space-y-1">
                      <div className="text-xs font-semibold">
                        لا توجد مشاريع مطابقة بعد
                      </div>
                      <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                        ابدأ مساحة عمل جديدة أو اختر قالباً معمارياً من الأعلى.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={handleNewProject}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-orange-500 hover:bg-orange-400 text-zinc-950 text-xs font-bold transition-colors cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5 stroke-[2.5]" />
                      <span>إنشاء أول مشروع</span>
                    </button>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                    {filteredSpaces.map((sp) => {
                      const isActive = sp.id === activeSpaceId;
                      const title = isActive ? projectTitle : sp.title;
                      const count = isActive ? nodes.length : sp.nodes.length;

                      return (
                        <button
                          key={sp.id}
                          type="button"
                          onClick={() => handleOpenSpace(sp.id)}
                          className="text-right rounded-xl border border-zinc-200 dark:border-zinc-800 hover:border-zinc-300 dark:hover:border-zinc-700 bg-white dark:bg-zinc-900/60 p-4 space-y-3 transition-colors cursor-pointer"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <div className="w-8 h-8 rounded-lg bg-zinc-100 dark:bg-zinc-800 flex items-center justify-center text-zinc-500 dark:text-zinc-400">
                              <FolderOpen className="w-4 h-4" />
                            </div>
                            {isActive && (
                              <span className="px-2 py-0.5 rounded-md bg-orange-500/10 text-orange-500 text-[10px] font-semibold">
                                نشط
                              </span>
                            )}
                          </div>

                          <div className="space-y-1">
                            <div className="text-xs font-bold text-zinc-900 dark:text-zinc-100 truncate">
                              {title}
                            </div>
                            <div className="text-[11px] text-zinc-500 dark:text-zinc-400 flex items-center justify-between">
                              <span>{count} عقد</span>
                              <span>{formatUpdatedAt(sp.updatedAt)}</span>
                            </div>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                )}
              </section>
            )}
          </>
        )}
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
