export type AiEngineCategory = 'generate' | 'relight' | 'upscale';
export type AiEngineMode = 'image-to-image' | 'text-to-image';

export interface PublicAiEngine {
  id: string;
  name: string;
  description: string;
  category: AiEngineCategory;
  mode: AiEngineMode;
  credit_cost: number;
  preview_image_url: string | null;
  default_prompt: string | null;
  sort_order: number;
  show_on_home: boolean;
  is_active: boolean;
  is_pinned: boolean;
}

export interface ServerAiEngine extends PublicAiEngine {
  app_id: string | null;
  endpoint_url?: string | null;
  image_node_id: string | null;
  prompt_node_id: string | null;
  style_node_id: string | null;
  source_url?: string | null;
  cost_usd?: number;
  created_at?: string;
}

export const FALLBACK_SERVER_ENGINES: ServerAiEngine[] = [];

export function toPublicEngine(engine: ServerAiEngine): PublicAiEngine {
  return {
    id: engine.id,
    name: engine.name,
    description: engine.description ?? '',
    category: engine.category,
    mode: engine.mode === 'text-to-image' ? 'text-to-image' : 'image-to-image',
    credit_cost: engine.credit_cost,
    preview_image_url: engine.preview_image_url ?? null,
    default_prompt: engine.default_prompt ?? null,
    sort_order: engine.sort_order ?? 100,
    show_on_home: engine.show_on_home ?? true,
    is_active: engine.is_active ?? true,
    is_pinned: engine.is_pinned,
  };
}
