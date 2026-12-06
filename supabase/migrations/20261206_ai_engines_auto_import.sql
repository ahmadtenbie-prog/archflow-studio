-- ArchFlow Studio: Auto-Import & Cost Tracking Columns for ai_engines

ALTER TABLE public.ai_engines
  ADD COLUMN IF NOT EXISTS preview_image_url TEXT,
  ADD COLUMN IF NOT EXISTS default_prompt TEXT,
  ADD COLUMN IF NOT EXISTS source_url TEXT,
  ADD COLUMN IF NOT EXISTS cost_usd NUMERIC(10, 4) NOT NULL DEFAULT 0.0700;

-- Ensure RLS is enabled and students can only read active rows
ALTER TABLE public.ai_engines ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "ai_engines_select_active" ON public.ai_engines;
CREATE POLICY "ai_engines_select_active"
  ON public.ai_engines FOR SELECT
  TO authenticated
  USING (is_active = true);

-- Prevent regular authenticated/anon users from reading sensitive admin-only columns
-- (cost_usd, app_id, source_url, node IDs) directly via PostgREST
REVOKE SELECT ON public.ai_engines FROM anon, authenticated;
GRANT SELECT (
  id,
  name,
  description,
  category,
  credit_cost,
  preview_image_url,
  default_prompt,
  is_active,
  is_pinned,
  created_at
) ON public.ai_engines TO authenticated;
