import type { CustomNodeType, GroupTintId, PortType } from '@/types/workflow';

export const GROUP_TINTS: Record<
  GroupTintId,
  { label: string; color: string; bg: string; border: string }
> = {
  ember: {
    label: 'Ember',
    color: '#f97316',
    bg: 'rgba(249, 115, 22, 0.06)',
    border: 'rgba(249, 115, 22, 0.45)',
  },
  blue: {
    label: 'Blueprint',
    color: '#3b82f6',
    bg: 'rgba(59, 130, 246, 0.06)',
    border: 'rgba(59, 130, 246, 0.45)',
  },
  emerald: {
    label: 'Sage',
    color: '#10b981',
    bg: 'rgba(16, 185, 129, 0.06)',
    border: 'rgba(16, 185, 129, 0.45)',
  },
  violet: {
    label: 'Violet',
    color: '#8b5cf6',
    bg: 'rgba(139, 92, 246, 0.06)',
    border: 'rgba(139, 92, 246, 0.45)',
  },
  amber: {
    label: 'Amber',
    color: '#eab308',
    bg: 'rgba(234, 179, 8, 0.06)',
    border: 'rgba(234, 179, 8, 0.45)',
  },
};

export const PORT_COLORS: Record<PortType, string> = {
  text: '#3b82f6',
  image: '#10b981',
  video: '#8b5cf6',
};

export const PORT_LABELS: Record<PortType, string> = {
  text: 'Text',
  image: 'Image',
  video: 'Video',
};

/**
 * Maps `${nodeType}:${handleId}` -> PortType for strict connection validation.
 */
export const HANDLE_TYPE_REGISTRY: Record<string, PortType> = {
  'textNode:text-out': 'text',
  'listNode:text-out': 'text',

  'promptEnhancerNode:text-in': 'text',
  'promptEnhancerNode:text-out': 'text',

  'mediaUploadNode:image-out': 'image',

  'imageGeneratorNode:text-in': 'text',
  'imageGeneratorNode:image-ref-in': 'image',
  'imageGeneratorNode:image-out': 'image',

  'imageUpscalerNode:image-in': 'image',
  'imageUpscalerNode:image-out': 'image',

  'previewCompareNode:before-in': 'image',
  'previewCompareNode:after-in': 'image',
};

export interface NodeCatalogItem {
  type: CustomNodeType;
  title: string;
  subtitle: string;
  category: 'Input' | 'AI Compute' | 'Output' | 'Utility';
  creditCost?: number;
  inputs: { id: string; type: PortType; label: string }[];
  outputs: { id: string; type: PortType; label: string }[];
}

export const NODE_CATALOG: NodeCatalogItem[] = [
  {
    type: 'textNode',
    title: 'Text Prompt',
    subtitle: 'Architectural prompt editor with curated presets',
    category: 'Input',
    inputs: [],
    outputs: [{ id: 'text-out', type: 'text', label: 'Prompt' }],
  },
  {
    type: 'listNode',
    title: 'List Node',
    subtitle: 'Multi-variant prompt list for rapid style studies',
    category: 'Input',
    inputs: [],
    outputs: [{ id: 'text-out', type: 'text', label: 'Active Item' }],
  },
  {
    type: 'promptEnhancerNode',
    title: 'Prompt Enhancer',
    subtitle: 'Injects lighting, camera & PBR material details',
    category: 'AI Compute',
    creditCost: 1,
    inputs: [{ id: 'text-in', type: 'text', label: 'Raw Text' }],
    outputs: [{ id: 'text-out', type: 'text', label: 'Enhanced' }],
  },
  {
    type: 'mediaUploadNode',
    title: 'Media Upload',
    subtitle: 'Drag & drop sketch or reference (auto-resized ≤1536px)',
    category: 'Input',
    inputs: [],
    outputs: [{ id: 'image-out', type: 'image', label: 'Image' }],
  },
  {
    type: 'imageGeneratorNode',
    title: 'Image Generator',
    subtitle: 'Synthesize architectural renders with Flux / Nano Banana',
    category: 'AI Compute',
    creditCost: 2,
    inputs: [
      { id: 'text-in', type: 'text', label: 'Prompt' },
      { id: 'image-ref-in', type: 'image', label: 'Reference' },
    ],
    outputs: [{ id: 'image-out', type: 'image', label: 'Render' }],
  },
  {
    type: 'imageUpscalerNode',
    title: 'Image Upscaler',
    subtitle: '2x / 4x architectural detail & texture refinement',
    category: 'AI Compute',
    creditCost: 3,
    inputs: [{ id: 'image-in', type: 'image', label: 'Image' }],
    outputs: [{ id: 'image-out', type: 'image', label: 'Upscaled' }],
  },
  {
    type: 'previewCompareNode',
    title: 'Preview Compare',
    subtitle: 'Interactive Before / After split slider & download',
    category: 'Output',
    inputs: [
      { id: 'before-in', type: 'image', label: 'Original' },
      { id: 'after-in', type: 'image', label: 'Enhanced' },
    ],
    outputs: [],
  },
  {
    type: 'stickyNoteNode',
    title: 'Sticky Note',
    subtitle: 'Annotate workflow steps & design notes',
    category: 'Utility',
    inputs: [],
    outputs: [],
  },
];
