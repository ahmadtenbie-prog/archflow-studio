-- ArchFlow Studio: Home Layout Ordering & Visibility Controls

ALTER TABLE public.ai_engines
  ADD COLUMN IF NOT EXISTS sort_order INTEGER NOT NULL DEFAULT 100,
  ADD COLUMN IF NOT EXISTS show_on_home BOOLEAN NOT NULL DEFAULT true;

CREATE INDEX IF NOT EXISTS idx_ai_engines_sort_order
  ON public.ai_engines (is_active, sort_order ASC, created_at DESC);

-- Re-grant safe SELECT columns including sort_order and show_on_home
GRANT SELECT (
  id,
  name,
  description,
  category,
  credit_cost,
  preview_image_url,
  default_prompt,
  sort_order,
  show_on_home,
  is_active,
  is_pinned,
  created_at
) ON public.ai_engines TO authenticated;

CREATE TABLE IF NOT EXISTS public.home_sections_config (
  section_key TEXT PRIMARY KEY,
  label_ar TEXT NOT NULL,
  sort_order INTEGER NOT NULL DEFAULT 100,
  is_visible BOOLEAN NOT NULL DEFAULT true,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.home_sections_config ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "home_sections_select_all" ON public.home_sections_config;
CREATE POLICY "home_sections_select_all"
  ON public.home_sections_config FOR SELECT
  TO authenticated, anon
  USING (true);

INSERT INTO public.home_sections_config (section_key, label_ar, sort_order, is_visible)
VALUES
  ('quick_prompt', 'مربع الإنشاء السريع (مسار ذكي)', 1, true),
  ('recent_projects', 'مشاريعك الأخيرة', 2, true),
  ('starter_templates', 'ابدأ بقالب معماري', 3, true),
  ('instructor_engines', 'مسارات المدرب الذكية', 4, true),
  ('shared_prompts', 'البرومبتات والمشاركات المعمارية', 5, true)
ON CONFLICT (section_key) DO NOTHING;
