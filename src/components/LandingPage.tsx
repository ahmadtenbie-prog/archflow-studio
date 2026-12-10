'use client';

import React, { useEffect } from 'react';
import Link from 'next/link';
import {
  ArrowLeft,
  CheckCircle2,
  Cpu,
  Layers,
  Moon,
  RefreshCcw,
  ShieldCheck,
  Sparkles,
  Sun,
  Wand2,
  Zap,
} from 'lucide-react';
import { useWorkflowStore } from '@/store/workflowStore';

const ENGINES_SHOWCASE = [
  {
    id: 'flux-3-klein',
    name: 'Flux 3 Klein',
    badge: 'استكشاف سريع',
    description:
      'مثالي لتجربة الكتل الأولية واختبار بدائل الخامات والواجهات خلال ثوانٍ بأقل استهلاك للكريديت.',
    highlights: ['سرعة توليد فائقة', 'مثالي للمسودات المتعددة', 'دعم دقة 1K / 2K / 4K'],
  },
  {
    id: 'flux-3',
    name: 'Flux 3',
    badge: 'توازن مثالي',
    description:
      'محرك الإظهار اليومي للقطات الداخلية والخارجية مع إضاءة طبيعية متوازنة وتفاصيل معمارية دقيقة.',
    highlights: ['إضاءة وظلال واقعية', 'ثبات عالٍ للنسب المعمارية', 'دعم التوليد الدفعي'],
  },
  {
    id: 'nano-banana-pro',
    name: 'Nano Banana Pro',
    badge: 'جودة العرض النهائي',
    description:
      'أعلى مستوى من الواقعية الفوتوغرافية للمناظير النهائية ومشاريع التخرج وعروض العملاء.',
    highlights: ['تفاصيل خامات فائقة', 'مناسب للوحات العرض النهائية', 'نتائج احترافية بدقة 4K'],
  },
];

const VALUE_PILLARS = [
  {
    icon: ShieldCheck,
    title: 'رصيد دائم بلا انتهاء صلاحية',
    description:
      'الكريديت الذي تشحنه يبقى في حسابك للأبد دون اشتراكات شهرية إجبارية أو خصم تلقائي.',
  },
  {
    icon: RefreshCcw,
    title: 'استرجاع تلقائي عند أي فشل',
    description:
      'إذا تعثّر أي توليد لأي سبب تقني، يعود الكريديت إلى رصيدك تلقائياً وفوراً دون مراجعة يدوية.',
  },
  {
    icon: Wand2,
    title: '15 محاولة مجانية يومياً لمستخرج البرومبت',
    description:
      'استخرج وصفاً معمارياً احترافياً من صورك المرجعية مجاناً كل يوم مع تجديد تلقائي منتصف الليل.',
  },
];

const WORKFLOW_STEPS = [
  {
    step: '01',
    title: 'دخول فوري بدون كلمة مرور',
    description:
      'سجّل باسمك وبريدك الإلكتروني فقط عبر رمز تحقق من 6 أرقام واحصل على 20 كريديت ترحيبية مجاناً.',
  },
  {
    step: '02',
    title: 'صمّم مسارك بالعُقد التفاعلية',
    description:
      'اربط السكتش أو الكتلة، حسّن البرومبت، واختر المحرك والدقة المناسبة مع معاينة التكلفة قبل التشغيل.',
  },
  {
    step: '03',
    title: 'شحن مرن داخل الاستوديو',
    description:
      'ادفع فقط مقابل ما تحتاجه عبر باقات وأكواد شحن فورية متاحة داخل الاستوديو بعد تسجيل الدخول.',
  },
];

export function LandingPage() {
  const theme = useWorkflowStore((s) => s.theme);
  const toggleTheme = useWorkflowStore((s) => s.toggleTheme);
  const setTheme = useWorkflowStore((s) => s.setTheme);

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem('archflow-theme');
      if (saved === 'light' || saved === 'dark') {
        setTheme(saved);
      }
    } catch {
      // ignore storage errors
    }
  }, [setTheme]);

  return (
    <div
      dir="rtl"
      className="h-screen overflow-y-auto bg-[#F7F7F8] dark:bg-[#0F0F11] text-[#111113] dark:text-[#F4F4F5] transition-colors"
    >
      {/* Architectural subtle grid backdrop */}
      <div className="relative overflow-hidden">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 opacity-40 dark:opacity-25"
          style={{
            backgroundImage:
              'radial-gradient(circle at 1px 1px, var(--af-dot-color) 1px, transparent 0)',
            backgroundSize: '28px 28px',
          }}
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-24 left-1/2 -translate-x-1/2 w-[720px] h-[340px] rounded-full bg-[#F97316]/12 blur-3xl"
        />

        {/* Top Navigation */}
        <header className="relative z-10 max-w-6xl mx-auto px-4 sm:px-6 py-5 flex items-center justify-between">
          <Link
            href="/"
            className="inline-flex items-center gap-2.5 text-sm sm:text-base font-bold tracking-tight"
          >
            <span className="w-9 h-9 rounded-xl bg-[#F97316] text-[#111214] flex items-center justify-center shadow-lg shadow-orange-500/20">
              <Layers className="w-4 h-4 stroke-[2.25]" />
            </span>
            <span>ArchFlow Studio</span>
          </Link>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={toggleTheme}
              aria-label="تبديل الوضع الليلي والنهاري"
              className="w-9 h-9 rounded-full bg-white dark:bg-[#18181B] border border-[#E4E4E7] dark:border-[#27272A] flex items-center justify-center text-[#52525B] dark:text-[#A1A1AA] hover:text-[#F97316] transition-colors cursor-pointer"
            >
              {theme === 'dark' ? (
                <Sun className="w-4 h-4" />
              ) : (
                <Moon className="w-4 h-4" />
              )}
            </button>

            <Link
              href="/login"
              className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-[#111113] dark:bg-white text-white dark:text-[#111113] text-xs sm:text-sm font-semibold hover:opacity-90 transition-opacity"
            >
              <span>تسجيل الدخول</span>
              <ArrowLeft className="w-3.5 h-3.5" />
            </Link>
          </div>
        </header>

        {/* Hero Section */}
        <section className="relative z-10 max-w-4xl mx-auto px-4 sm:px-6 pt-10 pb-16 sm:pt-16 sm:pb-20 text-center">
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-[#F97316]/12 border border-[#F97316]/30 text-xs font-bold text-[#F97316] mb-6">
            <Sparkles className="w-3.5 h-3.5" />
            <span>20 كريديت مجانية عند أول تسجيل — بدون بطاقة بنكية</span>
          </div>

          <h1 className="text-3xl sm:text-5xl font-bold leading-tight tracking-tight text-[#111113] dark:text-white">
            استوديو الإظهار المعماري بالذكاء الاصطناعي
            <span className="block text-[#F97316] mt-2">
              بتحكم كامل عبر العُقد التفاعلية
            </span>
          </h1>

          <p className="mt-5 text-sm sm:text-base leading-relaxed text-[#52525B] dark:text-[#A1A1AA] max-w-2xl mx-auto">
            حوّل السكتش والكتل المعمارية إلى مناظير واقعية بدقة تصل إلى 4K باستخدام
            أقوى محركات التوليد المعماري، مع نظام كريديت شفاف وعادل مصمم خصيصاً لطلبة
            العمارة والمصممين.
          </p>

          <div className="mt-8 flex flex-col sm:flex-row items-center justify-center gap-3">
            <Link
              href="/login"
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-7 py-3.5 rounded-2xl bg-[#F97316] hover:bg-[#FB923C] text-[#111214] text-sm sm:text-base font-bold shadow-xl shadow-orange-500/25 transition-all"
            >
              <span>ابدأ الآن واحصل على 20 كريديت مجانية</span>
              <ArrowLeft className="w-4 h-4" />
            </Link>
          </div>

          <p className="mt-4 text-xs text-[#71717A]">
            دخول سريع بالاسم والبريد الإلكتروني عبر رمز تحقق من 6 أرقام • تفاصيل
            الباقات والشحن متاحة داخل الاستوديو
          </p>
        </section>
      </div>

      {/* Transparent Value Pillars */}
      <section className="max-w-6xl mx-auto px-4 sm:px-6 pb-16">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {VALUE_PILLARS.map((pillar) => {
            const Icon = pillar.icon;
            return (
              <div
                key={pillar.title}
                className="rounded-2xl bg-white dark:bg-[#18181B] border border-[#E4E4E7] dark:border-[#27272A] p-6 space-y-3"
              >
                <div className="w-10 h-10 rounded-xl bg-[#F97316]/12 border border-[#F97316]/25 text-[#F97316] flex items-center justify-center">
                  <Icon className="w-5 h-5" />
                </div>
                <h2 className="text-base font-bold">{pillar.title}</h2>
                <p className="text-xs sm:text-sm leading-relaxed text-[#52525B] dark:text-[#A1A1AA]">
                  {pillar.description}
                </p>
              </div>
            );
          })}
        </div>
      </section>

      {/* Engines Showcase (Capabilities Only — No External Package Prices) */}
      <section className="max-w-6xl mx-auto px-4 sm:px-6 pb-16">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 mb-6">
          <div className="space-y-1.5">
            <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#F97316]">
              <Cpu className="w-3.5 h-3.5" />
              <span>محركات الإظهار السحابية</span>
            </div>
            <h2 className="text-xl sm:text-2xl font-bold">
              ثلاثة محركات متخصصة لكل مرحلة من مشروعك
            </h2>
          </div>
          <p className="text-xs sm:text-sm text-[#52525B] dark:text-[#A1A1AA]">
            تعرّف على تكلفة كل محرك بدقة قبل التشغيل مباشرةً من لوحة العُقد.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {ENGINES_SHOWCASE.map((engine) => (
            <div
              key={engine.id}
              className="rounded-2xl bg-white dark:bg-[#18181B] border border-[#E4E4E7] dark:border-[#27272A] p-6 flex flex-col justify-between gap-5"
            >
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <h3 dir="ltr" className="text-base font-bold font-mono">
                    {engine.name}
                  </h3>
                  <span className="px-2.5 py-1 rounded-full bg-[#F7F7F8] dark:bg-[#27272A] text-[11px] font-semibold text-[#52525B] dark:text-[#D4D4D8]">
                    {engine.badge}
                  </span>
                </div>
                <p className="text-xs sm:text-sm leading-relaxed text-[#52525B] dark:text-[#A1A1AA]">
                  {engine.description}
                </p>
              </div>

              <ul className="space-y-2 pt-4 border-t border-[#E4E4E7] dark:border-[#27272A]">
                {engine.highlights.map((item) => (
                  <li
                    key={item}
                    className="flex items-center gap-2 text-xs text-[#3F3F46] dark:text-[#D4D4D8]"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </section>

      {/* How It Works */}
      <section className="max-w-6xl mx-auto px-4 sm:px-6 pb-16">
        <div className="rounded-3xl bg-white dark:bg-[#18181B] border border-[#E4E4E7] dark:border-[#27272A] p-6 sm:p-10">
          <div className="mb-8 space-y-1.5">
            <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#F97316]">
              <Zap className="w-3.5 h-3.5" />
              <span>كيف تبدأ خلال دقيقة</span>
            </div>
            <h2 className="text-xl sm:text-2xl font-bold">
              ثلاث خطوات بسيطة من الفكرة إلى الرندر النهائي
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {WORKFLOW_STEPS.map((item) => (
              <div key={item.step} className="space-y-2.5">
                <span
                  dir="ltr"
                  className="inline-block font-mono text-xs font-bold px-2.5 py-1 rounded-lg bg-[#F97316]/12 text-[#F97316]"
                >
                  {item.step}
                </span>
                <h3 className="text-base font-bold">{item.title}</h3>
                <p className="text-xs sm:text-sm leading-relaxed text-[#52525B] dark:text-[#A1A1AA]">
                  {item.description}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Bottom CTA */}
      <section className="max-w-4xl mx-auto px-4 sm:px-6 pb-16">
        <div className="rounded-3xl bg-[#111113] dark:bg-[#18181B] border border-[#27272A] p-8 sm:p-10 text-center text-white space-y-5">
          <h2 className="text-xl sm:text-3xl font-bold">
            جاهز لتجربة ArchFlow Studio على مشروعك القادم؟
          </h2>
          <p className="text-xs sm:text-sm text-[#A1A1AA] max-w-xl mx-auto">
            سجّل دخولك الآن لتحصل على 20 كريديت مجانية و15 محاولة يومية مجانية
            لمستخرج البرومبت المعماري.
          </p>
          <div>
            <Link
              href="/login"
              className="inline-flex items-center justify-center gap-2 px-7 py-3.5 rounded-2xl bg-[#F97316] hover:bg-[#FB923C] text-[#111214] text-sm sm:text-base font-bold shadow-xl shadow-orange-500/25 transition-all"
            >
              <span>احصل على 20 كريديت مجانية</span>
              <ArrowLeft className="w-4 h-4" />
            </Link>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-[#E4E4E7] dark:border-[#27272A] py-6">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-[#71717A]">
          <span>ArchFlow Studio • استوديو الإظهار المعماري بالذكاء الاصطناعي</span>
          <Link
            href="/login"
            className="text-[#52525B] dark:text-[#A1A1AA] hover:text-[#F97316] transition-colors"
          >
            الدخول إلى الاستوديو
          </Link>
        </div>
      </footer>
    </div>
  );
}
