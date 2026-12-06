import type { Node } from '@xyflow/react';

export type PortType = 'text' | 'image' | 'video';

export type NodeStatus = 'idle' | 'running' | 'completed' | 'error';

export type AspectRatio =
  | '1:1'
  | '16:9'
  | '9:16'
  | '21:9'
  | '4:3'
  | '3:4'
  | '4:5'
  | '5:4'
  | '2:3'
  | '3:2'
  | (string & {});

export type RenderResolution = '1K' | '2K' | '4K';

export interface MagnificSpacesParams {
  structureStrength?: number;
  styleAdherence?: number;
  seed?: number | null;
  seedLocked?: boolean;
}

export type GeneratorModel =
  | 'Auto'
  | 'Google Nano Banana 2.1'
  | 'Google Nano Banana Pro'
  | 'Magnific One'
  | 'GPT 2.6'
  | 'Seedream 5.5'
  | 'Nano Banana 2.1'
  | 'Flux Dev'
  | 'Flux Pro'
  | 'Flux Schnell'
  | 'Seedream 3.0'
  | 'Nano Banana';

export type UpscaleScale = '2x' | '4x';

export type ExecutionProvider = 'mock' | 'fal' | 'runninghub';

export type PromptProvider = 'mock' | 'openrouter';

export interface TextNodeData extends Record<string, unknown> {
  label: string;
  text: string;
  activePresetId?: string;
}

export interface PromptEnhancerNodeData extends Record<string, unknown> {
  label: string;
  provider: PromptProvider;
  model: string;
  baseImageUrl?: string | null;
  referenceImageUrl?: string | null;
  enhancedText: string;
  status: NodeStatus;
  progress: number;
  creditCost: number;
  errorMessage?: string | null;
}

export interface MediaUploadNodeData extends Record<string, unknown> {
  label: string;
  imageUrl: string | null;
  fileName: string | null;
  dimensions?: string;
  fileSizeLabel?: string;
}

export interface ImageGeneratorNodeData
  extends Record<string, unknown>,
    MagnificSpacesParams {
  label: string;
  provider: ExecutionProvider;
  aspectRatio: AspectRatio;
  model: GeneratorModel;
  engineId?: string;
  engineName?: string;
  engineCost?: number;
  engineDefaultPrompt?: string;
  workflowId?: string;
  /** null/undefined = follow the connected upstream prompt */
  prompt?: string | null;
  referenceImages?: string[];
  batchCount?: number;
  resolution?: RenderResolution;
  outputUrls?: string[];
  outputUrl: string | null;
  status: NodeStatus;
  progress: number;
  creditCost: number;
  errorMessage?: string | null;
}

export interface ImageUpscalerNodeData
  extends Record<string, unknown>,
    MagnificSpacesParams {
  label: string;
  provider: ExecutionProvider;
  scale: UpscaleScale;
  creativity: number;
  workflowId?: string;
  prompt?: string | null;
  localImageUrl?: string | null;
  outputUrl: string | null;
  status: NodeStatus;
  progress: number;
  creditCost: number;
  errorMessage?: string | null;
}

export interface PreviewCompareNodeData extends Record<string, unknown> {
  label: string;
}

export interface StickyNoteNodeData extends Record<string, unknown> {
  label: string;
  content: string;
}

export type GroupTintId = 'ember' | 'blue' | 'emerald' | 'violet' | 'amber';

export interface GroupNodeData extends Record<string, unknown> {
  label: string;
  title: string;
  tint: GroupTintId;
  memberIds: string[];
  width: number;
  height: number;
}

export interface ListNodeData extends Record<string, unknown> {
  label: string;
  items: string[];
  activeIndex: number;
}

export type TextFlowNode = Node<TextNodeData, 'textNode'>;
export type PromptEnhancerFlowNode = Node<PromptEnhancerNodeData, 'promptEnhancerNode'>;
export type MediaUploadFlowNode = Node<MediaUploadNodeData, 'mediaUploadNode'>;
export type ImageGeneratorFlowNode = Node<ImageGeneratorNodeData, 'imageGeneratorNode'>;
export type ImageUpscalerFlowNode = Node<ImageUpscalerNodeData, 'imageUpscalerNode'>;
export type PreviewCompareFlowNode = Node<PreviewCompareNodeData, 'previewCompareNode'>;
export type StickyNoteFlowNode = Node<StickyNoteNodeData, 'stickyNoteNode'>;
export type GroupFlowNode = Node<GroupNodeData, 'groupNode'>;
export type ListFlowNode = Node<ListNodeData, 'listNode'>;

export type AppNode =
  | TextFlowNode
  | PromptEnhancerFlowNode
  | MediaUploadFlowNode
  | ImageGeneratorFlowNode
  | ImageUpscalerFlowNode
  | PreviewCompareFlowNode
  | StickyNoteFlowNode
  | GroupFlowNode
  | ListFlowNode;

export type CustomNodeType = AppNode['type'];

export interface PendingConnection {
  sourceNodeId: string;
  sourceHandleId: string | null;
  sourceHandleType: PortType;
}
