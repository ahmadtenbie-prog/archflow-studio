import type { Edge } from '@xyflow/react';
import type { AppNode } from '@/types/workflow';

export interface StudentAccount {
  id: string;
  name: string;
  email: string;
  phone: string;
  accessCode: string;
  credits: number;
  maxCredits: number;
  runsCount: number;
  lastActive: string;
  currentProject: string;
  status: 'active' | 'paused';
}

export interface ActivityLogEntry {
  id: string;
  studentName: string;
  action: string;
  creditsUsed: number;
  timestamp: string;
}

export interface SharedBoardItem {
  id: string;
  kind: 'flow' | 'prompt';
  title: string;
  category: string;
  description: string;
  authorName: string;
  createdAt: string;
  promptText?: string;
  nodes?: AppNode[];
  edges?: Edge[];
}

export const INITIAL_STUDENTS: StudentAccount[] = [
  {
    id: 'stu-1',
    name: 'أحمد المنصور',
    email: 'ahmad.mansour@arch.edu',
    phone: '+966 50 412 8801',
    accessCode: 'ARCH-101',
    credits: 50,
    maxCredits: 50,
    runsCount: 6,
    lastActive: 'منذ دقيقتين',
    currentProject: 'Desert Villa — Concept Workflow',
    status: 'active',
  },
  {
    id: 'stu-2',
    name: 'سارة حسن',
    email: 'sara.hassan@arch.edu',
    phone: '+966 55 839 2214',
    accessCode: 'ARCH-102',
    credits: 42,
    maxCredits: 50,
    runsCount: 4,
    lastActive: 'منذ 15 دقيقة',
    currentProject: 'Daylight Interior Study',
    status: 'active',
  },
  {
    id: 'stu-3',
    name: 'عمر خالد',
    email: 'omar.khaled@arch.edu',
    phone: '+966 54 190 7732',
    accessCode: 'ARCH-103',
    credits: 38,
    maxCredits: 50,
    runsCount: 7,
    lastActive: 'منذ ساعة',
    currentProject: 'Cultural Pavilion Massing',
    status: 'active',
  },
  {
    id: 'stu-4',
    name: 'ليان العلي',
    email: 'layan.ali@arch.edu',
    phone: '+966 56 704 3390',
    accessCode: 'ARCH-104',
    credits: 47,
    maxCredits: 50,
    runsCount: 2,
    lastActive: 'اليوم',
    currentProject: 'Facade Timber Variants',
    status: 'active',
  },
  {
    id: 'stu-5',
    name: 'يوسف الزهراني',
    email: 'yousef.z@arch.edu',
    phone: '+966 53 618 9945',
    accessCode: 'ARCH-105',
    credits: 50,
    maxCredits: 50,
    runsCount: 0,
    lastActive: 'لم يبدأ بعد',
    currentProject: 'New Workspace',
    status: 'active',
  },
];

export const INITIAL_SHARED_ITEMS: SharedBoardItem[] = [
  {
    id: 'shared-prompt-1',
    kind: 'prompt',
    title: 'إضاءة غروب دافئة للواجهات الحجرية',
    category: 'Lighting',
    description: 'برومبت جاهز لإبراز ملمس الحجر والخشب في ساعة الغروب الذهبية.',
    authorName: 'المدرب',
    createdAt: 'اليوم',
    promptText:
      'Contemporary limestone and warm cedar architectural facade at golden hour, soft 2700K recessed soffit lighting, shallow reflecting pool, crisp shadows, 24mm tilt-shift architectural photography, 8K PBR textures.',
  },
];

export const INITIAL_ACTIVITY_LOG: ActivityLogEntry[] = [
  {
    id: 'act-1',
    studentName: 'سارة حسن',
    action: 'Image Generator (Flux Pro)',
    creditsUsed: 2,
    timestamp: 'منذ 15 دقيقة',
  },
  {
    id: 'act-2',
    studentName: 'عمر خالد',
    action: 'Image Upscaler (4x)',
    creditsUsed: 3,
    timestamp: 'منذ ساعة',
  },
];
