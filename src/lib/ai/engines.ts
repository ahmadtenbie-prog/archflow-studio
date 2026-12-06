export type AiEngineCategory = 'generate' | 'relight' | 'upscale';

export interface PublicAiEngine {
  id: string;
  name: string;
  description: string;
  category: AiEngineCategory;
  credit_cost: number;
  preview_image_url: string | null;
  default_prompt: string | null;
  sort_order: number;
  show_on_home: boolean;
  is_active: boolean;
  is_pinned: boolean;
}

export interface ServerAiEngine extends PublicAiEngine {
  app_id: string;
  image_node_id: string | null;
  prompt_node_id: string | null;
  style_node_id: string | null;
  source_url?: string | null;
  cost_usd?: number;
  created_at?: string;
}

export const FALLBACK_DAY_TO_NIGHT_ID = 'seed-day-to-night-1961082835123814402';

export const FALLBACK_SERVER_ENGINES: ServerAiEngine[] = [
  {
    id: FALLBACK_DAY_TO_NIGHT_ID,
    name: 'إضاءة ليلية معمارية (Day to Night)',
    description:
      'تحويل المشاهد النهارية للعمارة واللاندسكيب إلى لقطة ليلية مع إبراز الإضاءة والحفاظ على الكتلة والتفاصيل',
    category: 'relight',
    app_id: '1961082835123814402',
    image_node_id: '1',
    prompt_node_id: '5',
    style_node_id: null,
    credit_cost: 7,
    preview_image_url: '/renders/materials-facade.jpg',
    default_prompt:
      'Architectural night lighting transformation, warm interior glow, subtle landscape uplighting, preserve building massing and facade geometry, photorealistic dusk sky',
    source_url: 'https://www.runninghub.ai/ai-detail/1961082835123814402',
    cost_usd: 0.07,
    sort_order: 100,
    show_on_home: true,
    is_active: true,
    is_pinned: true,
  },
];

export function toPublicEngine(engine: ServerAiEngine): PublicAiEngine {
  return {
    id: engine.id,
    name: engine.name,
    description: engine.description ?? '',
    category: engine.category,
    credit_cost: engine.credit_cost,
    preview_image_url: engine.preview_image_url ?? null,
    default_prompt: engine.default_prompt ?? null,
    sort_order: engine.sort_order ?? 100,
    show_on_home: engine.show_on_home ?? true,
    is_active: engine.is_active ?? true,
    is_pinned: engine.is_pinned,
  };
}
