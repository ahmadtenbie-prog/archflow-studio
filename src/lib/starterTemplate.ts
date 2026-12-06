import type { Edge } from '@xyflow/react';
import type { AppNode } from '@/types/workflow';
import { ARCHITECTURAL_PRESETS } from '@/lib/presets';
import { PORT_COLORS } from '@/lib/constants';

export const INITIAL_NODES: AppNode[] = [
  {
    id: 'sticky-1',
    type: 'stickyNoteNode',
    position: { x: 0, y: 20 },
    data: {
      label: 'Quick Start Guide',
      content:
        '1. Pick a Preset Prompt in Text Prompt (or write your own).\n2. Click "Run • 2 Credits" on Image Generator, then "Run • 3 Credits" on Image Upscaler — or click "Run All" in the top bar.\n3. Drag the Before / After slider on Preview Compare.\n4. Press Space, double-click canvas, or drop a wire to add nodes!',
    },
  },
  {
    id: 'text-1',
    type: 'textNode',
    position: { x: 0, y: 240 },
    data: {
      label: 'Text Prompt',
      text: ARCHITECTURAL_PRESETS[1].prompt,
      activePresetId: ARCHITECTURAL_PRESETS[1].id,
    },
  },
  {
    id: 'gen-1',
    type: 'imageGeneratorNode',
    position: { x: 460, y: 120 },
    data: {
      label: 'Image Generator',
      provider: 'runninghub',
      aspectRatio: '16:9',
      model: 'Flux 3',
      outputUrl: null,
      status: 'idle',
      progress: 0,
      creditCost: 7,
    },
  },
  {
    id: 'upscale-1',
    type: 'imageUpscalerNode',
    position: { x: 920, y: 120 },
    data: {
      label: 'Image Upscaler',
      provider: 'runninghub',
      scale: '4x',
      creativity: 45,
      outputUrl: null,
      status: 'idle',
      progress: 0,
      creditCost: 3,
    },
  },
  {
    id: 'compare-1',
    type: 'previewCompareNode',
    position: { x: 1380, y: 120 },
    data: {
      label: 'Preview Compare',
    },
  },
];

export const INITIAL_EDGES: Edge[] = [
  {
    id: 'e-text-gen',
    source: 'text-1',
    sourceHandle: 'text-out',
    target: 'gen-1',
    targetHandle: 'text-in',
    type: 'workflowEdge',
    animated: false,
    style: { stroke: PORT_COLORS.text, strokeWidth: 2 },
  },
  {
    id: 'e-gen-upscale',
    source: 'gen-1',
    sourceHandle: 'image-out',
    target: 'upscale-1',
    targetHandle: 'image-in',
    type: 'workflowEdge',
    animated: false,
    style: { stroke: PORT_COLORS.image, strokeWidth: 2 },
  },
  {
    id: 'e-gen-compare-before',
    source: 'gen-1',
    sourceHandle: 'image-out',
    target: 'compare-1',
    targetHandle: 'before-in',
    type: 'workflowEdge',
    animated: false,
    style: { stroke: PORT_COLORS.image, strokeWidth: 2 },
  },
  {
    id: 'e-upscale-compare-after',
    source: 'upscale-1',
    sourceHandle: 'image-out',
    target: 'compare-1',
    targetHandle: 'after-in',
    type: 'workflowEdge',
    animated: false,
    style: { stroke: PORT_COLORS.image, strokeWidth: 2 },
  },
];
