-- ============================================================================
-- ArchFlow Studio — Complete Unified Credit Economy Migration
-- File: supabase/migrations/credit_system.sql
-- Safe to run on both fresh databases and existing ArchFlow databases.
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- ----------------------------------------------------------------------------
-- 1. Profiles (extends auth.users)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name TEXT NOT NULL DEFAULT '',
  email TEXT UNIQUE NOT NULL,
  whatsapp TEXT UNIQUE,
  credits_balance INTEGER NOT NULL DEFAULT 0 CHECK (credits_balance >= 0),
  role TEXT NOT NULL DEFAULT 'student' CHECK (role IN ('student', 'admin')),
  daily_prompt_uses INTEGER NOT NULL DEFAULT 0 CHECK (daily_prompt_uses >= 0),
  last_prompt_reset DATE NOT NULL DEFAULT CURRENT_DATE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Upgrade existing profiles table if 001_init_credits.sql was already applied
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS whatsapp TEXT,
  ADD COLUMN IF NOT EXISTS credits_balance INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS daily_prompt_uses INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS last_prompt_reset DATE NOT NULL DEFAULT CURRENT_DATE;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'profiles_credits_balance_check'
  ) THEN
    ALTER TABLE public.profiles
      ADD CONSTRAINT profiles_credits_balance_check CHECK (credits_balance >= 0);
  END IF;
END $$;

CREATE UNIQUE INDEX IF NOT EXISTS idx_profiles_whatsapp_unique
  ON public.profiles (whatsapp)
  WHERE whatsapp IS NOT NULL AND whatsapp <> '';

-- ----------------------------------------------------------------------------
-- 2. Claimed WhatsApp Trials (anti-abuse table)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.claimed_whatsapp_trials (
  whatsapp TEXT PRIMARY KEY,
  first_user_id UUID,
  claimed_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ----------------------------------------------------------------------------
-- 3. Engines Table (Unified Credit Pricing & Real API Cost Tracking)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.engines (
  slug TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  description_ar TEXT NOT NULL DEFAULT '',
  api_cost_usd NUMERIC(10, 4) NOT NULL DEFAULT 0 CHECK (api_cost_usd >= 0),
  credit_cost INTEGER NOT NULL DEFAULT 1 CHECK (credit_cost >= 0),
  is_active BOOLEAN NOT NULL DEFAULT true,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

INSERT INTO public.engines (slug, name, description_ar, api_cost_usd, credit_cost, is_active)
VALUES
  ('flux-3-klein', 'Flux 3 Klein', 'مسودات سريعة واختبار الأفكار المعمارية الأولية', 0.0070, 1, true),
  ('flux-3', 'Flux 3', 'رندر معماري واقعي متوازن للكتل والخامات', 0.0370, 4, true),
  ('nano-banana-pro', 'Nano Banana Pro', 'رندر نهائي احترافي بدقة 4K ودعم حتى 10 صور مرجعية', 0.1200, 12, true),
  ('extract-prompt', 'استخراج البرومبت من الصورة', 'أداة مجانية (15 محاولة يومياً) لكتابة برومبت معماري إنجليزي من الصورة', 0.0020, 0, true)
ON CONFLICT (slug) DO UPDATE SET
  name = EXCLUDED.name,
  description_ar = EXCLUDED.description_ar,
  api_cost_usd = EXCLUDED.api_cost_usd,
  credit_cost = EXCLUDED.credit_cost,
  updated_at = now();

-- ----------------------------------------------------------------------------
-- 4. Resolution Multipliers & Economy Settings (Admin-configurable singleton)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.credit_economy_settings (
  id INTEGER PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  mult_1k NUMERIC(5, 2) NOT NULL DEFAULT 1.00 CHECK (mult_1k > 0),
  mult_2k NUMERIC(5, 2) NOT NULL DEFAULT 1.50 CHECK (mult_2k > 0),
  mult_4k NUMERIC(5, 2) NOT NULL DEFAULT 2.00 CHECK (mult_4k > 0),
  daily_free_prompt_limit INTEGER NOT NULL DEFAULT 15 CHECK (daily_free_prompt_limit >= 0),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

INSERT INTO public.credit_economy_settings (id, mult_1k, mult_2k, mult_4k, daily_free_prompt_limit)
VALUES (1, 1.00, 1.50, 2.00, 15)
ON CONFLICT (id) DO NOTHING;

-- ----------------------------------------------------------------------------
-- 5. Non-Expiring Packages Table
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.packages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug TEXT UNIQUE NOT NULL,
  name_ar TEXT NOT NULL,
  subtitle_ar TEXT NOT NULL DEFAULT '',
  base_credits INTEGER NOT NULL CHECK (base_credits > 0),
  bonus_credits INTEGER NOT NULL DEFAULT 0 CHECK (bonus_credits >= 0),
  price_usd NUMERIC(10, 2) NOT NULL CHECK (price_usd >= 0),
  is_popular BOOLEAN NOT NULL DEFAULT false,
  features_ar JSONB NOT NULL DEFAULT '[]'::jsonb,
  is_active BOOLEAN NOT NULL DEFAULT true,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

INSERT INTO public.packages (slug, name_ar, subtitle_ar, base_credits, bonus_credits, price_usd, is_popular, features_ar, is_active)
VALUES
  (
    'starter',
    'باقة الطالب',
    'Starter — مثالية لمشاريع التخرج والمسودات السريعة',
    250,
    0,
    5.00,
    false,
    '["رصيد دائم لا تنتهي صلاحيته أبداً", "يكفي لـ ~250 مسودة سريعة أو ~62 رندر واقعي", "مكتبة برومبتات معمارية احترافية مجاناً", "أداة استخراج البرومبت من الصورة (15/يوم مجاناً)"]'::jsonb,
    true
  ),
  (
    'pro',
    'المشروع المتكامل',
    'Pro — الأكثر طلباً لمشاريع التصميم والإظهار الكاملة',
    600,
    50,
    12.00,
    true,
    '["+50 كريديت هدية إضافية (الإجمالي 650 كريديت)", "رصيد دائم لا تنتهي صلاحيته أبداً", "يكفي لـ ~162 رندر واقعي أو ~54 لقطة 4K", "قوالب عُقدية جاهزة + مكتبة برومبتات + شرح فيديو 15 دقيقة"]'::jsonb,
    true
  ),
  (
    'studio',
    'المكتب الهندسي',
    'Studio — للمكاتب المعمارية والاستوديوهات عالية الإنتاج',
    1500,
    300,
    29.00,
    false,
    '["+300 كريديت هدية إضافية (الإجمالي 1,800 كريديت)", "رصيد دائم لا تنتهي صلاحيته أبداً", "يكفي لـ ~450 رندر واقعي أو ~150 لقطة نهائية 4K", "كامل القوالب الاحترافية + مكتبة البرومبتات + دعم أولوية عبر واتساب"]'::jsonb,
    true
  )
ON CONFLICT (slug) DO UPDATE SET
  name_ar = EXCLUDED.name_ar,
  subtitle_ar = EXCLUDED.subtitle_ar,
  base_credits = EXCLUDED.base_credits,
  bonus_credits = EXCLUDED.bonus_credits,
  price_usd = EXCLUDED.price_usd,
  is_popular = EXCLUDED.is_popular,
  features_ar = EXCLUDED.features_ar,
  updated_at = now();

-- ----------------------------------------------------------------------------
-- 6. Vouchers Table (Top-Up Codes)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.vouchers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code TEXT UNIQUE NOT NULL,
  credits_amount INTEGER NOT NULL CHECK (credits_amount > 0),
  price_paid_usd NUMERIC(10, 2) NOT NULL DEFAULT 0 CHECK (price_paid_usd >= 0),
  package_slug TEXT,
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'redeemed', 'disabled')),
  redeemed_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  redeemed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_vouchers_status_created
  ON public.vouchers (status, created_at DESC);

-- ----------------------------------------------------------------------------
-- 7. Transactions Table (Full Financial Ledger)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.transactions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  type TEXT NOT NULL CHECK (type IN ('trial_bonus', 'voucher_redeem', 'admin_topup', 'generation_spend', 'error_refund')),
  credits_delta INTEGER NOT NULL,
  api_cost_usd NUMERIC(10, 4) NOT NULL DEFAULT 0,
  revenue_usd NUMERIC(10, 2) NOT NULL DEFAULT 0,
  engine_slug TEXT,
  description_ar TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_transactions_user_created
  ON public.transactions (user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_transactions_type_created
  ON public.transactions (type, created_at DESC);

-- ----------------------------------------------------------------------------
-- 8. Auth Trigger: handle_new_user (20 Free Trial Credits Once Per WhatsApp)
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_full_name TEXT;
  v_whatsapp TEXT;
  v_already_claimed BOOLEAN := FALSE;
  v_initial_credits INTEGER := 0;
BEGIN
  v_full_name := COALESCE(NULLIF(TRIM(NEW.raw_user_meta_data ->> 'full_name'), ''), split_part(COALESCE(NEW.email, ''), '@', 1));
  v_whatsapp := NULLIF(TRIM(COALESCE(NEW.raw_user_meta_data ->> 'whatsapp', '')), '');

  IF v_whatsapp IS NOT NULL THEN
    SELECT EXISTS(
      SELECT 1 FROM public.claimed_whatsapp_trials WHERE whatsapp = v_whatsapp
    ) INTO v_already_claimed;

    IF NOT v_already_claimed THEN
      INSERT INTO public.claimed_whatsapp_trials (whatsapp, first_user_id)
      VALUES (v_whatsapp, NEW.id)
      ON CONFLICT (whatsapp) DO NOTHING;

      IF FOUND THEN
        v_initial_credits := 20;
      END IF;
    END IF;
  END IF;

  INSERT INTO public.profiles (
    id,
    full_name,
    email,
    whatsapp,
    credits_balance,
    role,
    daily_prompt_uses,
    last_prompt_reset
  )
  VALUES (
    NEW.id,
    v_full_name,
    COALESCE(NEW.email, ''),
    v_whatsapp,
    v_initial_credits,
    'student',
    0,
    CURRENT_DATE
  )
  ON CONFLICT (id) DO UPDATE SET
    full_name = COALESCE(NULLIF(EXCLUDED.full_name, ''), public.profiles.full_name),
    whatsapp = COALESCE(EXCLUDED.whatsapp, public.profiles.whatsapp);

  IF v_initial_credits > 0 THEN
    INSERT INTO public.transactions (
      user_id,
      type,
      credits_delta,
      api_cost_usd,
      revenue_usd,
      engine_slug,
      description_ar
    )
    VALUES (
      NEW.id,
      'trial_bonus',
      v_initial_credits,
      0,
      0,
      NULL,
      'رصيد التجربة المجاني عند التسجيل الأول (+20 كريديت)'
    );
  END IF;

  -- Keep legacy wallets table synchronized if it exists
  IF to_regclass('public.wallets') IS NOT NULL THEN
    INSERT INTO public.wallets (user_id, available_credits, reserved_credits)
    VALUES (NEW.id, v_initial_credits, 0)
    ON CONFLICT (user_id) DO UPDATE SET
      available_credits = GREATEST(public.wallets.available_credits, v_initial_credits),
      updated_at = now();
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_new_user();

-- ----------------------------------------------------------------------------
-- 9. Row Level Security (RLS)
-- ----------------------------------------------------------------------------
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.claimed_whatsapp_trials ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.engines ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.credit_economy_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.packages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.vouchers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.transactions ENABLE ROW LEVEL SECURITY;

-- Profiles: own read only (balance mutations strictly via SECURITY DEFINER RPC / service_role)
DROP POLICY IF EXISTS "profiles_select_own" ON public.profiles;
CREATE POLICY "profiles_select_own"
  ON public.profiles FOR SELECT
  TO authenticated
  USING (auth.uid() = id);

-- Transactions: own read only
DROP POLICY IF EXISTS "transactions_select_own" ON public.transactions;
CREATE POLICY "transactions_select_own"
  ON public.transactions FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

-- Engines: authenticated read of active engines
DROP POLICY IF EXISTS "engines_select_authenticated" ON public.engines;
CREATE POLICY "engines_select_authenticated"
  ON public.engines FOR SELECT
  TO authenticated
  USING (is_active = true);

-- Packages: authenticated read of active packages (hidden from anon/public landing page)
DROP POLICY IF EXISTS "packages_select_authenticated" ON public.packages;
CREATE POLICY "packages_select_authenticated"
  ON public.packages FOR SELECT
  TO authenticated
  USING (is_active = true);

-- Credit Economy Settings: authenticated read
DROP POLICY IF EXISTS "credit_economy_settings_select_auth" ON public.credit_economy_settings;
CREATE POLICY "credit_economy_settings_select_auth"
  ON public.credit_economy_settings FOR SELECT
  TO authenticated
  USING (true);

-- claimed_whatsapp_trials & vouchers: NO browser policies (service_role / RPC only)

-- ----------------------------------------------------------------------------
-- 10. Atomic PostgreSQL RPC Functions (SECURITY DEFINER)
-- ----------------------------------------------------------------------------

-- 10.1 deduct_credits_for_generation
CREATE OR REPLACE FUNCTION public.deduct_credits_for_generation(
  p_user_id UUID,
  p_engine_slug TEXT,
  p_credits_cost INTEGER,
  p_api_cost_usd NUMERIC,
  p_desc TEXT
)
RETURNS INTEGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_current_balance INTEGER;
  v_new_balance INTEGER;
BEGIN
  IF p_credits_cost < 0 THEN
    RAISE EXCEPTION 'INVALID_CREDITS_AMOUNT';
  END IF;

  SELECT credits_balance INTO v_current_balance
  FROM public.profiles
  WHERE id = p_user_id
  FOR UPDATE;

  IF NOT FOUND OR v_current_balance < p_credits_cost THEN
    RAISE EXCEPTION 'INSUFFICIENT_CREDITS';
  END IF;

  v_new_balance := v_current_balance - p_credits_cost;

  UPDATE public.profiles
  SET credits_balance = v_new_balance
  WHERE id = p_user_id;

  IF to_regclass('public.wallets') IS NOT NULL THEN
    UPDATE public.wallets
    SET available_credits = v_new_balance,
        updated_at = now()
    WHERE user_id = p_user_id;
  END IF;

  INSERT INTO public.transactions (
    user_id,
    type,
    credits_delta,
    api_cost_usd,
    revenue_usd,
    engine_slug,
    description_ar
  )
  VALUES (
    p_user_id,
    'generation_spend',
    -p_credits_cost,
    COALESCE(p_api_cost_usd, 0),
    0,
    p_engine_slug,
    COALESCE(NULLIF(p_desc, ''), 'توليد صورة عبر ' || COALESCE(p_engine_slug, 'AI'))
  );

  RETURN v_new_balance;
END;
$$;

-- 10.2 refund_failed_generation
CREATE OR REPLACE FUNCTION public.refund_failed_generation(
  p_user_id UUID,
  p_engine_slug TEXT,
  p_credits_cost INTEGER,
  p_desc TEXT
)
RETURNS INTEGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_new_balance INTEGER;
BEGIN
  IF p_credits_cost <= 0 THEN
    SELECT credits_balance INTO v_new_balance FROM public.profiles WHERE id = p_user_id;
    RETURN COALESCE(v_new_balance, 0);
  END IF;

  UPDATE public.profiles
  SET credits_balance = credits_balance + p_credits_cost
  WHERE id = p_user_id
  RETURNING credits_balance INTO v_new_balance;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'PROFILE_NOT_FOUND';
  END IF;

  IF to_regclass('public.wallets') IS NOT NULL THEN
    UPDATE public.wallets
    SET available_credits = v_new_balance,
        updated_at = now()
    WHERE user_id = p_user_id;
  END IF;

  INSERT INTO public.transactions (
    user_id,
    type,
    credits_delta,
    api_cost_usd,
    revenue_usd,
    engine_slug,
    description_ar
  )
  VALUES (
    p_user_id,
    'error_refund',
    p_credits_cost,
    0,
    0,
    p_engine_slug,
    COALESCE(NULLIF(p_desc, ''), 'استرداد تلقائي بسبب فشل التوليد')
  );

  RETURN v_new_balance;
END;
$$;

-- 10.3 redeem_voucher_code
CREATE OR REPLACE FUNCTION public.redeem_voucher_code(
  p_user_id UUID,
  p_code TEXT
)
RETURNS TABLE (
  voucher_id UUID,
  credits_added INTEGER,
  new_balance INTEGER,
  package_slug TEXT
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_voucher public.vouchers%ROWTYPE;
  v_new_balance INTEGER;
  v_clean_code TEXT;
BEGIN
  v_clean_code := UPPER(TRIM(COALESCE(p_code, '')));
  IF v_clean_code = '' THEN
    RAISE EXCEPTION 'INVALID_OR_REDEEMED_CODE';
  END IF;

  UPDATE public.vouchers
  SET status = 'redeemed',
      redeemed_by = p_user_id,
      redeemed_at = now()
  WHERE UPPER(code) = v_clean_code
    AND status = 'active'
  RETURNING * INTO v_voucher;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'INVALID_OR_REDEEMED_CODE';
  END IF;

  UPDATE public.profiles
  SET credits_balance = credits_balance + v_voucher.credits_amount
  WHERE id = p_user_id
  RETURNING credits_balance INTO v_new_balance;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'PROFILE_NOT_FOUND';
  END IF;

  IF to_regclass('public.wallets') IS NOT NULL THEN
    UPDATE public.wallets
    SET available_credits = v_new_balance,
        updated_at = now()
    WHERE user_id = p_user_id;
  END IF;

  INSERT INTO public.transactions (
    user_id,
    type,
    credits_delta,
    api_cost_usd,
    revenue_usd,
    engine_slug,
    description_ar
  )
  VALUES (
    p_user_id,
    'voucher_redeem',
    v_voucher.credits_amount,
    0,
    COALESCE(v_voucher.price_paid_usd, 0),
    NULL,
    'شحن كود الباقة (' || v_voucher.code || ')'
  );

  RETURN QUERY SELECT v_voucher.id, v_voucher.credits_amount, v_new_balance, v_voucher.package_slug;
END;
$$;

-- 10.4 admin_adjust_credits (manual admin +/- adjustment with audit note)
CREATE OR REPLACE FUNCTION public.admin_adjust_credits(
  p_user_id UUID,
  p_credits_delta INTEGER,
  p_reason TEXT
)
RETURNS INTEGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_current_balance INTEGER;
  v_new_balance INTEGER;
BEGIN
  IF p_credits_delta = 0 THEN
    RAISE EXCEPTION 'INVALID_CREDITS_AMOUNT';
  END IF;

  SELECT credits_balance INTO v_current_balance
  FROM public.profiles
  WHERE id = p_user_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'PROFILE_NOT_FOUND';
  END IF;

  v_new_balance := GREATEST(0, v_current_balance + p_credits_delta);

  UPDATE public.profiles
  SET credits_balance = v_new_balance
  WHERE id = p_user_id;

  IF to_regclass('public.wallets') IS NOT NULL THEN
    UPDATE public.wallets
    SET available_credits = v_new_balance,
        updated_at = now()
    WHERE user_id = p_user_id;
  END IF;

  INSERT INTO public.transactions (
    user_id,
    type,
    credits_delta,
    api_cost_usd,
    revenue_usd,
    engine_slug,
    description_ar
  )
  VALUES (
    p_user_id,
    'admin_topup',
    p_credits_delta,
    0,
    0,
    NULL,
    COALESCE(NULLIF(TRIM(p_reason), ''), 'تعديل يدوي للرصيد من الإدارة')
  );

  RETURN v_new_balance;
END;
$$;

-- Restrict RPC execution strictly to service_role (server-side API routes only)
REVOKE ALL ON FUNCTION public.deduct_credits_for_generation(UUID, TEXT, INTEGER, NUMERIC, TEXT) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.refund_failed_generation(UUID, TEXT, INTEGER, TEXT) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.redeem_voucher_code(UUID, TEXT) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.admin_adjust_credits(UUID, INTEGER, TEXT) FROM PUBLIC, anon, authenticated;

GRANT EXECUTE ON FUNCTION public.deduct_credits_for_generation(UUID, TEXT, INTEGER, NUMERIC, TEXT) TO service_role;
GRANT EXECUTE ON FUNCTION public.refund_failed_generation(UUID, TEXT, INTEGER, TEXT) TO service_role;
GRANT EXECUTE ON FUNCTION public.redeem_voucher_code(UUID, TEXT) TO service_role;
GRANT EXECUTE ON FUNCTION public.admin_adjust_credits(UUID, INTEGER, TEXT) TO service_role;
