import type { Edge } from '@xyflow/react';
import type { AppNode } from '@/types/workflow';
import { ARCHITECTURAL_PRESETS } from '@/lib/presets';
import { PORT_COLORS } from '@/lib/constants';
import { INITIAL_EDGES, INITIAL_NODES } from '@/lib/starterTemplate';

export type TemplateCategory =
  | 'All'
  | 'Exterior'
  | 'Interior'
  | 'Sketch-to-Render'
  | 'Batch Study';

export interface SpaceTemplate {
  id: string;
  title: string;
  subtitle: string;
  category: Exclude<TemplateCategory, 'All'>;
  thumbnail: string;
  nodes: AppNode[];
  edges: Edge[];
}

export const SPACE_TEMPLATES: SpaceTemplate[] = [
  {
    id: 'modern-villa-4k',
    title: 'Modern Villa — Draft to 4K',
    subtitle: 'Full exterior concept chain with 4x upscale & Before/After compare',
    category: 'Exterior',
    thumbnail: '/renders/villa-upscaled.jpg',
    nodes: INITIAL_NODES,
    edges: INITIAL_EDGES,
  },
  {
    id: 'daylight-interior-refine',
    title: 'Daylight Interior Refinement',
    subtitle: 'Text Prompt → AI Prompt Enhancer → Image Generator → Upscaler',
    category: 'Interior',
    thumbnail: '/renders/daylight-interior.jpg',
    nodes: [
      {
        id: 't-int-1',
        type: 'textNode',
        position: { x: 40, y: 200 },
        data: {
          label: 'Text Prompt',
          text: ARCHITECTURAL_PRESETS[0].prompt,
          activePresetId: ARCHITECTURAL_PRESETS[0].id,
        },
      },
      {
        id: 't-int-2',
        type: 'promptEnhancerNode',
        position: { x: 420, y: 200 },
        data: {
          label: 'Prompt Enhancer',
          provider: 'mock',
          model: 'openai/gpt-4o-mini',
          enhancedText: '',
          status: 'idle',
          progress: 0,
          creditCost: 1,
          errorMessage: null,
        },
      },
      {
        id: 't-int-3',
        type: 'imageGeneratorNode',
        position: { x: 780, y: 170 },
        data: {
          label: 'Image Generator',
          provider: 'mock',
          aspectRatio: '16:9',
          model: 'Flux Pro',
          outputUrl: null,
          status: 'idle',
          progress: 0,
          creditCost: 2,
          errorMessage: null,
        },
      },
      {
        id: 't-int-4',
        type: 'imageUpscalerNode',
        position: { x: 1170, y: 170 },
        data: {
          label: 'Image Upscaler',
          provider: 'mock',
          scale: '4x',
          creativity: 40,
          outputUrl: null,
          status: 'idle',
          progress: 0,
          creditCost: 3,
          errorMessage: null,
        },
      },
    ],
    edges: [
      {
        id: 'e-int-1',
        source: 't-int-1',
        sourceHandle: 'text-out',
        target: 't-int-2',
        targetHandle: 'text-in',
        type: 'workflowEdge',
        style: { stroke: PORT_COLORS.text, strokeWidth: 2 },
      },
      {
        id: 'e-int-2',
        source: 't-int-2',
        sourceHandle: 'text-out',
        target: 't-int-3',
        targetHandle: 'text-in',
        type: 'workflowEdge',
        style: { stroke: PORT_COLORS.text, strokeWidth: 2 },
      },
      {
        id: 'e-int-3',
        source: 't-int-3',
        sourceHandle: 'image-out',
        target: 't-int-4',
        targetHandle: 'image-in',
        type: 'workflowEdge',
        style: { stroke: PORT_COLORS.image, strokeWidth: 2 },
      },
    ],
  },
  {
    id: 'sketch-to-render-flow',
    title: 'Sketch to Render Showcase',
    subtitle: 'Reference massing upload + architectural prompt into Before/After compare',
    category: 'Sketch-to-Render',
    thumbnail: '/renders/villa-base.jpg',
    nodes: [
      {
        id: 't-sk-1',
        type: 'mediaUploadNode',
        position: { x: 40, y: 80 },
        data: {
          label: 'Sketch / Massing',
          imageUrl: '/renders/villa-base.jpg',
          fileName: 'massing-sketch.jpg',
          dimensions: '1536×864',
          fileSizeLabel: 'Reference',
        },
      },
      {
        id: 't-sk-2',
        type: 'textNode',
        position: { x: 40, y: 340 },
        data: {
          label: 'Style Prompt',
          text: ARCHITECTURAL_PRESETS[3].prompt,
          activePresetId: ARCHITECTURAL_PRESETS[3].id,
        },
      },
      {
        id: 't-sk-3',
        type: 'imageGeneratorNode',
        position: { x: 440, y: 180 },
        data: {
          label: 'Image Generator',
          provider: 'mock',
          aspectRatio: '16:9',
          model: 'Flux Dev',
          outputUrl: null,
          status: 'idle',
          progress: 0,
          creditCost: 2,
          errorMessage: null,
        },
      },
      {
        id: 't-sk-4',
        type: 'previewCompareNode',
        position: { x: 840, y: 180 },
        data: {
          label: 'Before / After Showcase',
        },
      },
    ],
    edges: [
      {
        id: 'e-sk-1',
        source: 't-sk-1',
        sourceHandle: 'image-out',
        target: 't-sk-3',
        targetHandle: 'image-ref-in',
        type: 'workflowEdge',
        style: { stroke: PORT_COLORS.image, strokeWidth: 2 },
      },
      {
        id: 'e-sk-2',
        source: 't-sk-2',
        sourceHandle: 'text-out',
        target: 't-sk-3',
        targetHandle: 'text-in',
        type: 'workflowEdge',
        style: { stroke: PORT_COLORS.text, strokeWidth: 2 },
      },
      {
        id: 'e-sk-3',
        source: 't-sk-1',
        sourceHandle: 'image-out',
        target: 't-sk-4',
        targetHandle: 'before-in',
        type: 'workflowEdge',
        style: { stroke: PORT_COLORS.image, strokeWidth: 2 },
      },
      {
        id: 'e-sk-4',
        source: 't-sk-3',
        sourceHandle: 'image-out',
        target: 't-sk-4',
        targetHandle: 'after-in',
        type: 'workflowEdge',
        style: { stroke: PORT_COLORS.image, strokeWidth: 2 },
      },
    ],
  },
  {
    id: 'multi-style-list-study',
    title: 'Multi-Style List Study',
    subtitle: 'Use List Node to switch & test 4 architectural material directions rapidly',
    category: 'Batch Study',
    thumbnail: '/renders/villa-upscaled.jpg',
    nodes: [
      {
        id: 't-ls-1',
        type: 'listNode',
        position: { x: 40, y: 180 },
        data: {
          label: 'Material Variants',
          activeIndex: 0,
          items: [
            'Board-formed raw concrete and warm cedar timber villa at golden hour',
            'Minimalist white limestone pavilion with bronze mullions and courtyard pool',
            'Sunlit double-height travertine living room with pale oak joinery',
            'Twilight glass and charred Shou Sugi Ban facade with warm 2700K lighting',
          ],
        },
      },
      {
        id: 't-ls-2',
        type: 'imageGeneratorNode',
        position: { x: 440, y: 180 },
        data: {
          label: 'Image Generator',
          provider: 'mock',
          aspectRatio: '16:9',
          model: 'Flux Pro',
          outputUrl: null,
          status: 'idle',
          progress: 0,
          creditCost: 2,
          errorMessage: null,
        },
      },
      {
        id: 't-ls-3',
        type: 'imageUpscalerNode',
        position: { x: 840, y: 180 },
        data: {
          label: 'Image Upscaler',
          provider: 'mock',
          scale: '4x',
          creativity: 45,
          outputUrl: null,
          status: 'idle',
          progress: 0,
          creditCost: 3,
          errorMessage: null,
        },
      },
    ],
    edges: [
      {
        id: 'e-ls-1',
        source: 't-ls-1',
        sourceHandle: 'text-out',
        target: 't-ls-2',
        targetHandle: 'text-in',
        type: 'workflowEdge',
        style: { stroke: PORT_COLORS.text, strokeWidth: 2 },
      },
      {
        id: 'e-ls-2',
        source: 't-ls-2',
        sourceHandle: 'image-out',
        target: 't-ls-3',
        targetHandle: 'image-in',
        type: 'workflowEdge',
        style: { stroke: PORT_COLORS.image, strokeWidth: 2 },
      },
    ],
  },
];
