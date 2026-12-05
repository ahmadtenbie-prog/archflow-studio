-- ArchFlow Studio: Multi-user Credits, Redeem Codes, Jobs & Workspaces Migration
-- Run this in Supabase SQL Editor or via Supabase CLI

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- 1. Profiles (linked to auth.users)
CREATE TABLE IF NOT EXISTS public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email TEXT NOT NULL,
  full_name TEXT,
  role TEXT NOT NULL DEFAULT 'student' CHECK (role IN ('student', 'admin')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 2. Wallets
CREATE TABLE IF NOT EXISTS public.wallets (
  user_id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  available_credits INT NOT NULL DEFAULT 0 CHECK (available_credits >= 0),
  reserved_credits INT NOT NULL DEFAULT 0 CHECK (reserved_credits >= 0),
  expires_at TIMESTAMPTZ,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 3. Redeem Codes
CREATE TABLE IF NOT EXISTS public.redeem_codes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code_hash TEXT UNIQUE NOT NULL,
  code_prefix TEXT NOT NULL,
  credits INT NOT NULL CHECK (credits > 0),
  plan_days INT NOT NULL DEFAULT 30 CHECK (plan_days > 0),
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'redeemed', 'revoked')),
  transfer_ref TEXT UNIQUE,
  redeemed_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  redeemed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 4. Generation Jobs
CREATE TABLE IF NOT EXISTS public.generation_jobs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  provider TEXT NOT NULL,
  model TEXT NOT NULL,
  estimated_credits INT NOT NULL CHECK (estimated_credits >= 0),
  status TEXT NOT NULL CHECK (status IN ('queued', 'running', 'succeeded', 'failed', 'refunded')),
  idempotency_key TEXT UNIQUE NOT NULL,
  output_url TEXT,
  error_message TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  completed_at TIMESTAMPTZ
);

-- 5. Credit Ledger
CREATE TABLE IF NOT EXISTS public.credit_ledger (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  job_id UUID REFERENCES public.generation_jobs(id) ON DELETE SET NULL,
  code_id UUID REFERENCES public.redeem_codes(id) ON DELETE SET NULL,
  type TEXT NOT NULL,
  amount INT NOT NULL,
  balance_after INT NOT NULL,
  idempotency_key TEXT UNIQUE NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 6. Workspaces
CREATE TABLE IF NOT EXISTS public.workspaces (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  canvas_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Indexes
CREATE INDEX IF NOT EXISTS idx_credit_ledger_user_created
  ON public.credit_ledger (user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_generation_jobs_user_created
  ON public.generation_jobs (user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_workspaces_user_updated
  ON public.workspaces (user_id, updated_at DESC);

-- Auto-create profile and wallet on new auth.users signup
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.profiles (id, email, full_name, role)
  VALUES (
    NEW.id,
    COALESCE(NEW.email, ''),
    COALESCE(NEW.raw_user_meta_data ->> 'full_name', ''),
    'student'
  )
  ON CONFLICT (id) DO NOTHING;

  INSERT INTO public.wallets (user_id, available_credits, reserved_credits)
  VALUES (NEW.id, 0, 0)
  ON CONFLICT (user_id) DO NOTHING;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_new_user();

-- Enable Row Level Security (RLS) on all tables
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.wallets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.redeem_codes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.generation_jobs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.credit_ledger ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.workspaces ENABLE ROW LEVEL SECURITY;

-- Profiles RLS: user reads/updates own profile
DROP POLICY IF EXISTS "profiles_select_own" ON public.profiles;
CREATE POLICY "profiles_select_own"
  ON public.profiles FOR SELECT
  TO authenticated
  USING (auth.uid() = id);

DROP POLICY IF EXISTS "profiles_update_own" ON public.profiles;
CREATE POLICY "profiles_update_own"
  ON public.profiles FOR UPDATE
  TO authenticated
  USING (auth.uid() = id)
  WITH CHECK (auth.uid() = id);

-- Wallets RLS: read-only for own user; all writes blocked from browser (service_role only)
DROP POLICY IF EXISTS "wallets_select_own" ON public.wallets;
CREATE POLICY "wallets_select_own"
  ON public.wallets FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

-- Credit Ledger RLS: read-only for own user; all writes blocked from browser
DROP POLICY IF EXISTS "credit_ledger_select_own" ON public.credit_ledger;
CREATE POLICY "credit_ledger_select_own"
  ON public.credit_ledger FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

-- Generation Jobs RLS: read-only for own user; all writes blocked from browser
DROP POLICY IF EXISTS "generation_jobs_select_own" ON public.generation_jobs;
CREATE POLICY "generation_jobs_select_own"
  ON public.generation_jobs FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

-- Redeem Codes RLS: completely blocked from browser (no policies for anon/authenticated)

-- Workspaces RLS: full CRUD only on own workspaces
DROP POLICY IF EXISTS "workspaces_select_own" ON public.workspaces;
CREATE POLICY "workspaces_select_own"
  ON public.workspaces FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "workspaces_insert_own" ON public.workspaces;
CREATE POLICY "workspaces_insert_own"
  ON public.workspaces FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "workspaces_update_own" ON public.workspaces;
CREATE POLICY "workspaces_update_own"
  ON public.workspaces FOR UPDATE
  TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "workspaces_delete_own" ON public.workspaces;
CREATE POLICY "workspaces_delete_own"
  ON public.workspaces FOR DELETE
  TO authenticated
  USING (auth.uid() = user_id);

-- ============================================================================
-- Atomic PostgreSQL RPC Functions (SECURITY DEFINER, service_role only)
-- ============================================================================

-- 1) redeem_code_atomic
CREATE OR REPLACE FUNCTION public.redeem_code_atomic(
  p_user_id UUID,
  p_code_hash TEXT
)
RETURNS TABLE (
  code_id UUID,
  credits_added INT,
  available_credits INT,
  expires_at TIMESTAMPTZ
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_code public.redeem_codes%ROWTYPE;
  v_new_balance INT;
  v_new_expires TIMESTAMPTZ;
BEGIN
  UPDATE public.redeem_codes
  SET status = 'redeemed',
      redeemed_by = p_user_id,
      redeemed_at = now()
  WHERE code_hash = p_code_hash
    AND status = 'active'
  RETURNING * INTO v_code;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'INVALID_OR_REDEEMED_CODE';
  END IF;

  INSERT INTO public.wallets (user_id, available_credits, reserved_credits, expires_at, updated_at)
  VALUES (
    p_user_id,
    v_code.credits,
    0,
    now() + make_interval(days => v_code.plan_days),
    now()
  )
  ON CONFLICT (user_id) DO UPDATE
  SET available_credits = public.wallets.available_credits + v_code.credits,
      expires_at = GREATEST(COALESCE(public.wallets.expires_at, now()), now()) + make_interval(days => v_code.plan_days),
      updated_at = now()
  RETURNING public.wallets.available_credits, public.wallets.expires_at
  INTO v_new_balance, v_new_expires;

  INSERT INTO public.credit_ledger (
    user_id,
    code_id,
    type,
    amount,
    balance_after,
    idempotency_key
  )
  VALUES (
    p_user_id,
    v_code.id,
    'redeem',
    v_code.credits,
    v_new_balance,
    'redeem:' || v_code.id::text
  );

  RETURN QUERY SELECT v_code.id, v_code.credits, v_new_balance, v_new_expires;
END;
$$;

-- 2) reserve_credits_atomic
CREATE OR REPLACE FUNCTION public.reserve_credits_atomic(
  p_user_id UUID,
  p_credits INT,
  p_provider TEXT,
  p_model TEXT,
  p_idempotency_key TEXT
)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_existing_job_id UUID;
  v_available INT;
  v_job_id UUID;
BEGIN
  IF p_credits < 0 THEN
    RAISE EXCEPTION 'INVALID_CREDITS_AMOUNT';
  END IF;

  SELECT id INTO v_existing_job_id
  FROM public.generation_jobs
  WHERE idempotency_key = p_idempotency_key;

  IF FOUND THEN
    RETURN v_existing_job_id;
  END IF;

  SELECT available_credits INTO v_available
  FROM public.wallets
  WHERE user_id = p_user_id
  FOR UPDATE;

  IF NOT FOUND OR v_available < p_credits THEN
    RAISE EXCEPTION 'INSUFFICIENT_CREDITS';
  END IF;

  UPDATE public.wallets
  SET available_credits = available_credits - p_credits,
      reserved_credits = reserved_credits + p_credits,
      updated_at = now()
  WHERE user_id = p_user_id;

  INSERT INTO public.generation_jobs (
    user_id,
    provider,
    model,
    estimated_credits,
    status,
    idempotency_key
  )
  VALUES (
    p_user_id,
    p_provider,
    p_model,
    p_credits,
    'running',
    p_idempotency_key
  )
  RETURNING id INTO v_job_id;

  RETURN v_job_id;
END;
$$;

-- 3) finalize_job_credits
CREATE OR REPLACE FUNCTION public.finalize_job_credits(
  p_job_id UUID,
  p_output_url TEXT
)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_job public.generation_jobs%ROWTYPE;
  v_avail INT;
BEGIN
  UPDATE public.generation_jobs
  SET status = 'succeeded',
      output_url = p_output_url,
      completed_at = now()
  WHERE id = p_job_id
    AND status = 'running'
  RETURNING * INTO v_job;

  IF NOT FOUND THEN
    RETURN FALSE;
  END IF;

  UPDATE public.wallets
  SET reserved_credits = GREATEST(0, reserved_credits - v_job.estimated_credits),
      updated_at = now()
  WHERE user_id = v_job.user_id
  RETURNING available_credits INTO v_avail;

  INSERT INTO public.credit_ledger (
    user_id,
    job_id,
    type,
    amount,
    balance_after,
    idempotency_key
  )
  VALUES (
    v_job.user_id,
    v_job.id,
    'generation_debit',
    -v_job.estimated_credits,
    COALESCE(v_avail, 0),
    'finalize:' || v_job.id::text
  )
  ON CONFLICT (idempotency_key) DO NOTHING;

  RETURN TRUE;
END;
$$;

-- 4) refund_job_credits
CREATE OR REPLACE FUNCTION public.refund_job_credits(
  p_job_id UUID,
  p_error TEXT
)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_job public.generation_jobs%ROWTYPE;
  v_avail INT;
BEGIN
  UPDATE public.generation_jobs
  SET status = 'refunded',
      error_message = p_error,
      completed_at = now()
  WHERE id = p_job_id
    AND status = 'running'
  RETURNING * INTO v_job;

  IF NOT FOUND THEN
    RETURN FALSE;
  END IF;

  UPDATE public.wallets
  SET reserved_credits = GREATEST(0, reserved_credits - v_job.estimated_credits),
      available_credits = available_credits + v_job.estimated_credits,
      updated_at = now()
  WHERE user_id = v_job.user_id
  RETURNING available_credits INTO v_avail;

  INSERT INTO public.credit_ledger (
    user_id,
    job_id,
    type,
    amount,
    balance_after,
    idempotency_key
  )
  VALUES (
    v_job.user_id,
    v_job.id,
    'generation_refund',
    v_job.estimated_credits,
    COALESCE(v_avail, 0),
    'refund:' || v_job.id::text
  )
  ON CONFLICT (idempotency_key) DO NOTHING;

  RETURN TRUE;
END;
$$;

-- Restrict RPC execution strictly to service_role (server-side only)
REVOKE ALL ON FUNCTION public.redeem_code_atomic(UUID, TEXT) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.reserve_credits_atomic(UUID, INT, TEXT, TEXT, TEXT) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.finalize_job_credits(UUID, TEXT) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.refund_job_credits(UUID, TEXT) FROM PUBLIC, anon, authenticated;

GRANT EXECUTE ON FUNCTION public.redeem_code_atomic(UUID, TEXT) TO service_role;
GRANT EXECUTE ON FUNCTION public.reserve_credits_atomic(UUID, INT, TEXT, TEXT, TEXT) TO service_role;
GRANT EXECUTE ON FUNCTION public.finalize_job_credits(UUID, TEXT) TO service_role;
GRANT EXECUTE ON FUNCTION public.refund_job_credits(UUID, TEXT) TO service_role;
