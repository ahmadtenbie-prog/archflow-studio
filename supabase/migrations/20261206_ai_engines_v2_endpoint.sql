-- ArchFlow Studio: Dynamic RunningHub v2 Standard Endpoint URL & Mode

ALTER TABLE public.ai_engines
  ADD COLUMN IF NOT EXISTS endpoint_url TEXT,
  ADD COLUMN IF NOT EXISTS mode TEXT NOT NULL DEFAULT 'image-to-image'
    CHECK (mode IN ('image-to-image', 'text-to-image'));

ALTER TABLE public.ai_engines
  ALTER COLUMN app_id DROP NOT NULL;

-- Grant safe SELECT on mode (keep endpoint_url, app_id, source_url, cost_usd admin-only)
GRANT SELECT (
  id,
  name,
  description,
  category,
  mode,
  credit_cost,
  preview_image_url,
  default_prompt,
  sort_order,
  show_on_home,
  is_active,
  is_pinned,
  created_at
) ON public.ai_engines TO authenticated;
