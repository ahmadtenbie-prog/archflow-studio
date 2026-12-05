'use client';

import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  Coins,
  FileText,
  FolderKanban,
  Home,
  Image as ImageIcon,
  Layers,
  LayoutTemplate,
  LogIn,
  Moon,
  Plug,
  Plus,
  Search,
  Share2,
  ShieldCheck,
  Sparkles,
  Sun,
  Ticket,
  Workflow,
} from 'lucide-react';
import { SPACE_TEMPLATES } from '@/lib/templates';
import { useWorkflowStore } from '@/store/workflowStore';
import { useAuthStore } from '@/store/authStore';
import { LightboxModal } from './LightboxModal';
import { InstructorPanel } from './InstructorPanel';
import { StudentAuthModal } from './StudentAuthModal';
import { ShareModal } from './ShareModal';
import { ApiSettingsModal } from './ApiSettingsModal';
import { RedeemCodeModal } from './RedeemCodeModal';

type DashboardTab = 'home' | 'projects' | 'templates' | 'assets' | 'instructor';

const SHOWCASE_ASSETS = [
  {
    id: 'asset-1',
    title: 'Desert Villa — 4K Golden Hour',
    tag: 'Exterior • 4x Upscale',
    url: '/renders/villa-upscaled.jpg',
  },
  {
    id: 'asset-2',
    title: 'Travertine Double-Height Living',
    tag: 'Daylight Interior',
    url: '/renders/daylight-interior.jpg',
  },
  {
    id: 'asset-3',
    title: 'Minimalist Concrete Villa — Draft',
    tag: 'Concept Massing',
    url: '/renders/villa-base.jpg',
  },
];

export function HomeDashboard() {
  const [tab, setTab] = useState<DashboardTab>('home');
  const [search, setSearch] = useState('');
  const [authOpen, setAuthOpen] = useState(false);
  const [shareOpen, setShareOpen] = useState(false);
  const [apiSettingsOpen, setApiSettingsOpen] = useState(false);
  const [redeemOpen, setRedeemOpen] = useState(false);

  const authUser = useAuthStore((s) => s.user);
  const availableCredits = useAuthStore((s) => s.availableCredits);
  const isAdmin = useAuthStore((s) => s.isAdmin);

  const theme = useWorkflowStore((s) => s.theme);
  const toggleTheme = useWorkflowStore((s) => s.toggleTheme);
  const studentName = useWorkflowStore((s) => s.studentName);
  const setStudentName = useWorkflowStore((s) => s.setStudentName);
  const credits = useWorkflowStore((s) => s.credits);
  const maxCredits = useWorkflowStore((s) => s.maxCredits);
  const spaces = useWorkflowStore((s) => s.spaces);
  const activeSpaceId = useWorkflowStore((s) => s.activeSpaceId);
  const projectTitle = useWorkflowStore((s) => s.projectTitle);
  const nodes = useWorkflowStore((s) => s.nodes);
  const setView = useWorkflowStore((s) => s.setView);
  const createNewSpace = useWorkflowStore((s) => s.createNewSpace);
  const switchSpace = useWorkflowStore((s) => s.switchSpace);
  const loadTemplate = useWorkflowStore((s) => s.loadTemplate);
  const setLightboxImage = useWorkflowStore((s) => s.setLightboxImage);
  const sharedItems = useWorkflowStore((s) => s.sharedItems);
  const applySharedItem = useWorkflowStore((s) => s.useSharedItem);

  const q = search.trim().toLowerCase();

  const filteredTemplates = useMemo(
    () =>
      SPACE_TEMPLATES.filter(
        (t) =>
          !q ||
          t.title.toLowerCase().includes(q) ||
          t.subtitle.toLowerCase().includes(q) ||
          t.category.toLowerCase().includes(q)
      ),
    [q]
  );

  const filteredSpaces = useMemo(
    () =>
      spaces.filter((sp) => {
        const name = sp.id === activeSpaceId ? projectTitle : sp.title;
        return !q || name.toLowerCase().includes(q);
      }),
    [spaces, activeSpaceId, projectTitle, q]
  );

  const filteredAssets = useMemo(
    () =>
      SHOWCASE_ASSETS.filter(
        (a) =>
          !q ||
          a.title.toLowerCase().includes(q) ||
          a.tag.toLowerCase().includes(q)
      ),
    [q]
  );

  const handleNewProject = () => {
    createNewSpace();
    setView('canvas');
  };

  const handleOpenSpace = (spaceId: string) => {
    switchSpace(spaceId);
    setView('canvas');
  };

  const handleUseTemplate = (tpl: (typeof SPACE_TEMPLATES)[number]) => {
    loadTemplate(tpl);
    setView('canvas');
  };

  const navItems: { id: DashboardTab; label: string; icon: React.ReactNode }[] = [
    { id: 'home', label: 'Home', icon: <Home className="w-4 h-4" /> },
    { id: 'projects', label: 'Projects', icon: <FolderKanban className="w-4 h-4" /> },
    { id: 'templates', label: 'Templates', icon: <LayoutTemplate className="w-4 h-4" /> },
    { id: 'assets', label: 'Assets', icon: <ImageIcon className="w-4 h-4" /> },
    ...(isAdmin
      ? [
          {
            id: 'instructor' as DashboardTab,
            label: 'لوحة المدرب',
            icon: <ShieldCheck className="w-4 h-4" />,
          },
        ]
      : []),
  ];

  return (
    <div className="flex h-screen w-screen bg-[var(--af-canvas-bg)] text-[var(--af-text)] overflow-hidden transition-colors">
      {/* Left Sidebar */}
      <aside className="hidden md:flex w-60 shrink-0 flex-col justify-between border-r border-[var(--af-border)] bg-[var(--af-surface)] p-4">
        <div className="space-y-6">
          {/* Brand / Student Profile */}
          <div className="flex items-center gap-3 px-2">
            <div className="w-9 h-9 rounded-xl bg-[var(--af-accent)] text-[var(--af-accent-contrast)] flex items-center justify-center font-bold shadow-lg shadow-orange-500/20 shrink-0">
              <Layers className="w-4 h-4 stroke-[2.5]" />
            </div>
            <div className="min-w-0 flex-1">
              <input
                type="text"
                dir="auto"
                value={authUser ? authUser.fullName : studentName}
                onChange={(e) => setStudentName(e.target.value)}
                readOnly={Boolean(authUser)}
                aria-label="Student name"
                title={authUser ? authUser.email : 'Click to edit your name'}
                className="w-full bg-transparent text-xs font-bold tracking-wide text-[var(--af-text)] focus:outline-none focus:underline truncate"
              />
              <div className="text-[11px] text-[var(--af-text-muted)] truncate">
                {authUser ? authUser.email : 'ArchFlow Studio'}
              </div>
            </div>
          </div>

          {/* Nav Links */}
          <nav className="space-y-1">
            {navItems.map((item) => {
              const active = tab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setTab(item.id)}
                  className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-xs font-semibold transition-colors cursor-pointer ${
                    active
                      ? 'bg-[var(--af-surface-2)] text-[var(--af-text)] border border-[var(--af-border)]'
                      : 'text-[var(--af-text-muted)] hover:text-[var(--af-text)] hover:bg-[var(--af-surface-2)]/60 border border-transparent'
                  }`}
                >
                  <span className={active ? 'text-[var(--af-accent)]' : ''}>
                    {item.icon}
                  </span>
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>
        </div>

        {/* Bottom Sidebar Card */}
        <div className="space-y-3">
          <button
            type="button"
            onClick={() => setAuthOpen(true)}
            className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-xl border border-[var(--af-accent)]/40 bg-[var(--af-accent)]/10 hover:bg-[var(--af-accent)]/20 text-xs font-bold text-[var(--af-accent)] transition-colors cursor-pointer"
          >
            <LogIn className="w-3.5 h-3.5" />
            <span>{authUser ? 'حسابي / خروج' : 'تسجيل الدخول'}</span>
          </button>

          <div className="rounded-2xl bg-[var(--af-surface-2)] border border-[var(--af-border)] p-3.5 space-y-2.5">
            <div className="flex items-center justify-between text-xs font-semibold">
              <span className="text-[var(--af-text)]">Active Canvas</span>
              <span className="text-[10px] px-1.5 py-0.5 rounded bg-[var(--af-accent)]/15 text-[var(--af-accent)]">
                Ready
              </span>
            </div>
            <p className="text-[11px] text-[var(--af-text-muted)] truncate">
              {projectTitle}
            </p>
            <button
              type="button"
              onClick={() => setView('canvas')}
              className="w-full flex items-center justify-center gap-1.5 py-2 rounded-xl bg-[var(--af-accent)] hover:bg-[var(--af-accent-hover)] text-[var(--af-accent-contrast)] text-xs font-bold transition-colors cursor-pointer"
            >
              <span>Open Canvas</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <button
            type="button"
            onClick={toggleTheme}
            className="w-full flex items-center justify-between px-3 py-2 rounded-xl border border-[var(--af-border)] bg-[var(--af-surface-2)] hover:border-[var(--af-border-strong)] text-xs font-medium text-[var(--af-text-muted)] hover:text-[var(--af-text)] transition-colors cursor-pointer"
          >
            <span>{theme === 'dark' ? 'Dark Mode' : 'Light Mode'}</span>
            {theme === 'dark' ? (
              <Sun className="w-3.5 h-3.5 text-[var(--af-accent)]" />
            ) : (
              <Moon className="w-3.5 h-3.5 text-[var(--af-accent)]" />
            )}
          </button>
        </div>
      </aside>

      {/* Main Column */}
      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
        {/* Top Bar */}
        <header className="h-16 shrink-0 border-b border-[var(--af-border)] bg-[var(--af-surface-header)] backdrop-blur-md px-6 flex items-center justify-between gap-4">
          <h1 className="text-base font-bold text-[var(--af-text)] capitalize">
            {tab === 'instructor' ? 'لوحة متابعة الطلاب' : tab}
          </h1>

          <div className="flex-1 max-w-md hidden sm:flex items-center gap-2 px-3.5 py-2 rounded-full bg-[var(--af-surface-2)] border border-[var(--af-border)] focus-within:border-[var(--af-accent)] transition-colors">
            <Search className="w-3.5 h-3.5 text-[var(--af-text-subtle)] shrink-0" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search projects, templates, renders..."
              className="w-full bg-transparent text-xs text-[var(--af-text)] placeholder:text-[var(--af-text-subtle)] focus:outline-none"
            />
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            {isAdmin && (
              <>
                <button
                  type="button"
                  onClick={() => setApiSettingsOpen(true)}
                  className="hidden md:flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-[var(--af-border)] bg-[var(--af-surface-2)] hover:border-[var(--af-accent)] text-xs font-semibold text-[var(--af-text)] transition-colors cursor-pointer"
                >
                  <Plug className="w-3.5 h-3.5 text-[var(--af-accent)]" />
                  <span>ربط الـ API</span>
                </button>

                <button
                  type="button"
                  onClick={() => setTab('instructor')}
                  className={`hidden lg:flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-semibold transition-colors cursor-pointer ${
                    tab === 'instructor'
                      ? 'bg-[var(--af-accent)]/15 border-[var(--af-accent)] text-[var(--af-accent)]'
                      : 'bg-[var(--af-surface-2)] border-[var(--af-border)] text-[var(--af-text)] hover:border-[var(--af-border-strong)]'
                  }`}
                >
                  <ShieldCheck className="w-3.5 h-3.5 text-[var(--af-accent)]" />
                  <span>لوحة المدرب</span>
                </button>
              </>
            )}

            <button
              type="button"
              onClick={() => setAuthOpen(true)}
              className="flex md:hidden items-center gap-1 px-2.5 py-1.5 rounded-xl bg-[var(--af-surface-2)] border border-[var(--af-border)] text-xs font-semibold cursor-pointer"
            >
              <LogIn className="w-3.5 h-3.5 text-[var(--af-accent)]" />
            </button>

            <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[var(--af-surface-2)] border border-[var(--af-border)] text-xs font-semibold tabular-nums">
              <Coins className="w-3.5 h-3.5 text-[var(--af-accent)]" />
              <span>
                {authUser ? `${availableCredits} Credits` : `${credits} / ${maxCredits}`}
              </span>
            </div>

            <button
              type="button"
              onClick={() => setRedeemOpen(true)}
              className="hidden sm:flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-[var(--af-accent)]/40 bg-[var(--af-accent)]/10 hover:bg-[var(--af-accent)]/20 text-xs font-bold text-[var(--af-accent)] transition-colors cursor-pointer"
            >
              <Ticket className="w-3.5 h-3.5" />
              <span>شحن رصيد بكود</span>
            </button>

            <button
              type="button"
              onClick={() => setView('canvas')}
              className="hidden sm:flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[var(--af-surface-2)] hover:bg-[var(--af-surface)] border border-[var(--af-border)] text-xs font-semibold text-[var(--af-text)] transition-colors cursor-pointer"
            >
              <span>Open Canvas</span>
            </button>

            <button
              type="button"
              onClick={handleNewProject}
              className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[var(--af-accent)] hover:bg-[var(--af-accent-hover)] text-[var(--af-accent-contrast)] text-xs font-bold shadow-lg shadow-orange-500/20 transition-colors cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5 stroke-[2.5]" />
              <span>New Project</span>
            </button>
          </div>
        </header>

        {/* Scrollable Body */}
        <main className="flex-1 overflow-y-auto arch-scroll p-6 space-y-8">
          {isAdmin && tab === 'instructor' && (
            <InstructorPanel onOpenShare={() => setShareOpen(true)} />
          )}
          {/* Hero Banner */}
          {tab === 'home' && (
            <section className="relative rounded-2xl overflow-hidden border border-[var(--af-border)] bg-gradient-to-r from-zinc-900 via-[#1c130d] to-[#2a1508] text-white p-6 sm:p-8 shadow-2xl">
              <div className="relative z-10 max-w-2xl space-y-3">
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#F97316]/20 border border-[#F97316]/40 text-[11px] font-semibold text-[#F97316]">
                  <Sparkles className="w-3 h-3" />
                  <span>ArchFlow Studio • مساحة الإبداع المعماري</span>
                </span>
                <h2 dir="rtl" className="text-2xl sm:text-3xl font-bold tracking-tight leading-snug">
                  أهلاً بك يا م. {studentName || 'مبدع'} — مساحتك جاهزة للإبداع ✨
                </h2>
                <p dir="rtl" className="text-xs sm:text-sm text-zinc-300 leading-relaxed">
                  نتمنى لك رحلة تصميم ملهمة! ابنِ مسارات عمل معمارية متكاملة، جرّب بدائل الإضاءة والمواد، وقارن نتائجك بدقة فائقة في مكان واحد.
                </p>
                <div className="flex flex-wrap items-center gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => setView('canvas')}
                    className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#F97316] hover:bg-orange-500 text-zinc-950 text-xs font-bold transition-colors cursor-pointer"
                  >
                    <span>Resume Active Space</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setTab('templates')}
                    className="px-4 py-2.5 rounded-xl bg-white/10 hover:bg-white/15 border border-white/15 text-white text-xs font-semibold transition-colors cursor-pointer"
                  >
                    Browse Templates
                  </button>
                </div>
              </div>
            </section>
          )}

          {/* Template Tours */}
          {(tab === 'home' || tab === 'templates') && (
            <section className="space-y-3.5">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-[var(--af-text)]">
                  Template Tours
                </h3>
                {tab === 'home' && (
                  <button
                    type="button"
                    onClick={() => setTab('templates')}
                    className="text-xs font-semibold text-[var(--af-text-muted)] hover:text-[var(--af-accent)] cursor-pointer"
                  >
                    View all
                  </button>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                {filteredTemplates.map((tpl) => (
                  <div
                    key={tpl.id}
                    onClick={() => handleUseTemplate(tpl)}
                    className="group rounded-2xl overflow-hidden border border-[var(--af-border)] hover:border-[var(--af-accent)] bg-[var(--af-surface)] transition-all cursor-pointer shadow-lg flex flex-col"
                  >
                    <div className="relative aspect-[16/10] overflow-hidden bg-black/30">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={tpl.thumbnail}
                        alt={tpl.title}
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                      />
                      <span className="absolute top-2.5 left-2.5 px-2 py-0.5 rounded-md bg-black/75 border border-white/15 text-[10px] font-semibold text-zinc-200">
                        {tpl.category}
                      </span>
                    </div>
                    <div className="p-3.5 space-y-1 flex-1 flex flex-col justify-between">
                      <div>
                        <div className="text-xs font-bold text-[var(--af-text)] truncate">
                          {tpl.title}
                        </div>
                        <p className="text-[11px] text-[var(--af-text-muted)] line-clamp-2 mt-0.5">
                          {tpl.subtitle}
                        </p>
                      </div>
                      <div className="pt-2 flex items-center justify-between text-[11px] font-semibold text-[var(--af-accent)]">
                        <span>{tpl.nodes.length} nodes</span>
                        <span className="flex items-center gap-1 group-hover:translate-x-0.5 transition-transform">
                          Use <ArrowRight className="w-3 h-3" />
                        </span>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* Architectural Showcase / Assets */}
          {(tab === 'home' || tab === 'assets') && (
            <section className="space-y-3.5">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-[var(--af-text)]">
                  Architectural Showcase
                </h3>
                {tab === 'home' && (
                  <button
                    type="button"
                    onClick={() => setTab('assets')}
                    className="text-xs font-semibold text-[var(--af-text-muted)] hover:text-[var(--af-accent)] cursor-pointer"
                  >
                    View all
                  </button>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                {filteredAssets.map((asset) => (
                  <div
                    key={asset.id}
                    onClick={() =>
                      setLightboxImage({ url: asset.url, title: asset.title })
                    }
                    className="group relative rounded-2xl overflow-hidden border border-[var(--af-border)] hover:border-[var(--af-accent)] bg-[var(--af-surface)] cursor-zoom-in shadow-lg"
                  >
                    <div className="aspect-video overflow-hidden">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={asset.url}
                        alt={asset.title}
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                      />
                    </div>
                    <div className="p-3 flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <div className="text-xs font-semibold text-[var(--af-text)] truncate">
                          {asset.title}
                        </div>
                        <div className="text-[10px] text-[var(--af-text-muted)]">
                          {asset.tag}
                        </div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* Recent Projects (My Spaces) */}
          {(tab === 'home' || tab === 'projects') && (
            <section className="space-y-3.5">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-[var(--af-text)]">
                  Recent Projects ({filteredSpaces.length})
                </h3>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {filteredSpaces.map((sp) => {
                  const isActive = sp.id === activeSpaceId;
                  const title = isActive ? projectTitle : sp.title;
                  const count = isActive ? nodes.length : sp.nodes.length;
                  return (
                    <div
                      key={sp.id}
                      onClick={() => handleOpenSpace(sp.id)}
                      className="rounded-2xl border border-[var(--af-border)] hover:border-[var(--af-accent)] bg-[var(--af-surface)] p-4 space-y-3 transition-all cursor-pointer shadow-md"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                          <div className="w-8 h-8 rounded-lg bg-[var(--af-accent)]/15 text-[var(--af-accent)] flex items-center justify-center shrink-0">
                            <FolderKanban className="w-4 h-4" />
                          </div>
                          <span className="text-xs font-bold text-[var(--af-text)] truncate">
                            {title}
                          </span>
                        </div>
                        {isActive && (
                          <span className="px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-500 text-[10px] font-semibold shrink-0">
                            Active
                          </span>
                        )}
                      </div>

                      <div className="flex items-center justify-between text-[11px] text-[var(--af-text-muted)]">
                        <span>{count} nodes in space</span>
                        <span className="font-semibold text-[var(--af-accent)] flex items-center gap-1">
                          Open <ArrowRight className="w-3 h-3" />
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          )}
          {/* Shared by Instructor (Flows & Prompts for Students) */}
          {tab === 'home' && sharedItems.length > 0 && (
            <section className="space-y-3.5">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Share2 className="w-4 h-4 text-[var(--af-accent)]" />
                  <h3 className="text-sm font-bold text-[var(--af-text)]">
                    مسارات وبرومبتات مشتركة للطلاب ({sharedItems.length})
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setShareOpen(true)}
                  className="text-xs font-semibold text-[var(--af-accent)] hover:underline cursor-pointer"
                >
                  + مشاركة جديدة
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {sharedItems.map((item) => (
                  <div
                    key={item.id}
                    dir="rtl"
                    onClick={() => applySharedItem(item)}
                    className="rounded-2xl border border-[var(--af-border)] hover:border-[var(--af-accent)] bg-[var(--af-surface)] p-4 space-y-2.5 transition-all cursor-pointer shadow-md flex flex-col justify-between"
                  >
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[var(--af-accent)]/15 text-[var(--af-accent)] text-[10px] font-bold">
                          {item.kind === 'flow' ? (
                            <Workflow className="w-3 h-3" />
                          ) : (
                            <FileText className="w-3 h-3" />
                          )}
                          <span>
                            {item.kind === 'flow' ? 'مسار عمل' : 'برومبت'} •{' '}
                            {item.category}
                          </span>
                        </span>
                        <span className="text-[10px] text-[var(--af-text-subtle)]">
                          {item.authorName} • {item.createdAt}
                        </span>
                      </div>
                      <h4 className="text-xs font-bold text-[var(--af-text)]">
                        {item.title}
                      </h4>
                      <p className="text-[11px] text-[var(--af-text-muted)] line-clamp-2">
                        {item.description}
                      </p>
                    </div>

                    <div className="pt-1 flex items-center justify-end text-[11px] font-bold text-[var(--af-accent)]">
                      <span>
                        {item.kind === 'flow'
                          ? 'فتح المسار على اللوحة ←'
                          : 'استخدام البرومبت ←'}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}
        </main>
      </div>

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
