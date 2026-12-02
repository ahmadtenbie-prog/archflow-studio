'use client';

import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react';
import {
  Background,
  BackgroundVariant,
  Controls,
  MiniMap,
  ReactFlow,
  ReactFlowProvider,
  useReactFlow,
  type FinalConnectionState,
  type OnConnectStartParams,
  type XYPosition,
} from '@xyflow/react';
import '@xyflow/react/dist/style.css';
import { AlertCircle, CheckCircle2, Info, Maximize } from 'lucide-react';
import { HANDLE_TYPE_REGISTRY, PORT_COLORS } from '@/lib/constants';
import { useWorkflowStore } from '@/store/workflowStore';
import type { CustomNodeType, PendingConnection } from '@/types/workflow';
import { TextNode } from './nodes/TextNode';
import { PromptEnhancerNode } from './nodes/PromptEnhancerNode';
import { MediaUploadNode } from './nodes/MediaUploadNode';
import { ImageGeneratorNode } from './nodes/ImageGeneratorNode';
import { ImageUpscalerNode } from './nodes/ImageUpscalerNode';
import { PreviewCompareNode } from './nodes/PreviewCompareNode';
import { StickyNoteNode } from './nodes/StickyNoteNode';
import { TopNavBar } from './TopNavBar';
import { SpotlightMenu } from './SpotlightMenu';
import { LightboxModal } from './LightboxModal';

const emptySubscribe = () => () => {};

function CanvasInner() {
  const isClient = useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false
  );
  const nodes = useWorkflowStore((s) => s.nodes);
  const edges = useWorkflowStore((s) => s.edges);
  const onNodesChange = useWorkflowStore((s) => s.onNodesChange);
  const onEdgesChange = useWorkflowStore((s) => s.onEdgesChange);
  const onConnect = useWorkflowStore((s) => s.onConnect);
  const isValidConnection = useWorkflowStore((s) => s.isValidConnection);
  const addNode = useWorkflowStore((s) => s.addNode);
  const isStructureLocked = useWorkflowStore((s) => s.isStructureLocked);
  const toast = useWorkflowStore((s) => s.toast);

  const { screenToFlowPosition, fitView } = useReactFlow();
  const wrapperRef = useRef<HTMLDivElement>(null);

  const [spotlightOpen, setSpotlightOpen] = useState(false);
  const [spotlightPosition, setSpotlightPosition] = useState<XYPosition>({
    x: 300,
    y: 250,
  });
  const [pendingConnection, setPendingConnection] =
    useState<PendingConnection | null>(null);

  const dragStartRef = useRef<OnConnectStartParams | null>(null);

  const nodeTypes = useMemo(
    () => ({
      textNode: TextNode,
      promptEnhancerNode: PromptEnhancerNode,
      mediaUploadNode: MediaUploadNode,
      imageGeneratorNode: ImageGeneratorNode,
      imageUpscalerNode: ImageUpscalerNode,
      previewCompareNode: PreviewCompareNode,
      stickyNoteNode: StickyNoteNode,
    }),
    []
  );

  const openSpotlightAtCenter = useCallback(() => {
    const rect = wrapperRef.current?.getBoundingClientRect();
    const center = rect
      ? screenToFlowPosition({
          x: rect.left + rect.width / 2,
          y: rect.top + rect.height / 2,
        })
      : { x: 400, y: 260 };
    setPendingConnection(null);
    setSpotlightPosition(center);
    setSpotlightOpen(true);
  }, [screenToFlowPosition]);

  // Spacebar shortcut for Spotlight Quick-Add
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.code !== 'Space') return;
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName;
      if (
        tag === 'INPUT' ||
        tag === 'TEXTAREA' ||
        tag === 'SELECT' ||
        target?.isContentEditable
      ) {
        return;
      }
      e.preventDefault();
      if (!spotlightOpen) {
        openSpotlightAtCenter();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [spotlightOpen, openSpotlightAtCenter]);

  const handleConnectStart = useCallback(
    (_event: MouseEvent | TouchEvent, params: OnConnectStartParams) => {
      dragStartRef.current = params;
    },
    []
  );

  const handleConnectEnd = useCallback(
    (event: MouseEvent | TouchEvent, connectionState: FinalConnectionState) => {
      const startParams = dragStartRef.current;
      dragStartRef.current = null;

      if (!startParams || connectionState.isValid) return;

      const targetEl = event.target as HTMLElement | null;
      const droppedOnPane = targetEl?.classList.contains('react-flow__pane');
      if (!droppedOnPane || startParams.handleType !== 'source') return;

      const sourceNode = nodes.find((n) => n.id === startParams.nodeId);
      if (!sourceNode) return;

      const sourceType =
        HANDLE_TYPE_REGISTRY[
          `${sourceNode.type}:${startParams.handleId ?? ''}`
        ];
      if (!sourceType) return;

      const clientX =
        'changedTouches' in event
          ? event.changedTouches[0].clientX
          : event.clientX;
      const clientY =
        'changedTouches' in event
          ? event.changedTouches[0].clientY
          : event.clientY;

      setSpotlightPosition(screenToFlowPosition({ x: clientX, y: clientY }));
      setPendingConnection({
        sourceNodeId: sourceNode.id,
        sourceHandleId: startParams.handleId,
        sourceHandleType: sourceType,
      });
      setSpotlightOpen(true);
    },
    [nodes, screenToFlowPosition]
  );

  const handlePaneDoubleClick = useCallback(
    (e: React.MouseEvent) => {
      const target = e.target as HTMLElement;
      if (!target.classList.contains('react-flow__pane')) return;
      setPendingConnection(null);
      setSpotlightPosition(
        screenToFlowPosition({ x: e.clientX, y: e.clientY })
      );
      setSpotlightOpen(true);
    },
    [screenToFlowPosition]
  );

  const handleSelectNode = (type: CustomNodeType) => {
    addNode(type, spotlightPosition, pendingConnection);
    setSpotlightOpen(false);
    setPendingConnection(null);
  };

  return (
    <div className="flex flex-col h-screen w-screen bg-[#0F0F11] overflow-hidden">
      <TopNavBar onOpenSpotlight={openSpotlightAtCenter} />

      <div
        ref={wrapperRef}
        onDoubleClick={handlePaneDoubleClick}
        style={{ width: '100%', height: 'calc(100vh - 3.5rem)' }}
        className="relative flex-1 min-h-0 w-full h-[calc(100vh-3.5rem)]"
      >
        {isClient && (
          <ReactFlow
            nodes={nodes}
            edges={edges}
            nodeTypes={nodeTypes}
            onNodesChange={onNodesChange}
            onEdgesChange={onEdgesChange}
            onConnect={onConnect}
            onConnectStart={handleConnectStart}
            onConnectEnd={handleConnectEnd}
            isValidConnection={isValidConnection}
            deleteKeyCode={isStructureLocked ? null : ['Backspace', 'Delete']}
            fitView
            fitViewOptions={{ padding: 0.16 }}
            onInit={(instance) => {
              requestAnimationFrame(() => {
                instance.fitView({ padding: 0.16 });
              });
            }}
            minZoom={0.2}
            maxZoom={2}
            proOptions={{ hideAttribution: true }}
            style={{ width: '100%', height: '100%' }}
            className="bg-[#0F0F11]"
          >
            <Background
              variant={BackgroundVariant.Dots}
              gap={24}
              size={1.4}
              color="#27272a"
            />

            <Controls position="bottom-left" showInteractive={false} />

            <MiniMap
              position="bottom-right"
              pannable
              zoomable
              nodeColor={(n) => {
                if (n.type === 'stickyNoteNode') return '#fcd34d';
                if (n.type === 'textNode' || n.type === 'promptEnhancerNode')
                  return PORT_COLORS.text;
                return PORT_COLORS.image;
              }}
              maskColor="rgba(15, 15, 17, 0.72)"
            />
          </ReactFlow>
        )}

        {/* Port Type Legend & Fit View Quick Pill */}
        <div className="pointer-events-auto absolute bottom-4 left-16 z-20 hidden sm:flex items-center gap-3 px-3 py-1.5 rounded-xl bg-[#18181B]/90 border border-zinc-800 backdrop-blur-md text-[11px] text-zinc-400 shadow-xl">
          <span className="flex items-center gap-1.5">
            <span
              className="w-2.5 h-2.5 rounded-full"
              style={{ backgroundColor: PORT_COLORS.text }}
            />
            Text
          </span>
          <span className="flex items-center gap-1.5">
            <span
              className="w-2.5 h-2.5 rounded-full"
              style={{ backgroundColor: PORT_COLORS.image }}
            />
            Image
          </span>
          <span className="flex items-center gap-1.5">
            <span
              className="w-2.5 h-2.5 rounded-full"
              style={{ backgroundColor: PORT_COLORS.video }}
            />
            Video
          </span>
          <span className="h-3 w-px bg-zinc-800" />
          <button
            type="button"
            onClick={() => fitView({ padding: 0.16, duration: 300 })}
            className="flex items-center gap-1 text-zinc-300 hover:text-[#F97316] transition-colors cursor-pointer"
          >
            <Maximize className="w-3 h-3" />
            <span>Fit View</span>
          </button>
        </div>

        {/* Toast Banner */}
        {toast && (
          <div className="pointer-events-none fixed bottom-6 left-1/2 -translate-x-1/2 z-50">
            <div
              className={`flex items-center gap-2 px-4 py-2.5 rounded-xl border shadow-2xl text-xs font-medium backdrop-blur-md ${
                toast.type === 'error'
                  ? 'bg-red-950/90 border-red-700/70 text-red-200'
                  : toast.type === 'success'
                  ? 'bg-emerald-950/90 border-emerald-700/70 text-emerald-200'
                  : 'bg-[#18181B]/95 border-zinc-700 text-zinc-100'
              }`}
            >
              {toast.type === 'error' ? (
                <AlertCircle className="w-4 h-4 text-red-400 shrink-0" />
              ) : toast.type === 'success' ? (
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
              ) : (
                <Info className="w-4 h-4 text-[#F97316] shrink-0" />
              )}
              <span>{toast.text}</span>
            </div>
          </div>
        )}
      </div>

      <SpotlightMenu
        isOpen={spotlightOpen}
        pendingConnection={pendingConnection}
        onSelect={handleSelectNode}
        onClose={() => {
          setSpotlightOpen(false);
          setPendingConnection(null);
        }}
      />

      <LightboxModal />
    </div>
  );
}

export function WorkflowCanvas() {
  return (
    <ReactFlowProvider>
      <CanvasInner />
    </ReactFlowProvider>
  );
}
