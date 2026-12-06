export type HomeSectionKey =
  | 'quick_prompt'
  | 'recent_projects'
  | 'starter_templates'
  | 'instructor_engines'
  | 'shared_prompts';

export interface HomeSectionConfig {
  section_key: HomeSectionKey;
  label_ar: string;
  sort_order: number;
  is_visible: boolean;
}

export const DEFAULT_HOME_SECTIONS: HomeSectionConfig[] = [
  {
    section_key: 'quick_prompt',
    label_ar: 'مربع الإنشاء السريع (مسار ذكي)',
    sort_order: 1,
    is_visible: true,
  },
  {
    section_key: 'recent_projects',
    label_ar: 'مشاريعك الأخيرة',
    sort_order: 2,
    is_visible: true,
  },
  {
    section_key: 'starter_templates',
    label_ar: 'ابدأ بقالب معماري',
    sort_order: 3,
    is_visible: true,
  },
  {
    section_key: 'instructor_engines',
    label_ar: 'مسارات المدرب الذكية',
    sort_order: 4,
    is_visible: true,
  },
  {
    section_key: 'shared_prompts',
    label_ar: 'البرومبتات والمشاركات المعمارية',
    sort_order: 5,
    is_visible: true,
  },
];
