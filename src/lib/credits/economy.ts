import type { RenderResolution } from '@/types/workflow';

export const CREDIT_VALUE_USD = 0.01;
export const EXPECTED_CREDIT_COST_USD = 0.008725;
export const FREE_TRIAL_CREDITS = 20;
export const DEFAULT_DAILY_PROMPT_LIMIT = 15;

export interface EconomyEngine {
  slug: string;
  name: string;
  description_ar: string;
  api_cost_usd: number;
  credit_cost: number;
  is_active: boolean;
  updated_at?: string;
}

export interface ResolutionMultipliers {
  '1K': number;
  '2K': number;
  '4K': number;
}

export interface EconomyPackage {
  id: string;
  slug: string;
  name_ar: string;
  subtitle_ar: string;
  base_credits: number;
  bonus_credits: number;
  price_usd: number;
  is_popular: boolean;
  features_ar: string[];
  is_active: boolean;
}

export interface TransactionRecord {
  id: string;
  user_id?: string;
  type:
    | 'trial_bonus'
    | 'voucher_redeem'
    | 'admin_topup'
    | 'generation_spend'
    | 'error_refund'
    | string;
  credits_delta: number;
  api_cost_usd?: number;
  revenue_usd?: number;
  engine_slug?: string | null;
  description_ar?: string;
  created_at: string;
}

export const DEFAULT_RESOLUTION_MULTIPLIERS: ResolutionMultipliers = {
  '1K': 1.0,
  '2K': 1.5,
  '4K': 2.0,
};

export const DEFAULT_ECONOMY_ENGINES: EconomyEngine[] = [
  {
    slug: 'flux-3-klein',
    name: 'Flux 3 Klein',
    description_ar: 'مسودات سريعة واختبار الأفكار المعمارية الأولية',
    api_cost_usd: 0.007,
    credit_cost: 1,
    is_active: true,
  },
  {
    slug: 'flux-3',
    name: 'Flux 3',
    description_ar: 'رندر معماري واقعي متوازن للكتل والخامات',
    api_cost_usd: 0.037,
    credit_cost: 4,
    is_active: true,
  },
  {
    slug: 'nano-banana-pro',
    name: 'Nano Banana Pro',
    description_ar: 'رندر نهائي احترافي بدقة 4K ودعم حتى 10 صور مرجعية',
    api_cost_usd: 0.12,
    credit_cost: 12,
    is_active: true,
  },
  {
    slug: 'extract-prompt',
    name: 'استخراج البرومبت من الصورة',
    description_ar: 'أداة مجانية (15 محاولة يومياً) لكتابة برومبت معماري إنجليزي من الصورة',
    api_cost_usd: 0.002,
    credit_cost: 0,
    is_active: true,
  },
];

export const DEFAULT_ECONOMY_PACKAGES: EconomyPackage[] = [
  {
    id: 'starter',
    slug: 'starter',
    name_ar: 'باقة الطالب',
    subtitle_ar: 'Starter — مثالية لمشاريع التخرج والمسودات السريعة',
    base_credits: 250,
    bonus_credits: 0,
    price_usd: 5,
    is_popular: false,
    features_ar: [
      'رصيد دائم لا تنتهي صلاحيته أبداً',
      'يكفي لـ ~250 مسودة سريعة أو ~62 رندر واقعي',
      'مكتبة برومبتات معمارية احترافية مجاناً',
      'أداة استخراج البرومبت من الصورة (15/يوم مجاناً)',
    ],
    is_active: true,
  },
  {
    id: 'pro',
    slug: 'pro',
    name_ar: 'المشروع المتكامل',
    subtitle_ar: 'Pro — الأكثر طلباً لمشاريع التصميم والإظهار الكاملة',
    base_credits: 600,
    bonus_credits: 50,
    price_usd: 12,
    is_popular: true,
    features_ar: [
      '+50 كريديت هدية إضافية (الإجمالي 650 كريديت)',
      'رصيد دائم لا تنتهي صلاحيته أبداً',
      'يكفي لـ ~162 رندر واقعي أو ~54 لقطة 4K',
      'قوالب عُقدية جاهزة + مكتبة برومبتات + شرح فيديو 15 دقيقة',
    ],
    is_active: true,
  },
  {
    id: 'studio',
    slug: 'studio',
    name_ar: 'المكتب الهندسي',
    subtitle_ar: 'Studio — للمكاتب المعمارية والاستوديوهات عالية الإنتاج',
    base_credits: 1500,
    bonus_credits: 300,
    price_usd: 29,
    is_popular: false,
    features_ar: [
      '+300 كريديت هدية إضافية (الإجمالي 1,800 كريديت)',
      'رصيد دائم لا تنتهي صلاحيته أبداً',
      'يكفي لـ ~450 رندر واقعي أو ~150 لقطة نهائية 4K',
      'كامل القوالب الاحترافية + مكتبة البرومبتات + دعم أولوية عبر واتساب',
    ],
    is_active: true,
  },
];

export function resolveEngineSlug(
  model?: string | null,
  engineId?: string | null
): string {
  const combined = `${engineId ?? ''} ${model ?? ''}`.toLowerCase();
  if (combined.includes('klein')) return 'flux-3-klein';
  if (combined.includes('nano') && combined.includes('pro')) return 'nano-banana-pro';
  if (combined.includes('nano')) return 'nano-banana-pro';
  if (combined.includes('flux')) return 'flux-3';
  if (combined.includes('extract') || combined.includes('vision')) return 'extract-prompt';
  return 'flux-3';
}

export function getBaseCreditsForModel(
  model?: string | null,
  engines: EconomyEngine[] = DEFAULT_ECONOMY_ENGINES
): number {
  const slug = resolveEngineSlug(model);
  const found = engines.find((e) => e.slug === slug);
  if (found) return found.credit_cost;
  const fallback = DEFAULT_ECONOMY_ENGINES.find((e) => e.slug === slug);
  return fallback?.credit_cost ?? 4;
}

export function getResolutionMultiplier(
  resolution?: string | null,
  multipliers: ResolutionMultipliers = DEFAULT_RESOLUTION_MULTIPLIERS
): number {
  const res = (resolution ?? '1K').toUpperCase() as RenderResolution;
  if (res === '4K') return multipliers['4K'] ?? 2.0;
  if (res === '2K') return multipliers['2K'] ?? 1.5;
  return multipliers['1K'] ?? 1.0;
}

export function calculateGenerationCredits(params: {
  baseCredits: number;
  batchCount?: number;
  resolution?: string | null;
  multipliers?: ResolutionMultipliers;
}): number {
  const base = Math.max(0, Number(params.baseCredits) || 0);
  const batch = Math.max(1, Math.floor(Number(params.batchCount) || 1));
  const mult = getResolutionMultiplier(params.resolution, params.multipliers);
  return Math.ceil(base * batch * mult);
}

export const ARAB_COUNTRY_CODES = [
  { code: '+963', country: 'سوريا', flag: '🇸🇾' },
  { code: '+961', country: 'لبنان', flag: '🇱🇧' },
  { code: '+962', country: 'الأردن', flag: '🇯🇴' },
  { code: '+966', country: 'السعودية', flag: '🇸🇦' },
  { code: '+971', country: 'الإمارات', flag: '🇦🇪' },
  { code: '+964', country: 'العراق', flag: '🇮🇶' },
  { code: '+20', country: 'مصر', flag: '🇪🇬' },
  { code: '+90', country: 'تركيا', flag: '🇹🇷' },
] as const;

const DISPOSABLE_EMAIL_DOMAINS = new Set([
  'mailinator.com',
  'guerrillamail.com',
  'guerrillamail.net',
  '10minutemail.com',
  'tempmail.com',
  'temp-mail.org',
  'yopmail.com',
  'throwawaymail.com',
  'sharklasers.com',
  'getnada.com',
  'dispostable.com',
  'trashmail.com',
  'maildrop.cc',
  'mohmal.com',
  'fakeinbox.com',
  'mintemail.com',
  'emailondeck.com',
  'burnermail.io',
]);

export function isDisposableEmail(email: string): boolean {
  const domain = email.trim().toLowerCase().split('@')[1] ?? '';
  if (!domain) return false;
  return DISPOSABLE_EMAIL_DOMAINS.has(domain);
}

export function formatWhatsAppE164(countryCode: string, localNumber: string): string {
  const digits = localNumber.replace(/[^\d]/g, '').replace(/^0+/, '');
  const cleanCode = countryCode.startsWith('+') ? countryCode : `+${countryCode}`;
  return `${cleanCode}${digits}`;
}

export function buildAdminWhatsAppOrderUrl(params: {
  studentName: string;
  studentEmail: string;
  pkg: EconomyPackage;
}): string {
  const rawAdminPhone =
    process.env.NEXT_PUBLIC_ADMIN_WHATSAPP?.replace(/[^\d]/g, '') || '963900000000';
  const totalCredits = params.pkg.base_credits + params.pkg.bonus_credits;
  const text = [
    'مرحباً، أرغب بطلب كود شحن لباقة ArchFlow Studio:',
    `• الباقة: ${params.pkg.name_ar} (${totalCredits} كريديت — $${params.pkg.price_usd})`,
    `• الاسم: ${params.studentName || 'طالب'}`,
    `• البريد الإلكتروني: ${params.studentEmail}`,
  ].join('\n');

  return `https://wa.me/${rawAdminPhone}?text=${encodeURIComponent(text)}`;
}

export function getTransactionTypeLabelAr(type: string): string {
  switch (type) {
    case 'trial_bonus':
      return 'هدية التجربة المجانية';
    case 'voucher_redeem':
    case 'redeem':
      return 'شحن كود باقة';
    case 'admin_topup':
      return 'تعديل إداري للرصيد';
    case 'generation_spend':
    case 'generation_debit':
      return 'توليد صورة';
    case 'error_refund':
    case 'generation_refund':
      return 'استرداد تلقائي (فشل توليد)';
    default:
      return type;
  }
}
