-- ============================================================================
-- ArchFlow Studio — Credit Economy, Membership & Admin Schema (MVP)
-- Target: Supabase PostgreSQL 15+
-- Safe to run cleanly in Supabase SQL Editor (idempotent DDL & seeds)
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- ----------------------------------------------------------------------------
-- 0. Shared Utility Trigger: updated_at
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $$
BEGIN
  NEW.updated_at := now();
  RETURN NEW;
END;
$$;

-- ----------------------------------------------------------------------------
-- 1. Tables, Constraints & Indexes
-- ----------------------------------------------------------------------------

-- 1.1 profiles (1:1 with auth.users)
CREATE TABLE IF NOT EXISTS public.profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email text NOT NULL,
  full_name text,
  role text NOT NULL DEFAULT 'student' CHECK (role IN ('student', 'admin')),
  credits_balance integer NOT NULL DEFAULT 0 CHECK (credits_balance >= 0),
  prompt_extractor_count integer NOT NULL DEFAULT 0 CHECK (prompt_extractor_count >= 0),
  prompt_extractor_reset_date date NOT NULL DEFAULT ((now() AT TIME ZONE 'Asia/Damascus')::date),
  is_suspended boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_profiles_email_lower
  ON public.profiles (lower(email));

CREATE INDEX IF NOT EXISTS idx_profiles_role
  ON public.profiles (role);

DROP TRIGGER IF EXISTS trg_profiles_updated_at ON public.profiles;
CREATE TRIGGER trg_profiles_updated_at
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

-- 1.2 claimed_email_trials (anti-abuse ledger surviving user deletion)
CREATE TABLE IF NOT EXISTS public.claimed_email_trials (
  email_normalized text PRIMARY KEY,
  first_user_id uuid NOT NULL,
  claimed_at timestamptz NOT NULL DEFAULT now()
);

-- 1.3 engines (config-driven pricing + exact RunningHub API cost tracking)
CREATE TABLE IF NOT EXISTS public.engines (
  id text PRIMARY KEY,
  display_name text NOT NULL,
  credit_cost integer NOT NULL CHECK (credit_cost > 0),
  api_cost_usd numeric(10,4) NOT NULL DEFAULT 0 CHECK (api_cost_usd >= 0),
  is_active boolean NOT NULL DEFAULT true,
  sort_order integer NOT NULL DEFAULT 0,
  updated_at timestamptz NOT NULL DEFAULT now()
);

DROP TRIGGER IF EXISTS trg_engines_updated_at ON public.engines;
CREATE TRIGGER trg_engines_updated_at
  BEFORE UPDATE ON public.engines
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

-- 1.4 resolution_multipliers (1K: 1.0, 2K: 1.5, 4K: 2.0)
CREATE TABLE IF NOT EXISTS public.resolution_multipliers (
  resolution text PRIMARY KEY CHECK (resolution IN ('1K', '2K', '4K')),
  multiplier numeric(4,2) NOT NULL CHECK (multiplier > 0),
  updated_at timestamptz NOT NULL DEFAULT now()
);

DROP TRIGGER IF EXISTS trg_resolution_multipliers_updated_at ON public.resolution_multipliers;
CREATE TRIGGER trg_resolution_multipliers_updated_at
  BEFORE UPDATE ON public.resolution_multipliers
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

-- 1.5 packages (USD permanent credit bundles)
CREATE TABLE IF NOT EXISTS public.packages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text NOT NULL UNIQUE,
  name_en text NOT NULL,
  name_ar text NOT NULL,
  subtitle_ar text NOT NULL DEFAULT '',
  base_credits integer NOT NULL CHECK (base_credits > 0),
  bonus_credits integer NOT NULL DEFAULT 0 CHECK (bonus_credits >= 0),
  price_usd numeric(10,2) NOT NULL CHECK (price_usd >= 0),
  currency text NOT NULL DEFAULT 'USD' CHECK (currency = 'USD'),
  features_ar jsonb NOT NULL DEFAULT '[]'::jsonb,
  is_popular boolean NOT NULL DEFAULT false,
  is_active boolean NOT NULL DEFAULT true,
  sort_order integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

DROP TRIGGER IF EXISTS trg_packages_updated_at ON public.packages;
CREATE TRIGGER trg_packages_updated_at
  BEFORE UPDATE ON public.packages
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

-- 1.6 vouchers (prepaid top-up codes with immutable price/credit snapshots)
CREATE TABLE IF NOT EXISTS public.vouchers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code text NOT NULL UNIQUE,
  package_id uuid REFERENCES public.packages(id) ON DELETE RESTRICT,
  credits_amount integer NOT NULL CHECK (credits_amount > 0),
  price_snapshot numeric(10,2) NOT NULL CHECK (price_snapshot >= 0),
  currency text NOT NULL DEFAULT 'USD' CHECK (currency = 'USD'),
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'redeemed', 'revoked', 'expired')),
  redeemed_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  redeemed_at timestamptz,
  expires_at timestamptz,
  created_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  batch_note text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_vouchers_status
  ON public.vouchers (status);

CREATE INDEX IF NOT EXISTS idx_vouchers_redeemed_by
  ON public.vouchers (redeemed_by);

-- 1.7 voucher_redemption_attempts (Postgres-only brute-force rate-limit log)
CREATE TABLE IF NOT EXISTS public.voucher_redemption_attempts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  attempted_code text NOT NULL,
  attempted_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_voucher_attempts_user_time
  ON public.voucher_redemption_attempts (user_id, attempted_at DESC);

-- 1.8 transactions (append-only immutable credit, revenue & API cost ledger)
CREATE TABLE IF NOT EXISTS public.transactions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  type text NOT NULL CHECK (
    type IN (
      'trial_grant',
      'voucher_redemption',
      'generation_deduction',
      'generation_refund',
      'admin_adjustment'
    )
  ),
  credits_delta integer NOT NULL CHECK (credits_delta <> 0),
  balance_after integer NOT NULL CHECK (balance_after >= 0),
  api_cost_usd numeric(10,4) NOT NULL DEFAULT 0,
  revenue_amount numeric(10,2) NOT NULL DEFAULT 0,
  currency text NOT NULL DEFAULT 'USD',
  engine_id text REFERENCES public.engines(id) ON DELETE SET NULL,
  voucher_id uuid REFERENCES public.vouchers(id) ON DELETE SET NULL,
  reference_id text,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_transactions_user_created
  ON public.transactions (user_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_transactions_type_created
  ON public.transactions (type, created_at DESC);

-- Database-level idempotency preventing double-deduction or double-refund
CREATE UNIQUE INDEX IF NOT EXISTS uq_transactions_type_ref
  ON public.transactions (type, reference_id)
  WHERE reference_id IS NOT NULL;

-- ----------------------------------------------------------------------------
-- 2. Seed Data (Engines, Resolution Multipliers, Packages)
-- ----------------------------------------------------------------------------
INSERT INTO public.engines (id, display_name, credit_cost, api_cost_usd, is_active, sort_order)
VALUES
  ('flux-3-klein', 'Flux 3 Klein', 1, 0.0070, true, 1),
  ('flux-3', 'Flux 3', 4, 0.0370, true, 2),
  ('nano-banana-pro', 'Nano Banana Pro', 12, 0.1200, true, 3)
ON CONFLICT (id) DO UPDATE SET
  display_name = EXCLUDED.display_name,
  credit_cost = EXCLUDED.credit_cost,
  api_cost_usd = EXCLUDED.api_cost_usd,
  sort_order = EXCLUDED.sort_order;

INSERT INTO public.resolution_multipliers (resolution, multiplier)
VALUES
  ('1K', 1.00),
  ('2K', 1.50),
  ('4K', 2.00)
ON CONFLICT (resolution) DO UPDATE SET
  multiplier = EXCLUDED.multiplier;

INSERT INTO public.packages (
  slug,
  name_en,
  name_ar,
  subtitle_ar,
  base_credits,
  bonus_credits,
  price_usd,
  currency,
  features_ar,
  is_popular,
  is_active,
  sort_order
)
VALUES
  (
    'starter',
    'Starter',
    'باقة البداية',
    'مثالية للمسودات اليومية والتمارين المعمارية',
    250,
    0,
    5.00,
    'USD',
    '["رصيد دائم لا تنتهي صلاحيته أبداً", "يكفي لـ 250 مسودة أو 62 رندر واقعي", "استرجاع تلقائي للكريديت عند أي فشل", "15 محاولة يومية مجانية لمستخرج البرومبت"]'::jsonb,
    false,
    true,
    1
  ),
  (
    'pro',
    'Pro',
    'باقة المشروع المتكامل',
    'الأنسب لمشاريع التصميم والتخرج والعروض',
    600,
    50,
    12.00,
    'USD',
    '["600 + 50 كريديت إضافي مجاناً (650 إجمالي)", "رصيد دائم بلا اشتراك شهري", "يكفي لـ 54 رندر نهائي Nano Banana Pro", "أولوية كاملة لجميع المحركات بدقة 4K"]'::jsonb,
    true,
    true,
    2
  ),
  (
    'studio',
    'Studio',
    'باقة الاستوديو',
    'للمكاتب المعمارية والمشاريع الكبيرة المكثفة',
    1500,
    300,
    29.00,
    'USD',
    '["1500 + 300 كريديت إضافي مجاناً (1800 إجمالي)", "أقل تكلفة للكريديت الواحد", "رصيد دائم لا تنتهي صلاحيته أبداً", "مثالية للتوليد الدفعي ومقارنة البدائل"]'::jsonb,
    false,
    true,
    3
  )
ON CONFLICT (slug) DO UPDATE SET
  name_en = EXCLUDED.name_en,
  name_ar = EXCLUDED.name_ar,
  subtitle_ar = EXCLUDED.subtitle_ar,
  base_credits = EXCLUDED.base_credits,
  bonus_credits = EXCLUDED.bonus_credits,
  price_usd = EXCLUDED.price_usd,
  features_ar = EXCLUDED.features_ar,
  is_popular = EXCLUDED.is_popular,
  sort_order = EXCLUDED.sort_order;

-- ----------------------------------------------------------------------------
-- 3. RLS Helper & Column Protection Guard
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.profiles
    WHERE id = auth.uid()
      AND role = 'admin'
  );
$$;

REVOKE ALL ON FUNCTION public.is_admin() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.is_admin() TO authenticated, service_role;

-- Prevent students from mutating sensitive columns via direct PostgREST UPDATE
CREATE OR REPLACE FUNCTION public.guard_profile_sensitive_columns()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $$
BEGIN
  -- Allow trusted SECURITY DEFINER functions / service_role / postgres owner
  IF current_user IN ('postgres', 'service_role', 'supabase_admin') THEN
    RETURN NEW;
  END IF;

  -- Allow admins to moderate profiles (except self-demotion guard if desired)
  IF public.is_admin() THEN
    RETURN NEW;
  END IF;

  IF NEW.role IS DISTINCT FROM OLD.role
     OR NEW.credits_balance IS DISTINCT FROM OLD.credits_balance
     OR NEW.prompt_extractor_count IS DISTINCT FROM OLD.prompt_extractor_count
     OR NEW.prompt_extractor_reset_date IS DISTINCT FROM OLD.prompt_extractor_reset_date
     OR NEW.is_suspended IS DISTINCT FROM OLD.is_suspended
     OR NEW.email IS DISTINCT FROM OLD.email THEN
    RAISE EXCEPTION 'Forbidden: sensitive profile columns can only be updated via server RPCs';
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_guard_profile_sensitive_columns ON public.profiles;
CREATE TRIGGER trg_guard_profile_sensitive_columns
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW
  EXECUTE FUNCTION public.guard_profile_sensitive_columns();

-- ----------------------------------------------------------------------------
-- 4. Row Level Security (RLS) Policies
-- ----------------------------------------------------------------------------
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.claimed_email_trials ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.engines ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.resolution_multipliers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.packages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.vouchers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.voucher_redemption_attempts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.transactions ENABLE ROW LEVEL SECURITY;

-- profiles
DROP POLICY IF EXISTS profiles_select_own_or_admin ON public.profiles;
CREATE POLICY profiles_select_own_or_admin
  ON public.profiles FOR SELECT
  TO authenticated
  USING (auth.uid() = id OR public.is_admin());

DROP POLICY IF EXISTS profiles_update_own_or_admin ON public.profiles;
CREATE POLICY profiles_update_own_or_admin
  ON public.profiles FOR UPDATE
  TO authenticated
  USING (auth.uid() = id OR public.is_admin())
  WITH CHECK (auth.uid() = id OR public.is_admin());

-- claimed_email_trials (admin read-only; written only by handle_new_user trigger)
DROP POLICY IF EXISTS claimed_trials_admin_select ON public.claimed_email_trials;
CREATE POLICY claimed_trials_admin_select
  ON public.claimed_email_trials FOR SELECT
  TO authenticated
  USING (public.is_admin());

-- engines (active readable by authenticated users; full CRUD for admin)
DROP POLICY IF EXISTS engines_select_active_or_admin ON public.engines;
CREATE POLICY engines_select_active_or_admin
  ON public.engines FOR SELECT
  TO authenticated
  USING (is_active = true OR public.is_admin());

DROP POLICY IF EXISTS engines_admin_all ON public.engines;
CREATE POLICY engines_admin_all
  ON public.engines FOR ALL
  TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

-- resolution_multipliers (readable by authenticated users; full CRUD for admin)
DROP POLICY IF EXISTS multipliers_select_authenticated ON public.resolution_multipliers;
CREATE POLICY multipliers_select_authenticated
  ON public.resolution_multipliers FOR SELECT
  TO authenticated
  USING (true);

DROP POLICY IF EXISTS multipliers_admin_all ON public.resolution_multipliers;
CREATE POLICY multipliers_admin_all
  ON public.resolution_multipliers FOR ALL
  TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

-- packages (active readable by authenticated users inside studio; full CRUD for admin)
DROP POLICY IF EXISTS packages_select_active_or_admin ON public.packages;
CREATE POLICY packages_select_active_or_admin
  ON public.packages FOR SELECT
  TO authenticated
  USING (is_active = true OR public.is_admin());

DROP POLICY IF EXISTS packages_admin_all ON public.packages;
CREATE POLICY packages_admin_all
  ON public.packages FOR ALL
  TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

-- vouchers (admin-only access; students redeem strictly via redeem_voucher_code RPC)
DROP POLICY IF EXISTS vouchers_admin_all ON public.vouchers;
CREATE POLICY vouchers_admin_all
  ON public.vouchers FOR ALL
  TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

-- voucher_redemption_attempts (no direct client access; managed exclusively by RPC)
DROP POLICY IF EXISTS voucher_attempts_admin_select ON public.voucher_redemption_attempts;
CREATE POLICY voucher_attempts_admin_select
  ON public.voucher_redemption_attempts FOR SELECT
  TO authenticated
  USING (public.is_admin());

-- transactions (immutable: students read own rows; admins read all; writes via RPCs only)
DROP POLICY IF EXISTS transactions_select_own_or_admin ON public.transactions;
CREATE POLICY transactions_select_own_or_admin
  ON public.transactions FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id OR public.is_admin());

-- ----------------------------------------------------------------------------
-- 5. All 6 Atomic SECURITY DEFINER Functions / Triggers
-- ----------------------------------------------------------------------------

-- 5.1 handle_new_user() — Grants 20 free trial credits once per unique normalized email
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_email_normalized text;
  v_claimed text;
  v_initial_credits integer := 0;
  v_full_name text;
BEGIN
  v_email_normalized := lower(trim(coalesce(NEW.email, '')));
  v_full_name := nullif(trim(coalesce(NEW.raw_user_meta_data ->> 'full_name', '')), '');

  IF v_email_normalized <> '' THEN
    INSERT INTO public.claimed_email_trials (email_normalized, first_user_id)
    VALUES (v_email_normalized, NEW.id)
    ON CONFLICT (email_normalized) DO NOTHING
    RETURNING email_normalized INTO v_claimed;

    IF v_claimed IS NOT NULL THEN
      v_initial_credits := 20;
    END IF;
  END IF;

  INSERT INTO public.profiles (
    id,
    email,
    full_name,
    role,
    credits_balance,
    prompt_extractor_count,
    prompt_extractor_reset_date
  )
  VALUES (
    NEW.id,
    v_email_normalized,
    v_full_name,
    'student',
    v_initial_credits,
    0,
    (now() AT TIME ZONE 'Asia/Damascus')::date
  )
  ON CONFLICT (id) DO NOTHING;

  IF v_initial_credits > 0 THEN
    INSERT INTO public.transactions (
      user_id,
      type,
      credits_delta,
      balance_after,
      api_cost_usd,
      revenue_amount,
      currency,
      reference_id,
      metadata
    )
    VALUES (
      NEW.id,
      'trial_grant',
      v_initial_credits,
      v_initial_credits,
      0,
      0,
      'USD',
      'trial:' || NEW.id::text,
      jsonb_build_object('note', 'Initial 20 free trial credits')
    )
    ON CONFLICT DO NOTHING;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_new_user();

-- 5.2 deduct_credits_for_generation() — FOR UPDATE lock + dynamic resolution/batch + idempotent
CREATE OR REPLACE FUNCTION public.deduct_credits_for_generation(
  p_engine_id text,
  p_reference_id text,
  p_batch_count integer DEFAULT 1,
  p_resolution text DEFAULT '1K'
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_user_id uuid := auth.uid();
  v_engine public.engines%ROWTYPE;
  v_multiplier numeric(4,2);
  v_profile public.profiles%ROWTYPE;
  v_existing public.transactions%ROWTYPE;
  v_total_cost integer;
  v_total_api_cost numeric(10,4);
  v_new_balance integer;
  v_tx_id uuid;
BEGIN
  IF v_user_id IS NULL THEN
    RETURN jsonb_build_object('ok', false, 'error_code', 'UNAUTHENTICATED');
  END IF;

  IF p_reference_id IS NULL OR trim(p_reference_id) = '' THEN
    RETURN jsonb_build_object('ok', false, 'error_code', 'INVALID_REFERENCE_ID');
  END IF;

  IF p_batch_count IS NULL OR p_batch_count < 1 OR p_batch_count > 10 THEN
    RETURN jsonb_build_object('ok', false, 'error_code', 'INVALID_BATCH_COUNT');
  END IF;

  -- Idempotency check: return existing deduction if already processed for this reference_id
  SELECT *
  INTO v_existing
  FROM public.transactions
  WHERE type = 'generation_deduction'
    AND reference_id = trim(p_reference_id)
    AND user_id = v_user_id
  LIMIT 1;

  IF FOUND THEN
    RETURN jsonb_build_object(
      'ok', true,
      'idempotent', true,
      'transaction_id', v_existing.id,
      'deducted', abs(v_existing.credits_delta),
      'api_cost_usd', v_existing.api_cost_usd,
      'balance_after', v_existing.balance_after
    );
  END IF;

  -- Fetch active engine
  SELECT *
  INTO v_engine
  FROM public.engines
  WHERE id = p_engine_id
    AND is_active = true;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('ok', false, 'error_code', 'ENGINE_UNAVAILABLE');
  END IF;

  -- Fetch resolution multiplier
  SELECT multiplier
  INTO v_multiplier
  FROM public.resolution_multipliers
  WHERE resolution = upper(trim(coalesce(p_resolution, '1K')));

  IF NOT FOUND THEN
    RETURN jsonb_build_object('ok', false, 'error_code', 'INVALID_RESOLUTION');
  END IF;

  v_total_cost := GREATEST(1, CEIL(v_engine.credit_cost * p_batch_count * v_multiplier)::integer);
  v_total_api_cost := ROUND((v_engine.api_cost_usd * p_batch_count)::numeric, 4);

  -- Acquire row-level lock on user profile to prevent double-spending
  SELECT *
  INTO v_profile
  FROM public.profiles
  WHERE id = v_user_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('ok', false, 'error_code', 'PROFILE_NOT_FOUND');
  END IF;

  IF v_profile.is_suspended THEN
    RETURN jsonb_build_object('ok', false, 'error_code', 'ACCOUNT_SUSPENDED');
  END IF;

  IF v_profile.credits_balance < v_total_cost THEN
    RETURN jsonb_build_object(
      'ok', false,
      'error_code', 'INSUFFICIENT_CREDITS',
      'required', v_total_cost,
      'balance', v_profile.credits_balance
    );
  END IF;

  v_new_balance := v_profile.credits_balance - v_total_cost;

  UPDATE public.profiles
  SET credits_balance = v_new_balance
  WHERE id = v_user_id;

  INSERT INTO public.transactions (
    user_id,
    type,
    credits_delta,
    balance_after,
    api_cost_usd,
    revenue_amount,
    currency,
    engine_id,
    reference_id,
    metadata
  )
  VALUES (
    v_user_id,
    'generation_deduction',
    -v_total_cost,
    v_new_balance,
    v_total_api_cost,
    0,
    'USD',
    v_engine.id,
    trim(p_reference_id),
    jsonb_build_object(
      'batch_count', p_batch_count,
      'resolution', upper(trim(coalesce(p_resolution, '1K'))),
      'multiplier', v_multiplier,
      'base_cost', v_engine.credit_cost
    )
  )
  RETURNING id INTO v_tx_id;

  RETURN jsonb_build_object(
    'ok', true,
    'idempotent', false,
    'transaction_id', v_tx_id,
    'deducted', v_total_cost,
    'api_cost_usd', v_total_api_cost,
    'balance_after', v_new_balance
  );
END;
$$;

REVOKE ALL ON FUNCTION public.deduct_credits_for_generation(text, text, integer, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.deduct_credits_for_generation(text, text, integer, text) TO authenticated, service_role;

-- 5.3 refund_failed_generation() — Server-only (service_role), idempotent on reference_id
CREATE OR REPLACE FUNCTION public.refund_failed_generation(
  p_user_id uuid,
  p_reference_id text,
  p_reason text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_orig public.transactions%ROWTYPE;
  v_existing_refund public.transactions%ROWTYPE;
  v_profile public.profiles%ROWTYPE;
  v_restore_credits integer;
  v_new_balance integer;
  v_refund_tx_id uuid;
BEGIN
  IF p_user_id IS NULL OR p_reference_id IS NULL OR trim(p_reference_id) = '' THEN
    RETURN jsonb_build_object('ok', false, 'error_code', 'INVALID_ARGUMENTS');
  END IF;

  -- Idempotency check: never double-refund the same reference_id
  SELECT *
  INTO v_existing_refund
  FROM public.transactions
  WHERE type = 'generation_refund'
    AND reference_id = trim(p_reference_id)
    AND user_id = p_user_id
  LIMIT 1;

  IF FOUND THEN
    RETURN jsonb_build_object(
      'ok', true,
      'already_refunded', true,
      'transaction_id', v_existing_refund.id,
      'credits_restored', v_existing_refund.credits_delta,
      'balance_after', v_existing_refund.balance_after
    );
  END IF;

  -- Locate original deduction
  SELECT *
  INTO v_orig
  FROM public.transactions
  WHERE type = 'generation_deduction'
    AND reference_id = trim(p_reference_id)
    AND user_id = p_user_id
  LIMIT 1;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('ok', false, 'error_code', 'DEDUCTION_NOT_FOUND');
  END IF;

  -- Lock profile row
  SELECT *
  INTO v_profile
  FROM public.profiles
  WHERE id = p_user_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('ok', false, 'error_code', 'PROFILE_NOT_FOUND');
  END IF;

  v_restore_credits := abs(v_orig.credits_delta);
  v_new_balance := v_profile.credits_balance + v_restore_credits;

  UPDATE public.profiles
  SET credits_balance = v_new_balance
  WHERE id = p_user_id;

  -- Negate api_cost_usd so SUM(api_cost_usd) across transactions equals net completed API cost
  INSERT INTO public.transactions (
    user_id,
    type,
    credits_delta,
    balance_after,
    api_cost_usd,
    revenue_amount,
    currency,
    engine_id,
    reference_id,
    metadata
  )
  VALUES (
    p_user_id,
    'generation_refund',
    v_restore_credits,
    v_new_balance,
    -coalesce(v_orig.api_cost_usd, 0),
    0,
    'USD',
    v_orig.engine_id,
    trim(p_reference_id),
    jsonb_build_object(
      'reason', coalesce(nullif(trim(p_reason), ''), 'RunningHub generation failed'),
      'original_tx_id', v_orig.id
    )
  )
  RETURNING id INTO v_refund_tx_id;

  RETURN jsonb_build_object(
    'ok', true,
    'already_refunded', false,
    'transaction_id', v_refund_tx_id,
    'credits_restored', v_restore_credits,
    'balance_after', v_new_balance
  );
END;
$$;

REVOKE ALL ON FUNCTION public.refund_failed_generation(uuid, text, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.refund_failed_generation(uuid, text, text) TO service_role;

-- 5.4 redeem_voucher_code() — Atomic redemption + Postgres-only rate limit (5 fails / 15 min)
CREATE OR REPLACE FUNCTION public.redeem_voucher_code(p_code text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_user_id uuid := auth.uid();
  v_code text := upper(trim(coalesce(p_code, '')));
  v_recent_fails integer;
  v_voucher public.vouchers%ROWTYPE;
  v_profile public.profiles%ROWTYPE;
  v_new_balance integer;
  v_tx_id uuid;
BEGIN
  IF v_user_id IS NULL THEN
    RETURN jsonb_build_object('ok', false, 'error_code', 'UNAUTHENTICATED');
  END IF;

  -- Postgres-only rate limit: max 5 failed attempts per 15 minutes per user
  SELECT count(*)
  INTO v_recent_fails
  FROM public.voucher_redemption_attempts
  WHERE user_id = v_user_id
    AND attempted_at > now() - INTERVAL '15 minutes';

  IF v_recent_fails >= 5 THEN
    RETURN jsonb_build_object('ok', false, 'error_code', 'RATE_LIMITED');
  END IF;

  IF v_code = '' THEN
    INSERT INTO public.voucher_redemption_attempts (user_id, attempted_code)
    VALUES (v_user_id, v_code);
    RETURN jsonb_build_object('ok', false, 'error_code', 'VOUCHER_NOT_FOUND');
  END IF;

  -- Lock voucher row first (consistent lock ordering: vouchers -> profiles)
  SELECT *
  INTO v_voucher
  FROM public.vouchers
  WHERE code = v_code
  FOR UPDATE;

  IF NOT FOUND THEN
    INSERT INTO public.voucher_redemption_attempts (user_id, attempted_code)
    VALUES (v_user_id, v_code);
    RETURN jsonb_build_object('ok', false, 'error_code', 'VOUCHER_NOT_FOUND');
  END IF;

  IF v_voucher.status = 'redeemed' THEN
    INSERT INTO public.voucher_redemption_attempts (user_id, attempted_code)
    VALUES (v_user_id, v_code);
    RETURN jsonb_build_object('ok', false, 'error_code', 'VOUCHER_ALREADY_USED');
  END IF;

  IF v_voucher.status = 'revoked' THEN
    INSERT INTO public.voucher_redemption_attempts (user_id, attempted_code)
    VALUES (v_user_id, v_code);
    RETURN jsonb_build_object('ok', false, 'error_code', 'VOUCHER_REVOKED');
  END IF;

  IF v_voucher.status = 'expired'
     OR (v_voucher.expires_at IS NOT NULL AND v_voucher.expires_at <= now()) THEN
    UPDATE public.vouchers
    SET status = 'expired'
    WHERE id = v_voucher.id AND status = 'active';

    INSERT INTO public.voucher_redemption_attempts (user_id, attempted_code)
    VALUES (v_user_id, v_code);
    RETURN jsonb_build_object('ok', false, 'error_code', 'VOUCHER_EXPIRED');
  END IF;

  -- Lock profile row
  SELECT *
  INTO v_profile
  FROM public.profiles
  WHERE id = v_user_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('ok', false, 'error_code', 'PROFILE_NOT_FOUND');
  END IF;

  IF v_profile.is_suspended THEN
    RETURN jsonb_build_object('ok', false, 'error_code', 'ACCOUNT_SUSPENDED');
  END IF;

  -- Mark voucher redeemed and top up student balance atomically
  UPDATE public.vouchers
  SET status = 'redeemed',
      redeemed_by = v_user_id,
      redeemed_at = now()
  WHERE id = v_voucher.id;

  v_new_balance := v_profile.credits_balance + v_voucher.credits_amount;

  UPDATE public.profiles
  SET credits_balance = v_new_balance
  WHERE id = v_user_id;

  -- Clear prior failed attempts for this user on successful redemption
  DELETE FROM public.voucher_redemption_attempts
  WHERE user_id = v_user_id;

  INSERT INTO public.transactions (
    user_id,
    type,
    credits_delta,
    balance_after,
    api_cost_usd,
    revenue_amount,
    currency,
    voucher_id,
    reference_id,
    metadata
  )
  VALUES (
    v_user_id,
    'voucher_redemption',
    v_voucher.credits_amount,
    v_new_balance,
    0,
    v_voucher.price_snapshot,
    v_voucher.currency,
    v_voucher.id,
    'voucher:' || v_voucher.id::text,
    jsonb_build_object(
      'code', v_voucher.code,
      'package_id', v_voucher.package_id
    )
  )
  RETURNING id INTO v_tx_id;

  RETURN jsonb_build_object(
    'ok', true,
    'transaction_id', v_tx_id,
    'credits_added', v_voucher.credits_amount,
    'balance_after', v_new_balance,
    'package_id', v_voucher.package_id
  );
END;
$$;

REVOKE ALL ON FUNCTION public.redeem_voucher_code(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.redeem_voucher_code(text) TO authenticated;

-- 5.5 check_and_increment_prompt_extractor() — 15 free daily uses (midnight Asia/Damascus)
CREATE OR REPLACE FUNCTION public.check_and_increment_prompt_extractor()
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_user_id uuid := auth.uid();
  v_profile public.profiles%ROWTYPE;
  v_today date := (now() AT TIME ZONE 'Asia/Damascus')::date;
  v_daily_limit constant integer := 15;
  v_current_count integer;
  v_new_count integer;
BEGIN
  IF v_user_id IS NULL THEN
    RETURN jsonb_build_object('allowed', false, 'error_code', 'UNAUTHENTICATED');
  END IF;

  SELECT *
  INTO v_profile
  FROM public.profiles
  WHERE id = v_user_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('allowed', false, 'error_code', 'PROFILE_NOT_FOUND');
  END IF;

  IF v_profile.is_suspended THEN
    RETURN jsonb_build_object('allowed', false, 'error_code', 'ACCOUNT_SUSPENDED');
  END IF;

  IF v_profile.prompt_extractor_reset_date < v_today THEN
    v_current_count := 0;
  ELSE
    v_current_count := v_profile.prompt_extractor_count;
  END IF;

  IF v_current_count >= v_daily_limit THEN
    UPDATE public.profiles
    SET prompt_extractor_count = v_daily_limit,
        prompt_extractor_reset_date = v_today
    WHERE id = v_user_id;

    RETURN jsonb_build_object(
      'allowed', false,
      'error_code', 'DAILY_LIMIT_REACHED',
      'used', v_daily_limit,
      'limit', v_daily_limit,
      'remaining', 0,
      'timezone', 'Asia/Damascus'
    );
  END IF;

  v_new_count := v_current_count + 1;

  UPDATE public.profiles
  SET prompt_extractor_count = v_new_count,
      prompt_extractor_reset_date = v_today
  WHERE id = v_user_id;

  RETURN jsonb_build_object(
    'allowed', true,
    'used', v_new_count,
    'limit', v_daily_limit,
    'remaining', v_daily_limit - v_new_count,
    'timezone', 'Asia/Damascus'
  );
END;
$$;

REVOKE ALL ON FUNCTION public.check_and_increment_prompt_extractor() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.check_and_increment_prompt_extractor() TO authenticated;

-- 5.6 admin_adjust_credits() — Admin-only manual credit adjustment with mandatory audit note
CREATE OR REPLACE FUNCTION public.admin_adjust_credits(
  p_user_id uuid,
  p_delta integer,
  p_reason text
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_admin_id uuid := auth.uid();
  v_profile public.profiles%ROWTYPE;
  v_clean_reason text := trim(coalesce(p_reason, ''));
  v_new_balance integer;
  v_applied_delta integer;
  v_tx_id uuid;
BEGIN
  IF NOT public.is_admin() THEN
    RETURN jsonb_build_object('ok', false, 'error_code', 'FORBIDDEN');
  END IF;

  IF p_user_id IS NULL OR p_delta IS NULL OR p_delta = 0 THEN
    RETURN jsonb_build_object('ok', false, 'error_code', 'INVALID_DELTA');
  END IF;

  IF length(v_clean_reason) < 3 THEN
    RETURN jsonb_build_object('ok', false, 'error_code', 'REASON_REQUIRED');
  END IF;

  SELECT *
  INTO v_profile
  FROM public.profiles
  WHERE id = p_user_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('ok', false, 'error_code', 'PROFILE_NOT_FOUND');
  END IF;

  v_new_balance := GREATEST(0, v_profile.credits_balance + p_delta);
  v_applied_delta := v_new_balance - v_profile.credits_balance;

  IF v_applied_delta = 0 THEN
    RETURN jsonb_build_object(
      'ok', false,
      'error_code', 'NO_BALANCE_CHANGE',
      'balance_after', v_profile.credits_balance
    );
  END IF;

  UPDATE public.profiles
  SET credits_balance = v_new_balance
  WHERE id = p_user_id;

  INSERT INTO public.transactions (
    user_id,
    type,
    credits_delta,
    balance_after,
    api_cost_usd,
    revenue_amount,
    currency,
    metadata
  )
  VALUES (
    p_user_id,
    'admin_adjustment',
    v_applied_delta,
    v_new_balance,
    0,
    0,
    'USD',
    jsonb_build_object(
      'reason', v_clean_reason,
      'admin_id', v_admin_id
    )
  )
  RETURNING id INTO v_tx_id;

  RETURN jsonb_build_object(
    'ok', true,
    'transaction_id', v_tx_id,
    'applied_delta', v_applied_delta,
    'balance_after', v_new_balance
  );
END;
$$;

REVOKE ALL ON FUNCTION public.admin_adjust_credits(uuid, integer, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_adjust_credits(uuid, integer, text) TO authenticated, service_role;
