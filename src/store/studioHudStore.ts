import { create } from 'zustand';
import { createClient } from '@/lib/supabase/client';
import type { RenderResolution } from '@/types/workflow';

export type MockUserRole = 'student' | 'admin';
export type WalletModalTab = 'topup' | 'history';

function getTodayDamascusDate(): string {
  try {
    return new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Damascus',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(new Date());
  } catch {
    return new Date().toISOString().slice(0, 10);
  }
}

export interface StudioUser {
  fullName: string;
  email: string;
  role: MockUserRole;
}

export interface StudioEngineRate {
  slug: 'flux-3-klein' | 'flux-3' | 'nano-banana-pro';
  name: string;
  labelAr: string;
  baseCost: number;
}

export interface StudioPackage {
  id: string;
  slug: string;
  nameEn: string;
  nameAr: string;
  subtitleAr: string;
  baseCredits: number;
  bonusCredits: number;
  priceUsd: number;
  isPopular: boolean;
  featuresAr: string[];
}

export type StudioTransactionType =
  | 'trial_grant'
  | 'voucher_redemption'
  | 'generation_deduction'
  | 'generation_refund'
  | 'admin_adjustment';

export interface StudioTransaction {
  id: string;
  type: StudioTransactionType;
  details: string;
  creditsDelta: number;
  balanceAfter: number;
  createdAt: string;
}

export interface StudioHudToastState {
  id: string;
  kind: 'insufficient_credits' | 'auto_refund' | 'info';
  message: string;
  showTopUpCta?: boolean;
}

export type VoucherRedeemResult =
  | {
      ok: true;
      creditsAdded: number;
      balanceAfter: number;
      messageAr: string;
    }
  | {
      ok: false;
      errorCode: string;
      messageAr: string;
    };

export const STUDIO_ENGINE_RATES: StudioEngineRate[] = [
  {
    slug: 'flux-3-klein',
    name: 'Flux 3 Klein',
    labelAr: 'مسودة سريعة',
    baseCost: 1,
  },
  {
    slug: 'flux-3',
    name: 'Flux 3',
    labelAr: 'رندر واقعي',
    baseCost: 4,
  },
  {
    slug: 'nano-banana-pro',
    name: 'Nano Banana Pro',
    labelAr: 'جودة نهائية 4K',
    baseCost: 12,
  },
];

export const STUDIO_PACKAGES: StudioPackage[] = [
  {
    id: 'starter',
    slug: 'starter',
    nameEn: 'Starter',
    nameAr: 'باقة البداية',
    subtitleAr: 'مثالية للمسودات اليومية والتمارين المعمارية',
    baseCredits: 250,
    bonusCredits: 0,
    priceUsd: 5,
    isPopular: false,
    featuresAr: [
      'رصيد دائم لا تنتهي صلاحيته أبداً',
      'يكفي لـ 250 مسودة أو 62 رندر واقعي',
      'استرجاع تلقائي للكريديت عند أي فشل',
      '15 محاولة يومية مجانية لمستخرج البرومبت',
    ],
  },
  {
    id: 'pro',
    slug: 'pro',
    nameEn: 'Pro',
    nameAr: 'باقة المشروع المتكامل',
    subtitleAr: 'الأنسب لمشاريع التصميم والتخرج والعروض',
    baseCredits: 600,
    bonusCredits: 50,
    priceUsd: 12,
    isPopular: true,
    featuresAr: [
      '600 + 50 كريديت إضافي مجاناً (650 إجمالي)',
      'رصيد دائم بلا اشتراك شهري',
      'يكفي لـ 54 رندر نهائي Nano Banana Pro',
      'أولوية كاملة لجميع المحركات بدقة 4K',
    ],
  },
  {
    id: 'studio',
    slug: 'studio',
    nameEn: 'Studio',
    nameAr: 'باقة الاستوديو',
    subtitleAr: 'للمكاتب المعمارية والمشاريع الكبيرة المكثفة',
    baseCredits: 1500,
    bonusCredits: 300,
    priceUsd: 29,
    isPopular: false,
    featuresAr: [
      '1500 + 300 كريديت إضافي مجاناً (1800 إجمالي)',
      'أقل تكلفة للكريديت الواحد',
      'رصيد دائم لا تنتهي صلاحيته أبداً',
      'مثالية للتوليد الدفعي ومقارنة البدائل',
    ],
  },
];

export const STUDIO_RESOLUTION_MULTIPLIERS: Record<RenderResolution, number> = {
  '1K': 1.0,
  '2K': 1.5,
  '4K': 2.0,
};

export function resolveEngineBaseCost(
  modelOrName?: string | null,
  explicitCost?: number | null,
  liveEngines: StudioEngineRate[] = STUDIO_ENGINE_RATES
): number {
  const normalized = (modelOrName ?? '').toLowerCase();
  const findRate = (slug: StudioEngineRate['slug'], fallback: number) =>
    liveEngines.find((e) => e.slug === slug)?.baseCost ?? fallback;

  if (normalized.includes('klein')) return findRate('flux-3-klein', 1);
  if (normalized.includes('nano')) return findRate('nano-banana-pro', 12);
  if (normalized.includes('flux')) return findRate('flux-3', 4);
  if (typeof explicitCost === 'number' && explicitCost > 0) return explicitCost;
  return findRate('flux-3', 4);
}

export function computeLiveRenderCost(params: {
  baseCost: number;
  batchCount: number;
  resolution: RenderResolution;
  multipliers?: Record<RenderResolution, number>;
}): number {
  const multMap = params.multipliers ?? STUDIO_RESOLUTION_MULTIPLIERS;
  const multiplier = multMap[params.resolution] ?? 1.0;
  const safeBatch = Math.max(1, Math.floor(params.batchCount));
  return Math.max(1, Math.ceil(params.baseCost * safeBatch * multiplier));
}

const TRANSACTIONS_PAGE_SIZE = 10;

interface StudioHudStore {
  user: StudioUser;
  isProfileLoaded: boolean;
  creditsBalance: number;
  promptExtractorUsed: number;
  promptExtractorLimit: number;
  engines: StudioEngineRate[];
  resolutionMultipliers: Record<RenderResolution, number>;
  packages: StudioPackage[];
  hudToast: StudioHudToastState | null;

  walletModalOpen: boolean;
  walletModalTab: WalletModalTab;
  transactions: StudioTransaction[];
  transactionsTotal: number;
  transactionsHasMore: boolean;
  transactionsLoading: boolean;
  transactionsError: string | null;

  hydrateFromSupabase: () => Promise<void>;
  signOut: () => Promise<void>;
  syncCreditsBalance: (balance: number) => void;
  syncPromptExtractorUsage: (used: number, limit?: number) => void;
  openWalletModal: (tab?: WalletModalTab) => void;
  closeWalletModal: () => void;
  setWalletModalTab: (tab: WalletModalTab) => void;
  fetchTransactions: (reset?: boolean) => Promise<void>;
  redeemVoucher: (rawCode: string) => Promise<VoucherRedeemResult>;
  triggerInsufficientCreditsToast: () => void;
  triggerAutoRefundToast: (refundedCredits: number) => void;
  dismissHudToast: () => void;
}

let toastTimer: ReturnType<typeof setTimeout> | null = null;

function scheduleToastDismiss(
  set: (partial: Partial<StudioHudStore>) => void,
  id: string
) {
  if (toastTimer) clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    set({ hudToast: null });
  }, 6000);
  void id;
}

export const useStudioHudStore = create<StudioHudStore>((set, get) => ({
  user: {
    fullName: '',
    email: '',
    role: 'student',
  },
  isProfileLoaded: false,
  creditsBalance: 0,
  promptExtractorUsed: 0,
  promptExtractorLimit: 15,
  engines: STUDIO_ENGINE_RATES,
  resolutionMultipliers: STUDIO_RESOLUTION_MULTIPLIERS,
  packages: STUDIO_PACKAGES,
  hudToast: null,

  walletModalOpen: false,
  walletModalTab: 'topup',
  transactions: [],
  transactionsTotal: 0,
  transactionsHasMore: false,
  transactionsLoading: false,
  transactionsError: null,

  hydrateFromSupabase: async () => {
    try {
      const supabase = createClient();
      const {
        data: { user: authUser },
      } = await supabase.auth.getUser();

      if (!authUser) {
        set({ isProfileLoaded: true });
        return;
      }

      const [
        { data: profile },
        { data: engineRows },
        { data: multRows },
        { data: packageRows },
      ] = await Promise.all([
        supabase
          .from('profiles')
          .select(
            'full_name, email, role, credits_balance, prompt_extractor_count, prompt_extractor_reset_date, is_suspended'
          )
          .eq('id', authUser.id)
          .maybeSingle(),
        supabase
          .from('engines')
          .select('id, display_name, credit_cost, is_active, sort_order')
          .eq('is_active', true)
          .order('sort_order', { ascending: true }),
        supabase
          .from('resolution_multipliers')
          .select('resolution, multiplier'),
        supabase
          .from('packages')
          .select(
            'id, slug, name_en, name_ar, subtitle_ar, base_credits, bonus_credits, price_usd, features_ar, is_popular, sort_order'
          )
          .eq('is_active', true)
          .order('sort_order', { ascending: true }),
      ]);

      const nextEngines: StudioEngineRate[] =
        engineRows && engineRows.length > 0
          ? engineRows
              .filter(
                (
                  r
                ): r is {
                  id: StudioEngineRate['slug'];
                  display_name: string;
                  credit_cost: number;
                  is_active: boolean;
                  sort_order: number;
                } =>
                  r.id === 'flux-3-klein' ||
                  r.id === 'flux-3' ||
                  r.id === 'nano-banana-pro'
              )
              .map((r) => {
                const fallback = STUDIO_ENGINE_RATES.find(
                  (e) => e.slug === r.id
                );
                return {
                  slug: r.id,
                  name: r.display_name || fallback?.name || r.id,
                  labelAr: fallback?.labelAr || r.display_name,
                  baseCost: Math.max(
                    1,
                    Number(r.credit_cost ?? fallback?.baseCost ?? 4)
                  ),
                };
              })
          : STUDIO_ENGINE_RATES;

      const nextMultipliers: Record<RenderResolution, number> = {
        ...STUDIO_RESOLUTION_MULTIPLIERS,
      };
      for (const row of multRows ?? []) {
        if (
          (row.resolution === '1K' ||
            row.resolution === '2K' ||
            row.resolution === '4K') &&
          Number(row.multiplier) > 0
        ) {
          nextMultipliers[row.resolution] = Number(row.multiplier);
        }
      }

      const nextPackages: StudioPackage[] =
        packageRows && packageRows.length > 0
          ? packageRows.map((row) => ({
              id: String(row.id),
              slug: String(row.slug ?? row.id),
              nameEn: String(row.name_en ?? ''),
              nameAr: String(row.name_ar ?? ''),
              subtitleAr: String(row.subtitle_ar ?? ''),
              baseCredits: Math.max(1, Number(row.base_credits ?? 0)),
              bonusCredits: Math.max(0, Number(row.bonus_credits ?? 0)),
              priceUsd: Math.max(0, Number(row.price_usd ?? 0)),
              isPopular: Boolean(row.is_popular),
              featuresAr: Array.isArray(row.features_ar)
                ? row.features_ar.map((f) => String(f))
                : [],
            }))
          : STUDIO_PACKAGES;

      if (!profile) {
        set({
          user: {
            fullName:
              (authUser.user_metadata?.full_name as string | undefined) ?? '',
            email: authUser.email ?? '',
            role: 'student',
          },
          engines: nextEngines,
          resolutionMultipliers: nextMultipliers,
          packages: nextPackages,
          isProfileLoaded: true,
        });
        return;
      }

      const todayDamascus = getTodayDamascusDate();
      const effectiveExtractorUsed =
        profile.prompt_extractor_reset_date &&
        profile.prompt_extractor_reset_date < todayDamascus
          ? 0
          : Math.max(0, Number(profile.prompt_extractor_count ?? 0));

      set({
        user: {
          fullName:
            profile.full_name?.trim() ||
            (authUser.user_metadata?.full_name as string | undefined) ||
            '',
          email: profile.email || authUser.email || '',
          role: profile.role === 'admin' ? 'admin' : 'student',
        },
        creditsBalance: Math.max(0, Number(profile.credits_balance ?? 0)),
        promptExtractorUsed: effectiveExtractorUsed,
        engines: nextEngines,
        resolutionMultipliers: nextMultipliers,
        packages: nextPackages,
        isProfileLoaded: true,
      });
    } catch {
      set({ isProfileLoaded: true });
    }
  },

  signOut: async () => {
    try {
      const supabase = createClient();
      await supabase.auth.signOut();
    } catch {
      // ignore client sign-out error
    } finally {
      set({
        user: { fullName: '', email: '', role: 'student' },
        isProfileLoaded: false,
        creditsBalance: 0,
        promptExtractorUsed: 0,
        walletModalOpen: false,
        transactions: [],
        transactionsTotal: 0,
        transactionsHasMore: false,
      });
    }
  },

  syncCreditsBalance: (balance) => {
    set({ creditsBalance: Math.max(0, Math.floor(balance)) });
    if (get().walletModalOpen) {
      void get().fetchTransactions(true);
    }
  },

  syncPromptExtractorUsage: (used, limit) =>
    set((state) => ({
      promptExtractorUsed: Math.max(0, Math.floor(used)),
      promptExtractorLimit:
        typeof limit === 'number' && limit > 0
          ? Math.floor(limit)
          : state.promptExtractorLimit,
    })),

  openWalletModal: (tab = 'topup') => {
    set({
      walletModalOpen: true,
      walletModalTab: tab,
    });
    void get().fetchTransactions(true);
  },

  closeWalletModal: () => set({ walletModalOpen: false }),

  setWalletModalTab: (tab) => {
    set({ walletModalTab: tab });
    if (tab === 'history') {
      void get().fetchTransactions(true);
    }
  },

  fetchTransactions: async (reset = false) => {
    const state = get();
    if (state.transactionsLoading) return;

    const offset = reset ? 0 : state.transactions.length;
    set({ transactionsLoading: true, transactionsError: null });

    try {
      const res = await fetch(
        `/api/credits/transactions?offset=${offset}&limit=${TRANSACTIONS_PAGE_SIZE}`,
        { cache: 'no-store' }
      );
      const json = (await res.json()) as {
        ok?: boolean;
        transactions?: StudioTransaction[];
        totalCount?: number;
        hasMore?: boolean;
        error?: string;
      };

      if (!res.ok || !json.ok || !Array.isArray(json.transactions)) {
        set({
          transactionsLoading: false,
          transactionsError: json.error || 'تعذر تحميل سجل العمليات',
        });
        return;
      }

      set((prev) => ({
        transactions: reset
          ? json.transactions!
          : [...prev.transactions, ...json.transactions!],
        transactionsTotal:
          typeof json.totalCount === 'number'
            ? json.totalCount
            : reset
              ? json.transactions!.length
              : prev.transactions.length + json.transactions!.length,
        transactionsHasMore: Boolean(json.hasMore),
        transactionsLoading: false,
      }));
    } catch {
      set({
        transactionsLoading: false,
        transactionsError: 'تعذر الاتصال بالخادم لتحميل سجل العمليات',
      });
    }
  },

  redeemVoucher: async (rawCode) => {
    const code = rawCode.trim().toUpperCase();
    try {
      const res = await fetch('/api/vouchers/redeem', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code }),
      });

      const json = (await res.json()) as {
        ok?: boolean;
        creditsAdded?: number;
        balanceAfter?: number;
        messageAr?: string;
        errorCode?: string;
        error?: string;
      };

      if (!res.ok || !json.ok) {
        return {
          ok: false,
          errorCode: json.errorCode ?? 'REDEEM_FAILED',
          messageAr: json.error || 'تعذر تفعيل كود الشحن، يرجى المحاولة مجدداً',
        };
      }

      const creditsAdded = Number(json.creditsAdded ?? 0);
      const balanceAfter = Number(json.balanceAfter ?? get().creditsBalance);

      set({ creditsBalance: Math.max(0, Math.floor(balanceAfter)) });
      void get().fetchTransactions(true);

      return {
        ok: true,
        creditsAdded,
        balanceAfter,
        messageAr:
          json.messageAr ||
          `تم شحن +${creditsAdded} كريديت بنجاح! رصيدك الحالي: ${balanceAfter} كريديت`,
      };
    } catch {
      return {
        ok: false,
        errorCode: 'NETWORK_ERROR',
        messageAr: 'تعذر الاتصال بالخادم لتفعيل كود الشحن',
      };
    }
  },

  triggerInsufficientCreditsToast: () => {
    const id = `toast-${Date.now()}`;
    set({
      hudToast: {
        id,
        kind: 'insufficient_credits',
        message: 'رصيدك غير كافٍ لهذه العملية',
        showTopUpCta: true,
      },
    });
    scheduleToastDismiss(set, id);
  },

  triggerAutoRefundToast: (refundedCredits) => {
    const id = `toast-${Date.now()}`;
    const safeAmount = Math.max(1, Math.floor(refundedCredits));
    set({
      hudToast: {
        id,
        kind: 'auto_refund',
        message: `تعذر إكمال التوليد — تم استرجاع ${safeAmount} كريديت تلقائياً إلى رصيدك`,
        showTopUpCta: false,
      },
    });
    scheduleToastDismiss(set, id);
  },

  dismissHudToast: () => {
    if (toastTimer) {
      clearTimeout(toastTimer);
      toastTimer = null;
    }
    set({ hudToast: null });
  },
}));
