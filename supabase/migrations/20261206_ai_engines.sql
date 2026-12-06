-- ArchFlow Studio: Dynamic AI Engines (RunningHub OpenAPI v2) Table & Seed

CREATE TABLE IF NOT EXISTS public.ai_engines (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  description TEXT,
  category TEXT NOT NULL DEFAULT 'generate' CHECK (category IN ('generate', 'relight', 'upscale')),
  app_id TEXT NOT NULL,
  image_node_id TEXT,
  prompt_node_id TEXT,
  style_node_id TEXT,
  credit_cost INTEGER NOT NULL DEFAULT 7 CHECK (credit_cost > 0),
  is_active BOOLEAN NOT NULL DEFAULT true,
  is_pinned BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_ai_engines_active_pinned
  ON public.ai_engines (is_active, is_pinned DESC, created_at DESC);

ALTER TABLE public.ai_engines ENABLE ROW LEVEL SECURITY;

-- Authenticated users can read active engines only
DROP POLICY IF EXISTS "ai_engines_select_active" ON public.ai_engines;
CREATE POLICY "ai_engines_select_active"
  ON public.ai_engines FOR SELECT
  TO authenticated
  USING (is_active = true);

-- All INSERT / UPDATE / DELETE operations are restricted to service_role (admin API routes)

-- Seed initial Day-to-Night architectural relighting engine
INSERT INTO public.ai_engines (
  name,
  description,
  category,
  app_id,
  image_node_id,
  prompt_node_id,
  credit_cost,
  is_active,
  is_pinned
)
SELECT
  'إضاءة ليلية معمارية (Day to Night)',
  'تحويل المشاهد النهارية للعمارة واللاندسكيب إلى لقطة ليلية مع إبراز الإضاءة والحفاظ على الكتلة والتفاصيل',
  'relight',
  '1961082835123814402',
  '1',
  '5',
  7,
  true,
  true
WHERE NOT EXISTS (
  SELECT 1 FROM public.ai_engines WHERE app_id = '1961082835123814402'
);
