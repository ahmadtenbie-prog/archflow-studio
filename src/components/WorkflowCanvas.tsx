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
  SelectionMode,
  useReactFlow,
  type FinalConnectionState,
  type OnConnectStartParams,
  type XYPosition,
} from '@xyflow/react';
import '@xyflow/react/dist/style.css';
import {
  AlertCircle,
  CheckCircle2,
  Cpu,
  Hand,
  ImagePlus,
  Info,
  LayoutGrid,
  Map as MapIcon,
  Maximize,
  MousePointer2,
  Plus,
  Redo2,
  Sparkles,
  Undo2,
} from 'lucide-react';
import { HANDLE_TYPE_REGISTRY, PORT_COLORS } from '@/lib/constants';
import { compressImageToObjectUrl } from '@/lib/imageCompression';
import { useWorkflowStore } from '@/store/workflowStore';
import type { CustomNodeType, PendingConnection } from '@/types/workflow';
import { TextNode } from './nodes/TextNode';
import { PromptEnhancerNode } from './nodes/PromptEnhancerNode';
import { MediaUploadNode } from './nodes/MediaUploadNode';
import { ImageGeneratorNode } from './nodes/ImageGeneratorNode';
import { ImageUpscalerNode } from './nodes/ImageUpscalerNode';
import { PreviewCompareNode } from './nodes/PreviewCompareNode';
import { StickyNoteNode } from './nodes/StickyNoteNode';
import { GroupNode } from './nodes/GroupNode';
import { ListNode } from './nodes/ListNode';
import { TopNavBar } from './TopNavBar';
import { SpotlightMenu } from './SpotlightMenu';
import { LightboxModal } from './LightboxModal';
import { GroupModal } from './GroupModal';
import { TemplatesModal } from './TemplatesModal';
import { ShareModal } from './ShareModal';
import { ApiSettingsModal } from './ApiSettingsModal';
import { RedeemCodeModal } from './RedeemCodeModal';
import { StudioHudToast } from './studio/StudioHudToast';
import { StudioWalletModal } from './studio/StudioWalletModal';
import { useAuthStore } from '@/store/authStore';
import {
  NodeContextMenu,
  type NodeContextMenuState,
} from './NodeContextMenu';
import {
  EdgeContextMenu,
  type EdgeContextMenuState,
} from './EdgeContextMenu';
import { WorkflowEdge } from './WorkflowEdge';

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
  const addMediaNode = useWorkflowStore((s) => s.addMediaNode);
  const duplicateBranch = useWorkflowStore((s) => s.duplicateBranch);
  const deleteEdge = useWorkflowStore((s) => s.deleteEdge);
  const pushHistory = useWorkflowStore((s) => s.pushHistory);
  const undo = useWorkflowStore((s) => s.undo);
  const redo = useWorkflowStore((s) => s.redo);
  const setTheme = useWorkflowStore((s) => s.setTheme);
  const toggleTheme = useWorkflowStore((s) => s.toggleTheme);
  const fetchConfiguredProviders = useWorkflowStore(
    (s) => s.fetchConfiguredProviders
  );
  const theme = useWorkflowStore((s) => s.theme);
  const pastCount = useWorkflowStore((s) => s.past.length);
  const futureCount = useWorkflowStore((s) => s.future.length);
  const showToast = useWorkflowStore((s) => s.showToast);
  const isStructureLocked = useWorkflowStore((s) => s.isStructureLocked);
  const toast = useWorkflowStore((s) => s.toast);

  const { screenToFlowPosition, fitView } = useReactFlow();
  const wrapperRef = useRef<HTMLDivElement>(null);
  const addMenuRef = useRef<HTMLDivElement>(null);

  const [spotlightOpen, setSpotlightOpen] = useState(false);
  const [spotlightPosition, setSpotlightPosition] = useState<XYPosition>({
    x: 300,
    y: 250,
  });
  const [pendingConnection, setPendingConnection] =
    useState<PendingConnection | null>(null);
  const [nodeMenu, setNodeMenu] = useState<NodeContextMenuState | null>(null);
  const [edgeMenu, setEdgeMenu] = useState<EdgeContextMenuState | null>(null);
  const [groupModalOpen, setGroupModalOpen] = useState(false);
  const [templatesOpen, setTemplatesOpen] = useState(false);
  const [shareOpen, setShareOpen] = useState(false);
  const [apiSettingsOpen, setApiSettingsOpen] = useState(false);
  const [redeemOpen, setRedeemOpen] = useState(false);
  const [addMenuOpen, setAddMenuOpen] = useState(false);
  const [showMiniMap, setShowMiniMap] = useState(false);
  const isAdmin = useAuthStore((s) => s.isAdmin);
  const [interactionMode, setInteractionMode] = useState<'select' | 'pan'>(
    'select'
  );

  useEffect(() => {
    if (!addMenuOpen) return;
    const onPointerDown = (e: PointerEvent) => {
      if (!addMenuRef.current?.contains(e.target as Node)) {
        setAddMenuOpen(false);
      }
    };
    window.addEventListener('pointerdown', onPointerDown);
    return () => window.removeEventListener('pointerdown', onPointerDown);
  }, [addMenuOpen]);

  const handleAutoLayout = useCallback(() => {
    const currentNodes = useWorkflowStore.getState().nodes;
    const currentEdges = useWorkflowStore.getState().edges;
    const flowNodes = currentNodes.filter((n) => n.type !== 'groupNode');
    if (flowNodes.length === 0) return;

    pushHistory();

    const depthMap = new Map<string, number>();
    const visiting = new Set<string>();

    const getDepth = (id: string): number => {
      if (depthMap.has(id)) return depthMap.get(id)!;
      if (visiting.has(id)) return 0;
      visiting.add(id);

      const incoming = currentEdges.filter((e) => e.target === id);
      let maxParent = -1;
      for (const edge of incoming) {
        if (flowNodes.some((n) => n.id === edge.source)) {
          maxParent = Math.max(maxParent, getDepth(edge.source));
        }
      }
      const d = maxParent + 1;
      depthMap.set(id, d);
      visiting.delete(id);
      return d;
    };

    flowNodes.forEach((n) => getDepth(n.id));

    const columns = new Map<number, typeof flowNodes>();
    for (const n of flowNodes) {
      const d = depthMap.get(n.id) ?? 0;
      const col = columns.get(d) ?? [];
      col.push(n);
      columns.set(d, col);
    }

    const posMap = new Map<string, XYPosition>();
    for (const [colIdx, colNodes] of columns.entries()) {
      colNodes.sort((a, b) => a.position.y - b.position.y);
      colNodes.forEach((n, rowIdx) => {
        posMap.set(n.id, {
          x: colIdx * 460,
          y: colNodes.length === 1 ? 120 : 40 + rowIdx * 420,
        });
      });
    }

    useWorkflowStore.setState({
      nodes: currentNodes.map((n) => {
        const nextPos = posMap.get(n.id);
        return nextPos ? { ...n, position: nextPos } : n;
      }),
    });

    requestAnimationFrame(() => {
      fitView({ padding: 0.2, maxZoom: 1, duration: 300 });
    });
    showToast('تم ترتيب العُقد تلقائياً', 'success');
  }, [pushHistory, fitView, showToast]);

  const dragStartRef = useRef<OnConnectStartParams | null>(null);

  // Sync persisted theme from localStorage and check server provider status
  useEffect(() => {
    try {
      const saved = window.localStorage.getItem('archflow-theme');
      if (saved === 'light' || saved === 'dark') {
        setTheme(saved);
      }
    } catch {
      // ignore storage errors
    }
    fetchConfiguredProviders();
  }, [setTheme, fetchConfiguredProviders]);

  const nodeTypes = useMemo(
    () => ({
      textNode: TextNode,
      listNode: ListNode,
      promptEnhancerNode: PromptEnhancerNode,
      mediaUploadNode: MediaUploadNode,
      imageGeneratorNode: ImageGeneratorNode,
      imageUpscalerNode: ImageUpscalerNode,
      previewCompareNode: PreviewCompareNode,
      stickyNoteNode: StickyNoteNode,
      groupNode: GroupNode,
    }),
    []
  );

  const edgeTypes = useMemo(
    () => ({
      workflowEdge: WorkflowEdge,
    }),
    []
  );

  const getViewportCenterFlow = useCallback(() => {
    const rect = wrapperRef.current?.getBoundingClientRect();
    return rect
      ? screenToFlowPosition({
          x: rect.left + rect.width / 2,
          y: rect.top + rect.height / 2,
        })
      : { x: 400, y: 260 };
  }, [screenToFlowPosition]);

  const findNonOverlappingPosition = useCallback(
    (basePos: XYPosition): XYPosition => {
      const snap = (v: number) => Math.round(v / 20) * 20;
      const existing = useWorkflowStore
        .getState()
        .nodes.filter((n) => n.type !== 'groupNode');

      const nodeW = 400;
      const nodeH = 380;

      for (let attempt = 0; attempt < 24; attempt++) {
        const col = attempt % 4;
        const row = Math.floor(attempt / 4);
        const cx = snap(basePos.x + col * 440);
        const cy = snap(basePos.y + row * 400);

        const collides = existing.some((other) => {
          const ow = other.measured?.width ?? 380;
          const oh = other.measured?.height ?? 340;
          const ox = other.position.x;
          const oy = other.position.y;
          return cx < ox + ow + 20 && cx + nodeW > ox - 20 && cy < oy + oh + 20 && cy + nodeH > oy - 20;
        });

        if (!collides) return { x: cx, y: cy };
      }

      return { x: snap(basePos.x), y: snap(basePos.y) };
    },
    []
  );

  const openSpotlightAtCenter = useCallback(() => {
    setNodeMenu(null);
    setEdgeMenu(null);
    setPendingConnection(null);
    setSpotlightPosition(getViewportCenterFlow());
    setSpotlightOpen(true);
  }, [getViewportCenterFlow]);

  const isTypingTarget = (target: EventTarget | null) => {
    const el = target as HTMLElement | null;
    const tag = el?.tagName;
    return (
      tag === 'INPUT' ||
      tag === 'TEXTAREA' ||
      tag === 'SELECT' ||
      tag === 'BUTTON' ||
      tag === 'A' ||
      el?.getAttribute?.('role') === 'button' ||
      Boolean(el?.isContentEditable)
    );
  };

  // Global keyboard shortcuts: Space (Spotlight), Ctrl/Cmd+Z (Undo), Ctrl/Cmd+Y/Shift+Z (Redo), Ctrl/Cmd+D (Duplicate Branch), Ctrl/Cmd+Shift+L (Theme)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (isTypingTarget(e.target)) return;

      const mod = e.ctrlKey || e.metaKey;

      if (mod && e.shiftKey && e.key.toLowerCase() === 'l') {
        e.preventDefault();
        toggleTheme();
        return;
      }

      if (mod && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) redo();
        else undo();
        return;
      }

      if (mod && e.key.toLowerCase() === 'y') {
        e.preventDefault();
        redo();
        return;
      }

      if (mod && e.key.toLowerCase() === 'd') {
        e.preventDefault();
        const selectedIds = useWorkflowStore
          .getState()
          .nodes.filter((n) => n.selected)
          .map((n) => n.id);
        if (selectedIds.length > 0) {
          duplicateBranch(selectedIds);
        } else {
          showToast('Select a node or branch first to duplicate', 'info');
        }
        return;
      }

      if (e.code === 'Space' && !mod) {
        e.preventDefault();
        if (!spotlightOpen) {
          openSpotlightAtCenter();
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [
    spotlightOpen,
    openSpotlightAtCenter,
    undo,
    redo,
    duplicateBranch,
    toggleTheme,
    showToast,
  ]);

  const spawnImageFromUrl = useCallback(
    (rawUrl: string, position: XYPosition) => {
      const trimmed = rawUrl.trim();
      if (!/^https?:\/\//i.test(trimmed)) return false;

      let fileName = 'External Image';
      try {
        const parsed = new URL(trimmed);
        const last = parsed.pathname.split('/').filter(Boolean).pop();
        if (last) fileName = decodeURIComponent(last).slice(0, 40);
      } catch {
        // ignore URL parse error
      }

      addMediaNode(findNonOverlappingPosition(position), {
        imageUrl: trimmed,
        fileName,
        dimensions: 'External URL',
        fileSizeLabel: 'Remote',
      });
      showToast('Added image node from URL', 'success');
      return true;
    },
    [addMediaNode, findNonOverlappingPosition, showToast]
  );

  const spawnImageFiles = useCallback(
    async (files: File[], basePosition: XYPosition) => {
      const imageFiles = files.filter((f) => f.type.startsWith('image/'));
      if (imageFiles.length === 0) return;

      for (let i = 0; i < imageFiles.length; i++) {
        const file = imageFiles[i];
        try {
          const compressed = await compressImageToObjectUrl(file);
          const pos = findNonOverlappingPosition({
            x: basePosition.x + i * 440,
            y: basePosition.y,
          });
          addMediaNode(pos, {
            imageUrl: compressed.objectUrl,
            fileName: file.name,
            dimensions: `${compressed.width}×${compressed.height}`,
            fileSizeLabel: compressed.sizeLabel,
          });
          showToast(
            `Added ${file.name} (${compressed.width}×${compressed.height})`,
            'success'
          );
        } catch {
          showToast(`Could not process ${file.name}`, 'error');
        }
      }
    },
    [addMediaNode, findNonOverlappingPosition, showToast]
  );

  // Paste images or URLs via Ctrl+V / Cmd+V
  useEffect(() => {
    const handlePaste = async (e: ClipboardEvent) => {
      if (isTypingTarget(e.target)) return;
      const clipboard = e.clipboardData;
      if (!clipboard) return;

      const files: File[] = [];
      for (const item of Array.from(clipboard.items)) {
        if (item.kind === 'file' && item.type.startsWith('image/')) {
          const f = item.getAsFile();
          if (f) files.push(f);
        }
      }

      const center = getViewportCenterFlow();
      if (files.length > 0) {
        e.preventDefault();
        await spawnImageFiles(files, center);
        return;
      }

      const text = clipboard.getData('text/plain')?.trim();
      if (text && /^https?:\/\/\S+$/i.test(text)) {
        e.preventDefault();
        spawnImageFromUrl(text, center);
      }
    };

    window.addEventListener('paste', handlePaste);
    return () => window.removeEventListener('paste', handlePaste);
  }, [getViewportCenterFlow, spawnImageFiles, spawnImageFromUrl]);

  const handleCanvasDrop = useCallback(
    async (e: React.DragEvent<HTMLDivElement>) => {
      const targetEl = e.target as HTMLElement | null;
      // Let MediaUploadNode handle drops directly inside its own dropzone
      if (targetEl?.closest('.react-flow__node-mediaUploadNode')) return;

      e.preventDefault();
      const dropPos = screenToFlowPosition({ x: e.clientX, y: e.clientY });

      const files = Array.from(e.dataTransfer.files ?? []);
      if (files.some((f) => f.type.startsWith('image/'))) {
        await spawnImageFiles(files, dropPos);
        return;
      }

      // Check dragged external image URLs (e.g. Pinterest / browser images)
      const html = e.dataTransfer.getData('text/html');
      if (html) {
        const match = html.match(/<img[^>]+src=["']([^"']+)["']/i);
        if (match?.[1] && spawnImageFromUrl(match[1], dropPos)) {
          return;
        }
      }

      const uriList = e.dataTransfer.getData('text/uri-list');
      const uri = uriList
        ?.split('\n')
        .map((line) => line.trim())
        .find((line) => line && !line.startsWith('#'));
      if (uri && spawnImageFromUrl(uri, dropPos)) {
        return;
      }

      const plain = e.dataTransfer.getData('text/plain')?.trim();
      if (plain && /^https?:\/\/\S+$/i.test(plain)) {
        spawnImageFromUrl(plain, dropPos);
      }
    },
    [screenToFlowPosition, spawnImageFiles, spawnImageFromUrl]
  );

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
      setNodeMenu(null);
      setPendingConnection(null);
      setSpotlightPosition(
        screenToFlowPosition({ x: e.clientX, y: e.clientY })
      );
      setSpotlightOpen(true);
    },
    [screenToFlowPosition]
  );

  const handleSelectNode = (type: CustomNodeType) => {
    addNode(
      type,
      findNonOverlappingPosition(spotlightPosition),
      pendingConnection
    );
    setSpotlightOpen(false);
    setPendingConnection(null);
  };

  return (
    <div
      className={`flex flex-col h-screen w-screen overflow-hidden transition-colors duration-150 ${
        theme === 'dark' ? 'bg-[#141416]' : 'bg-[#F5F5F7]'
      }`}
    >
      <TopNavBar
        onOpenGroupModal={() => setGroupModalOpen(true)}
        onOpenTemplates={() => setTemplatesOpen(true)}
        onOpenShare={() => setShareOpen(true)}
        onOpenApiSettings={() => setApiSettingsOpen(true)}
        onOpenRedeem={() => setRedeemOpen(true)}
        onAutoLayout={handleAutoLayout}
      />

      <div
        ref={wrapperRef}
        onDoubleClick={handlePaneDoubleClick}
        onDragOver={(e) => e.preventDefault()}
        onDrop={handleCanvasDrop}
        style={{ width: '100%', height: 'calc(100vh - 3.25rem)' }}
        className="relative flex-1 min-h-0 w-full h-[calc(100vh-3.25rem)]"
      >
        {isClient && (
          <ReactFlow
            nodes={nodes}
            edges={edges}
            nodeTypes={nodeTypes}
            edgeTypes={edgeTypes}
            defaultEdgeOptions={{ type: 'workflowEdge' }}
            selectionOnDrag={interactionMode === 'select'}
            panOnDrag={[0, 1]}
            panOnScroll={false}
            zoomOnScroll={true}
            zoomOnPinch={true}
            snapToGrid={true}
            snapGrid={[20, 20]}
            panActivationKeyCode={null}
            zoomOnDoubleClick={false}
            selectionMode={SelectionMode.Partial}
            multiSelectionKeyCode={['Shift', 'Meta', 'Control']}
            onNodesChange={onNodesChange}
            onEdgesChange={onEdgesChange}
            onConnect={onConnect}
            onConnectStart={handleConnectStart}
            onConnectEnd={handleConnectEnd}
            onNodeDragStart={() => pushHistory()}
            onPaneClick={() => {
              setNodeMenu(null);
              setEdgeMenu(null);
            }}
            onPaneContextMenu={(e) => {
              e.preventDefault();
              setNodeMenu(null);
              setEdgeMenu(null);
              setPendingConnection(null);
              setSpotlightPosition(
                screenToFlowPosition({ x: e.clientX, y: e.clientY })
              );
              setSpotlightOpen(true);
            }}
            onNodeContextMenu={(e, node) => {
              e.preventDefault();
              setSpotlightOpen(false);
              setEdgeMenu(null);
              setNodeMenu({
                nodeId: node.id,
                x: e.clientX,
                y: e.clientY,
              });
            }}
            onEdgeClick={(e, edge) => {
              if (e.altKey) {
                e.preventDefault();
                e.stopPropagation();
                deleteEdge(edge.id);
              }
            }}
            onEdgeContextMenu={(e, edge) => {
              e.preventDefault();
              setSpotlightOpen(false);
              setNodeMenu(null);
              setEdgeMenu({
                edgeId: edge.id,
                x: e.clientX,
                y: e.clientY,
              });
            }}
            isValidConnection={isValidConnection}
            deleteKeyCode={isStructureLocked ? null : ['Backspace', 'Delete']}
            fitView
            fitViewOptions={{ padding: 0.2, maxZoom: 1 }}
            onInit={(instance) => {
              requestAnimationFrame(() => {
                instance.fitView({ padding: 0.2, maxZoom: 1 });
              });
            }}
            minZoom={0.25}
            maxZoom={2.5}
            proOptions={{ hideAttribution: true }}
            style={{ width: '100%', height: '100%' }}
            className={theme === 'dark' ? 'bg-[#0D1015]' : 'bg-[#F1F5F9]'}
          >
            <Background
              variant={BackgroundVariant.Dots}
              gap={22}
              size={1.25}
              color={theme === 'dark' ? '#1E2633' : '#CBD5E1'}
            />

            <Controls position="bottom-left" showInteractive={false} />

            {showMiniMap && (
              <MiniMap
                position="bottom-right"
                pannable
                zoomable
                nodeColor={(n) => {
                  if (n.type === 'stickyNoteNode') return '#fcd34d';
                  if (n.type === 'textNode' || n.type === 'promptEnhancerNode')
                    return '#38BDF8';
                  return '#10B981';
                }}
                maskColor="var(--af-minimap-mask)"
              />
            )}
          </ReactFlow>
        )}

        {/* Floating Multi-Selection Bar */}
        {(() => {
          const selectedMemberIds = nodes
            .filter((n) => n.selected && n.type !== 'groupNode')
            .map((n) => n.id);
          if (selectedMemberIds.length < 2 || isStructureLocked) return null;
          return (
            <div className="pointer-events-auto absolute top-4 left-1/2 -translate-x-1/2 z-30 flex items-center gap-2 px-3 py-1.5 rounded-full bg-[#151A22]/95 border border-[#38BDF8]/45 shadow-2xl backdrop-blur-md text-xs text-[#F1F5F9]">
              <span className="font-semibold px-1">
                {selectedMemberIds.length} محدد
              </span>
              <span className="h-3.5 w-px bg-[#262E3B]" />
              <button
                type="button"
                onClick={() => setGroupModalOpen(true)}
                className="px-2.5 py-1 rounded-full bg-[#38BDF8] hover:bg-[#7DD3FC] text-[#0D1015] font-bold transition-colors cursor-pointer"
              >
                تجميع
              </button>
              <button
                type="button"
                onClick={() => duplicateBranch(selectedMemberIds)}
                className="px-2.5 py-1 rounded-full bg-[#0F141C] hover:bg-[#1C2330] border border-[#262E3B] text-[#F1F5F9] font-medium transition-colors cursor-pointer"
              >
                تكرار الفرع
              </button>
            </div>
          );
        })()}

        {/* Centered Floating Bottom Tool Dock — Architectural Slate */}
        <div
          ref={addMenuRef}
          dir="rtl"
          className="pointer-events-auto absolute bottom-5 left-1/2 -translate-x-1/2 z-20 flex items-center gap-1.5 px-2.5 py-2 rounded-2xl bg-[#151A22]/90 border border-[#262E3B] shadow-[0_16px_40px_rgba(0,0,0,0.55)] backdrop-blur-md text-xs text-[#F1F5F9]"
        >
          {/* Quick-Add Core Nodes */}
          {!isStructureLocked && (
            <>
              <button
                type="button"
                onClick={() =>
                  addNode(
                    'mediaUploadNode',
                    findNonOverlappingPosition(getViewportCenterFlow())
                  )
                }
                title="إضافة عقدة صورة مرجعية"
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-[#0F141C] hover:bg-[#1C2330] border border-[#262E3B] text-[#F1F5F9] hover:border-[#38BDF8]/50 transition-colors cursor-pointer whitespace-nowrap"
              >
                <ImagePlus className="w-3.5 h-3.5 text-[#38BDF8]" />
                <span className="hidden sm:inline font-medium">صورة مرجعية</span>
              </button>

              <button
                type="button"
                onClick={() =>
                  addNode(
                    'promptEnhancerNode',
                    findNonOverlappingPosition(getViewportCenterFlow())
                  )
                }
                title="إضافة عقدة مستخرج / محسّن البرومبت"
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-[#0F141C] hover:bg-[#1C2330] border border-[#262E3B] text-[#F1F5F9] hover:border-[#38BDF8]/50 transition-colors cursor-pointer whitespace-nowrap"
              >
                <Sparkles className="w-3.5 h-3.5 text-[#10B981]" />
                <span className="hidden sm:inline font-medium">مستخرج البرومبت</span>
              </button>

              <button
                type="button"
                onClick={() =>
                  addNode(
                    'imageGeneratorNode',
                    findNonOverlappingPosition(getViewportCenterFlow())
                  )
                }
                title="إضافة عقدة توليد صورة"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#38BDF8] hover:bg-[#7DD3FC] text-[#0D1015] font-bold shadow-md shadow-sky-500/20 transition-colors cursor-pointer whitespace-nowrap"
              >
                <Cpu className="w-3.5 h-3.5" />
                <span>توليد صورة</span>
              </button>

              {/* More Nodes Popover */}
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setAddMenuOpen((v) => !v)}
                  title="المزيد من العقد"
                  aria-label="المزيد من العقد"
                  className={`p-1.5 rounded-xl border transition-colors cursor-pointer ${
                    addMenuOpen
                      ? 'bg-[#38BDF8]/20 border-[#38BDF8]/40 text-[#38BDF8]'
                      : 'bg-[#0F141C] border-[#262E3B] text-[#94A3B8] hover:text-[#F1F5F9]'
                  }`}
                >
                  <Plus className="w-4 h-4" />
                </button>

                {addMenuOpen && (
                  <div
                    dir="rtl"
                    className="absolute bottom-full right-0 mb-2.5 w-48 rounded-xl bg-[#151A22] border border-[#262E3B] shadow-2xl p-1.5 z-50 space-y-0.5"
                  >
                    {(
                      [
                        { type: 'textNode', label: 'نص (Prompt)' },
                        { type: 'imageUpscalerNode', label: 'تكبير 4K' },
                        { type: 'previewCompareNode', label: 'مقارنة قبل / بعد' },
                      ] as { type: CustomNodeType; label: string }[]
                    ).map((item) => (
                      <button
                        key={item.type}
                        type="button"
                        onClick={() => {
                          addNode(
                            item.type,
                            findNonOverlappingPosition(getViewportCenterFlow())
                          );
                          setAddMenuOpen(false);
                        }}
                        className="w-full text-right px-3 py-2 rounded-lg text-xs font-medium text-[#F1F5F9] hover:bg-[#1C2330] transition-colors cursor-pointer"
                      >
                        + {item.label}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <span className="w-px h-5 bg-[#262E3B] mx-0.5" />
            </>
          )}

          {/* Mode & History Controls */}
          <button
            type="button"
            onClick={() => setInteractionMode('select')}
            title="أداة التحديد (Select)"
            aria-label="أداة التحديد"
            className={`p-1.5 rounded-xl transition-colors cursor-pointer ${
              interactionMode === 'select'
                ? 'bg-[#38BDF8]/20 text-[#38BDF8]'
                : 'text-[#94A3B8] hover:text-[#F1F5F9] hover:bg-[#1C2330]'
            }`}
          >
            <MousePointer2 className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={() => setInteractionMode('pan')}
            title="أداة اليد والتحريك (Pan)"
            aria-label="أداة التحريك"
            className={`p-1.5 rounded-xl transition-colors cursor-pointer ${
              interactionMode === 'pan'
                ? 'bg-[#38BDF8]/20 text-[#38BDF8]'
                : 'text-[#94A3B8] hover:text-[#F1F5F9] hover:bg-[#1C2330]'
            }`}
          >
            <Hand className="w-4 h-4" />
          </button>

          <span className="w-px h-5 bg-[#262E3B] mx-0.5" />

          <button
            type="button"
            disabled={pastCount === 0}
            onClick={undo}
            title="تراجع (Ctrl+Z)"
            aria-label="تراجع"
            className={`p-1.5 rounded-xl transition-colors ${
              pastCount === 0
                ? 'text-[#334155] cursor-not-allowed'
                : 'text-[#94A3B8] hover:text-[#F1F5F9] hover:bg-[#1C2330] cursor-pointer'
            }`}
          >
            <Undo2 className="w-3.5 h-3.5" />
          </button>

          <button
            type="button"
            disabled={futureCount === 0}
            onClick={redo}
            title="إعادة (Ctrl+Y)"
            aria-label="إعادة"
            className={`p-1.5 rounded-xl transition-colors ${
              futureCount === 0
                ? 'text-[#334155] cursor-not-allowed'
                : 'text-[#94A3B8] hover:text-[#F1F5F9] hover:bg-[#1C2330] cursor-pointer'
            }`}
          >
            <Redo2 className="w-3.5 h-3.5" />
          </button>

          <span className="w-px h-5 bg-[#262E3B] mx-0.5" />

          <button
            type="button"
            onClick={() =>
              fitView({ padding: 0.2, maxZoom: 1, duration: 300 })
            }
            title="ملاءمة وإعادة ضبط العرض (Fit View)"
            className="inline-flex items-center gap-1 px-2 py-1.5 rounded-xl text-[11px] font-medium text-[#94A3B8] hover:text-[#F1F5F9] hover:bg-[#1C2330] transition-colors cursor-pointer"
          >
            <Maximize className="w-3.5 h-3.5" />
            <span className="hidden md:inline">ملاءمة العرض</span>
          </button>

          <button
            type="button"
            onClick={handleAutoLayout}
            title="ترتيب تلقائي"
            aria-label="ترتيب تلقائي"
            className="p-1.5 rounded-xl text-[#94A3B8] hover:text-[#F1F5F9] hover:bg-[#1C2330] transition-colors cursor-pointer"
          >
            <LayoutGrid className="w-3.5 h-3.5" />
          </button>

          <button
            type="button"
            onClick={() => setShowMiniMap((v) => !v)}
            title="إظهار / إخفاء الخريطة المصغرة"
            aria-label="إظهار أو إخفاء الخريطة المصغرة"
            className={`p-1.5 rounded-xl transition-colors cursor-pointer ${
              showMiniMap
                ? 'bg-[#38BDF8]/20 text-[#38BDF8]'
                : 'text-[#94A3B8] hover:text-[#F1F5F9] hover:bg-[#1C2330]'
            }`}
          >
            <MapIcon className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Toast Banner */}
        {toast && (
          <div className="pointer-events-none fixed bottom-6 left-1/2 -translate-x-1/2 z-50">
            <div
              className={`flex items-center gap-2 px-4 py-2.5 rounded-xl border shadow-2xl text-xs font-medium backdrop-blur-md ${
                toast.type === 'error'
                  ? 'bg-red-950/90 border-red-700/70 text-red-100'
                  : toast.type === 'success'
                  ? 'bg-emerald-950/90 border-emerald-700/70 text-emerald-100'
                  : 'bg-[var(--af-surface)] border-[var(--af-border-strong)] text-[var(--af-text)]'
              }`}
            >
              {toast.type === 'error' ? (
                <AlertCircle className="w-4 h-4 text-red-400 shrink-0" />
              ) : toast.type === 'success' ? (
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
              ) : (
                <Info className="w-4 h-4 text-[var(--af-accent)] shrink-0" />
              )}
              <span>{toast.text}</span>
            </div>
          </div>
        )}

        {/* Studio HUD Actionable Toast (Insufficient Credits 402 & Auto-Refund) */}
        <StudioHudToast />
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

      <NodeContextMenu menu={nodeMenu} onClose={() => setNodeMenu(null)} />
      <EdgeContextMenu menu={edgeMenu} onClose={() => setEdgeMenu(null)} />
      {groupModalOpen && (
        <GroupModal
          isOpen={groupModalOpen}
          onClose={() => setGroupModalOpen(false)}
        />
      )}
      <TemplatesModal
        isOpen={templatesOpen}
        onClose={() => setTemplatesOpen(false)}
        onAfterLoad={() => fitView({ padding: 0.16, duration: 300 })}
      />
      {shareOpen && (
        <ShareModal isOpen={shareOpen} onClose={() => setShareOpen(false)} />
      )}
      {isAdmin && apiSettingsOpen && (
        <ApiSettingsModal
          isOpen={apiSettingsOpen}
          onClose={() => setApiSettingsOpen(false)}
        />
      )}
      {redeemOpen && (
        <RedeemCodeModal
          isOpen={redeemOpen}
          onClose={() => setRedeemOpen(false)}
        />
      )}
      <StudioWalletModal />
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
