-- ArchFlow Studio: Vision-to-Prompt Settings & Daily Usage Tracking

CREATE TABLE IF NOT EXISTS public.vision_prompt_settings (
  id INTEGER PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  daily_free_limit INTEGER NOT NULL DEFAULT 15 CHECK (daily_free_limit >= 0),
  credit_cost INTEGER NOT NULL DEFAULT 0 CHECK (credit_cost >= 0),
  model TEXT NOT NULL DEFAULT 'openai/gpt-6-luna-saver',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.vision_prompt_settings
  ADD COLUMN IF NOT EXISTS model TEXT NOT NULL DEFAULT 'openai/gpt-6-luna-saver';

INSERT INTO public.vision_prompt_settings (id, daily_free_limit, credit_cost, model)
VALUES (1, 15, 0, 'openai/gpt-6-luna-saver')
ON CONFLICT (id) DO NOTHING;

CREATE TABLE IF NOT EXISTS public.vision_prompt_usage (
  user_id UUID NOT NULL,
  usage_date DATE NOT NULL DEFAULT CURRENT_DATE,
  request_count INTEGER NOT NULL DEFAULT 0,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, usage_date)
);

ALTER TABLE public.vision_prompt_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.vision_prompt_usage ENABLE ROW LEVEL SECURITY;
