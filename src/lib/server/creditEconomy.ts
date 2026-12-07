import type { User } from '@supabase/supabase-js';
import { createAdminClient, isAdminEmail } from '@/lib/supabase/admin';
import {
  DEFAULT_DAILY_PROMPT_LIMIT,
  DEFAULT_ECONOMY_ENGINES,
  DEFAULT_ECONOMY_PACKAGES,
  DEFAULT_RESOLUTION_MULTIPLIERS,
  type EconomyEngine,
  type EconomyPackage,
  type ResolutionMultipliers,
} from '@/lib/credits/economy';

export async function isUserAdmin(user: User | null | undefined): Promise<boolean> {
  if (!user) return false;
  if (isAdminEmail(user.email)) return true;
  try {
    const admin = createAdminClient();
    const { data } = await admin
      .from('profiles')
      .select('role')
      .eq('id', user.id)
      .maybeSingle();
    return data?.role === 'admin';
  } catch {
    return false;
  }
}

export async function loadEconomyConfig(): Promise<{
  engines: EconomyEngine[];
  packages: EconomyPackage[];
  multipliers: ResolutionMultipliers;
  dailyPromptLimit: number;
}> {
  const admin = createAdminClient();

  let engines = DEFAULT_ECONOMY_ENGINES;
  let packages = DEFAULT_ECONOMY_PACKAGES;
  let multipliers = DEFAULT_RESOLUTION_MULTIPLIERS;
  let dailyPromptLimit = DEFAULT_DAILY_PROMPT_LIMIT;

  try {
    const [engRes, pkgRes, setRes] = await Promise.all([
      admin.from('engines').select('*').order('credit_cost', { ascending: true }),
      admin.from('packages').select('*').order('price_usd', { ascending: true }),
      admin.from('credit_economy_settings').select('*').eq('id', 1).maybeSingle(),
    ]);

    if (!engRes.error && Array.isArray(engRes.data) && engRes.data.length > 0) {
      engines = engRes.data.map((r) => ({
        slug: String(r.slug),
        name: String(r.name),
        description_ar: String(r.description_ar ?? ''),
        api_cost_usd: Number(r.api_cost_usd ?? 0),
        credit_cost: Number(r.credit_cost ?? 0),
        is_active: Boolean(r.is_active ?? true),
        updated_at: r.updated_at ? String(r.updated_at) : undefined,
      }));
    }

    if (!pkgRes.error && Array.isArray(pkgRes.data) && pkgRes.data.length > 0) {
      packages = pkgRes.data.map((p) => ({
        id: String(p.id),
        slug: String(p.slug),
        name_ar: String(p.name_ar),
        subtitle_ar: String(p.subtitle_ar ?? ''),
        base_credits: Number(p.base_credits ?? 0),
        bonus_credits: Number(p.bonus_credits ?? 0),
        price_usd: Number(p.price_usd ?? 0),
        is_popular: Boolean(p.is_popular ?? false),
        features_ar: Array.isArray(p.features_ar)
          ? p.features_ar.map(String)
          : [],
        is_active: Boolean(p.is_active ?? true),
      }));
    }

    if (!setRes.error && setRes.data) {
      multipliers = {
        '1K': Number(setRes.data.mult_1k ?? 1.0) || 1.0,
        '2K': Number(setRes.data.mult_2k ?? 1.5) || 1.5,
        '4K': Number(setRes.data.mult_4k ?? 2.0) || 2.0,
      };
      dailyPromptLimit = Math.max(
        0,
        Number(setRes.data.daily_free_prompt_limit ?? DEFAULT_DAILY_PROMPT_LIMIT)
      );
    }
  } catch {
    // Graceful fallback to defaults if migration not yet applied
  }

  return { engines, packages, multipliers, dailyPromptLimit };
}
