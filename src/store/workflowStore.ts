import { create } from 'zustand';
import {
  addEdge,
  type Connection,
  type Edge,
  type EdgeChangeset,
  type NodeChangeset,
  type XYPosition,
} from '@xyflow/react';
import type {
  AppNode,
  CustomNodeType,
  PendingConnection,
  PortType,
} from '@/types/workflow';
import { HANDLE_TYPE_REGISTRY, NODE_CATALOG, PORT_COLORS } from '@/lib/constants';
import { INITIAL_EDGES, INITIAL_NODES } from '@/lib/starterTemplate';

interface ToastState {
  id: number;
  text: string;
  type: 'info' | 'error' | 'success';
}

interface WorkflowState {
  projectTitle: string;
  saveStatus: 'saved' | 'saving';
  theme: 'dark' | 'light';
  credits: number;
  maxCredits: number;
  isStructureLocked: boolean;
  nodes: AppNode[];
  edges: Edge[];
  past: { nodes: AppNode[]; edges: Edge[] }[];
  future: { nodes: AppNode[]; edges: Edge[] }[];
  lightboxImage: { url: string; title: string } | null;
  toast: ToastState | null;
  isRunningAll: boolean;

  setProjectTitle: (title: string) => void;
  setTheme: (theme: 'dark' | 'light') => void;
  toggleTheme: () => void;
  toggleStructureLock: () => void;
  setLightboxImage: (payload: { url: string; title: string } | null) => void;
  showToast: (text: string, type?: 'info' | 'error' | 'success') => void;
  clearToast: () => void;

  pushHistory: () => void;
  undo: () => void;
  redo: () => void;

  onNodesChange: (changes: NodeChangeset<AppNode>) => void;
  onEdgesChange: (changes: EdgeChangeset<Edge>) => void;
  onConnect: (connection: Connection) => void;
  isValidConnection: (connection: Connection | Edge) => boolean;

  updateNodeData: (nodeId: string, data: Record<string, unknown>) => void;
  addNode: (
    type: CustomNodeType,
    position: XYPosition,
    pendingConnection?: PendingConnection | null
  ) => string | null;
  addMediaNode: (
    position: XYPosition,
    payload: {
      imageUrl: string;
      fileName: string;
      dimensions?: string;
      fileSizeLabel?: string;
    }
  ) => string | null;
  duplicateBranch: (seedNodeIds: string[]) => void;
  deleteNode: (nodeId: string) => void;
  deleteEdge: (edgeId: string) => void;

  getUpstreamText: (nodeId: string, targetHandleId?: string) => string | null;
  getUpstreamImage: (nodeId: string, targetHandleId?: string) => string | null;

  runNode: (nodeId: string) => Promise<void>;
  runAll: () => Promise<void>;
}

let saveTimer: ReturnType<typeof setTimeout> | null = null;
let toastTimer: ReturnType<typeof setTimeout> | null = null;

function createDefaultNodeData(type: CustomNodeType): AppNode['data'] {
  switch (type) {
    case 'textNode':
      return { label: 'Text Prompt', text: '' };
    case 'promptEnhancerNode':
      return {
        label: 'Prompt Enhancer',
        enhancedText: '',
        status: 'idle',
        progress: 0,
        creditCost: 1,
      };
    case 'mediaUploadNode':
      return {
        label: 'Media Upload',
        imageUrl: null,
        fileName: null,
      };
    case 'imageGeneratorNode':
      return {
        label: 'Image Generator',
        aspectRatio: '16:9',
        model: 'Flux Pro',
        outputUrl: null,
        status: 'idle',
        progress: 0,
        creditCost: 2,
      };
    case 'imageUpscalerNode':
      return {
        label: 'Image Upscaler',
        scale: '4x',
        creativity: 45,
        outputUrl: null,
        status: 'idle',
        progress: 0,
        creditCost: 3,
      };
    case 'previewCompareNode':
      return { label: 'Preview Compare' };
    case 'stickyNoteNode':
      return {
        label: 'Sticky Note',
        content: 'Add architectural notes or iteration reminders here...',
      };
  }
}

export const useWorkflowStore = create<WorkflowState>((set, get) => {
  const triggerAutoSave = () => {
    set({ saveStatus: 'saving' });
    if (saveTimer) clearTimeout(saveTimer);
    saveTimer = setTimeout(() => {
      set({ saveStatus: 'saved' });
    }, 450);
  };

  return {
    projectTitle: 'Desert Villa — Concept Workflow',
    saveStatus: 'saved',
    theme: 'dark',
    credits: 50,
    maxCredits: 50,
    isStructureLocked: false,
    nodes: INITIAL_NODES,
    edges: INITIAL_EDGES,
    past: [],
    future: [],
    lightboxImage: null,
    toast: null,
    isRunningAll: false,

    setTheme: (theme) => {
      set({ theme });
      if (typeof document !== 'undefined') {
        document.documentElement.classList.toggle('dark', theme === 'dark');
        document.documentElement.dataset.theme = theme;
      }
      if (typeof window !== 'undefined') {
        try {
          window.localStorage.setItem('archflow-theme', theme);
        } catch {
          // ignore storage errors
        }
      }
    },

    toggleTheme: () => {
      const next = get().theme === 'dark' ? 'light' : 'dark';
      get().setTheme(next);
      get().showToast(
        next === 'dark' ? 'Switched to Dark Mode' : 'Switched to Light Mode',
        'info'
      );
    },

    pushHistory: () => {
      const { nodes, edges, past } = get();
      const snapshot = {
        nodes: nodes.map((n) => ({ ...n, position: { ...n.position }, data: { ...n.data } } as AppNode)),
        edges: edges.map((e) => ({ ...e })),
      };
      set({
        past: [...past.slice(-39), snapshot],
        future: [],
      });
    },

    undo: () => {
      if (get().isStructureLocked) {
        get().showToast('Structure is locked — unlock to undo', 'error');
        return;
      }
      const { past, future, nodes, edges } = get();
      if (past.length === 0) return;

      const previous = past[past.length - 1];
      const currentSnapshot = {
        nodes: nodes.map((n) => ({ ...n, position: { ...n.position }, data: { ...n.data } } as AppNode)),
        edges: edges.map((e) => ({ ...e })),
      };

      set({
        nodes: previous.nodes,
        edges: previous.edges,
        past: past.slice(0, -1),
        future: [currentSnapshot, ...future.slice(0, 39)],
      });
      triggerAutoSave();
      get().showToast('Undid last action', 'info');
    },

    redo: () => {
      if (get().isStructureLocked) {
        get().showToast('Structure is locked — unlock to redo', 'error');
        return;
      }
      const { past, future, nodes, edges } = get();
      if (future.length === 0) return;

      const next = future[0];
      const currentSnapshot = {
        nodes: nodes.map((n) => ({ ...n, position: { ...n.position }, data: { ...n.data } } as AppNode)),
        edges: edges.map((e) => ({ ...e })),
      };

      set({
        nodes: next.nodes,
        edges: next.edges,
        past: [...past.slice(-39), currentSnapshot],
        future: future.slice(1),
      });
      triggerAutoSave();
      get().showToast('Redid action', 'info');
    },

    setProjectTitle: (title) => {
      set({ projectTitle: title });
      triggerAutoSave();
    },

    toggleStructureLock: () => {
      const next = !get().isStructureLocked;
      set({ isStructureLocked: next });
      get().showToast(
        next
          ? 'Structure locked — nodes & wires cannot be deleted'
          : 'Structure unlocked — full canvas editing enabled',
        'info'
      );
    },

    setLightboxImage: (payload) => set({ lightboxImage: payload }),

    showToast: (text, type = 'info') => {
      const id = Date.now();
      set({ toast: { id, text, type } });
      if (toastTimer) clearTimeout(toastTimer);
      toastTimer = setTimeout(() => {
        if (get().toast?.id === id) {
          set({ toast: null });
        }
      }, 3200);
    },

    clearToast: () => set({ toast: null }),

    onNodesChange: (changes) => {
      const locked = get().isStructureLocked;
      if (locked) {
        const removals = changes.getByType('remove');
        const additions = changes.getByType('add');
        if (removals.length > 0) {
          get().showToast('Structure is locked — cannot delete nodes', 'error');
          removals.forEach((c) => changes.remove(c));
        }
        additions.forEach((c) => changes.remove(c));
      }

      if (changes.isEmpty()) return;
      if (changes.getByType('remove').length > 0) {
        get().pushHistory();
      }
      const list = changes.toArray();
      set({ nodes: changes.applyTo(get().nodes) });
      if (list.some((c) => c.type !== 'select')) {
        triggerAutoSave();
      }
    },

    onEdgesChange: (changes) => {
      const locked = get().isStructureLocked;
      if (locked) {
        const removals = changes.getByType('remove');
        const additions = changes.getByType('add');
        if (removals.length > 0) {
          get().showToast('Structure is locked — cannot delete connections', 'error');
          removals.forEach((c) => changes.remove(c));
        }
        additions.forEach((c) => changes.remove(c));
      }

      if (changes.isEmpty()) return;
      if (changes.getByType('remove').length > 0) {
        get().pushHistory();
      }
      const list = changes.toArray();
      set({ edges: changes.applyTo(get().edges) });
      if (list.some((c) => c.type !== 'select')) {
        triggerAutoSave();
      }
    },

    isValidConnection: (connection) => {
      if (!connection.source || !connection.target) return false;
      if (connection.source === connection.target) return false;

      const nodes = get().nodes;
      const sourceNode = nodes.find((n) => n.id === connection.source);
      const targetNode = nodes.find((n) => n.id === connection.target);
      if (!sourceNode || !targetNode) return false;

      const sourceKey = `${sourceNode.type}:${connection.sourceHandle ?? ''}`;
      const targetKey = `${targetNode.type}:${connection.targetHandle ?? ''}`;
      const sourceType = HANDLE_TYPE_REGISTRY[sourceKey];
      const targetType = HANDLE_TYPE_REGISTRY[targetKey];

      if (!sourceType || !targetType) return false;
      return sourceType === targetType;
    },

    onConnect: (connection) => {
      if (get().isStructureLocked) {
        get().showToast('Structure is locked — unlock to add connections', 'error');
        return;
      }

      if (!get().isValidConnection(connection)) {
        get().showToast('Incompatible port types — Text (Blue) and Image (Green) cannot mix', 'error');
        return;
      }

      get().pushHistory();

      const sourceNode = get().nodes.find((n) => n.id === connection.source);
      const sourceKey = `${sourceNode?.type}:${connection.sourceHandle ?? ''}`;
      const portType: PortType = HANDLE_TYPE_REGISTRY[sourceKey] ?? 'text';
      const stroke = PORT_COLORS[portType];

      // Replace existing connection on the same target handle so inputs stay 1-to-1 clean
      const existingFiltered = get().edges.filter(
        (e) =>
          !(
            e.target === connection.target &&
            (e.targetHandle ?? null) === (connection.targetHandle ?? null)
          )
      );

      const newEdge: Edge = {
        ...connection,
        id: `e-${connection.source}-${connection.sourceHandle ?? 'out'}-${connection.target}-${connection.targetHandle ?? 'in'}-${Date.now()}`,
        type: 'workflowEdge',
        style: { stroke, strokeWidth: 2 },
      } as Edge;

      set({ edges: addEdge(newEdge, existingFiltered) });
      triggerAutoSave();
    },

    updateNodeData: (nodeId, data) => {
      set({
        nodes: get().nodes.map((node) =>
          node.id === nodeId
            ? ({ ...node, data: { ...node.data, ...data } } as AppNode)
            : node
        ),
      });
      triggerAutoSave();
    },

    addNode: (type, position, pendingConnection) => {
      if (get().isStructureLocked) {
        get().showToast('Structure is locked — unlock to add nodes', 'error');
        return null;
      }

      get().pushHistory();

      const id = `${type.replace('Node', '')}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`;
      const newNode = {
        id,
        type,
        position,
        data: createDefaultNodeData(type),
      } as AppNode;

      set({ nodes: [...get().nodes, newNode] });

      if (pendingConnection) {
        const catalogItem = NODE_CATALOG.find((item) => item.type === type);
        const compatibleInput = catalogItem?.inputs.find(
          (inp) => inp.type === pendingConnection.sourceHandleType
        );
        if (compatibleInput) {
          get().onConnect({
            source: pendingConnection.sourceNodeId,
            sourceHandle: pendingConnection.sourceHandleId,
            target: id,
            targetHandle: compatibleInput.id,
          });
        }
      }

      triggerAutoSave();
      return id;
    },

    addMediaNode: (position, payload) => {
      if (get().isStructureLocked) {
        get().showToast('Structure is locked — unlock to add image nodes', 'error');
        return null;
      }

      get().pushHistory();

      const id = `mediaUpload-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`;
      const newNode: AppNode = {
        id,
        type: 'mediaUploadNode',
        position,
        data: {
          label: 'Media Upload',
          imageUrl: payload.imageUrl,
          fileName: payload.fileName,
          dimensions: payload.dimensions,
          fileSizeLabel: payload.fileSizeLabel,
        },
      };

      set({ nodes: [...get().nodes, newNode] });
      triggerAutoSave();
      return id;
    },

    duplicateBranch: (seedNodeIds) => {
      if (get().isStructureLocked) {
        get().showToast('Structure is locked — unlock to duplicate branch', 'error');
        return;
      }
      if (seedNodeIds.length === 0) return;

      const { nodes, edges } = get();
      const branchNodeIds = new Set<string>();
      const queue = [...seedNodeIds];

      while (queue.length > 0) {
        const currentId = queue.shift()!;
        if (branchNodeIds.has(currentId)) continue;
        branchNodeIds.add(currentId);

        for (const edge of edges) {
          if (edge.source === currentId && !branchNodeIds.has(edge.target)) {
            queue.push(edge.target);
          }
          if (edge.target === currentId && !branchNodeIds.has(edge.source)) {
            queue.push(edge.source);
          }
        }
      }

      if (branchNodeIds.size === 0) return;

      get().pushHistory();

      const suffix = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`;
      const idMap = new Map<string, string>();
      branchNodeIds.forEach((oldId) => {
        idMap.set(oldId, `${oldId}-copy-${suffix}`);
      });

      const branchNodes = nodes.filter((n) => branchNodeIds.has(n.id));
      const minX = Math.min(...branchNodes.map((n) => n.position.x));
      const maxX = Math.max(...branchNodes.map((n) => n.position.x + 360));
      const minY = Math.min(...branchNodes.map((n) => n.position.y));
      const maxY = Math.max(...branchNodes.map((n) => n.position.y + 320));
      const branchHeight = Math.max(360, maxY - minY + 60);

      let offsetY = branchHeight;
      const offsetX = 40;

      // Shift down until the duplicated branch sits in open canvas space
      for (let attempt = 0; attempt < 10; attempt++) {
        const candidateMinX = minX + offsetX;
        const candidateMaxX = maxX + offsetX;
        const candidateMinY = minY + offsetY;
        const candidateMaxY = maxY + offsetY;

        const overlaps = nodes.some((other) => {
          const ox1 = other.position.x;
          const oy1 = other.position.y;
          const ox2 = ox1 + 340;
          const oy2 = oy1 + 300;
          return (
            candidateMinX < ox2 &&
            candidateMaxX > ox1 &&
            candidateMinY < oy2 &&
            candidateMaxY > oy1
          );
        });

        if (!overlaps) break;
        offsetY += branchHeight;
      }

      const clonedNodes: AppNode[] = branchNodes.map((n) => {
        const clonedData = { ...n.data };
        if ('status' in clonedData && clonedData.status === 'running') {
          clonedData.status = 'idle';
          clonedData.progress = 0;
        }
        return {
          ...n,
          id: idMap.get(n.id)!,
          selected: true,
          position: {
            x: n.position.x + offsetX,
            y: n.position.y + offsetY,
          },
          data: clonedData,
        } as AppNode;
      });

      const clonedEdges: Edge[] = edges
        .filter((e) => branchNodeIds.has(e.source) && branchNodeIds.has(e.target))
        .map((e, idx) => ({
          ...e,
          id: `e-copy-${suffix}-${idx}`,
          source: idMap.get(e.source)!,
          target: idMap.get(e.target)!,
          animated: false,
        }));

      const deselectedExisting = nodes.map((n) => ({ ...n, selected: false } as AppNode));

      set({
        nodes: [...deselectedExisting, ...clonedNodes],
        edges: [...edges, ...clonedEdges],
      });
      triggerAutoSave();
      get().showToast(
        `Duplicated ${clonedNodes.length} ${clonedNodes.length === 1 ? 'node' : 'nodes in branch'}`,
        'success'
      );
    },

    deleteNode: (nodeId) => {
      if (get().isStructureLocked) {
        get().showToast('Structure is locked — cannot delete nodes', 'error');
        return;
      }
      get().pushHistory();
      set({
        nodes: get().nodes.filter((n) => n.id !== nodeId),
        edges: get().edges.filter((e) => e.source !== nodeId && e.target !== nodeId),
      });
      triggerAutoSave();
    },

    deleteEdge: (edgeId) => {
      if (get().isStructureLocked) {
        get().showToast('Structure is locked — cannot delete connections', 'error');
        return;
      }
      const exists = get().edges.some((e) => e.id === edgeId);
      if (!exists) return;
      get().pushHistory();
      set({
        edges: get().edges.filter((e) => e.id !== edgeId),
      });
      triggerAutoSave();
    },

    getUpstreamText: (nodeId, targetHandleId = 'text-in') => {
      const { edges, nodes } = get();
      const edge = edges.find(
        (e) => e.target === nodeId && (e.targetHandle ?? 'text-in') === targetHandleId
      );
      if (!edge) return null;

      const sourceNode = nodes.find((n) => n.id === edge.source);
      if (!sourceNode) return null;

      if (sourceNode.type === 'textNode') {
        return sourceNode.data.text?.trim() || null;
      }
      if (sourceNode.type === 'promptEnhancerNode') {
        return sourceNode.data.enhancedText?.trim() || null;
      }
      return null;
    },

    getUpstreamImage: (nodeId, targetHandleId = 'image-in') => {
      const { edges, nodes } = get();
      const edge = edges.find(
        (e) => e.target === nodeId && (e.targetHandle ?? 'image-in') === targetHandleId
      );
      if (!edge) return null;

      const sourceNode = nodes.find((n) => n.id === edge.source);
      if (!sourceNode) return null;

      if (sourceNode.type === 'mediaUploadNode') {
        return sourceNode.data.imageUrl || null;
      }
      if (sourceNode.type === 'imageGeneratorNode') {
        return sourceNode.data.outputUrl || null;
      }
      if (sourceNode.type === 'imageUpscalerNode') {
        return sourceNode.data.outputUrl || null;
      }
      return null;
    },

    runNode: async (nodeId) => {
      const node = get().nodes.find((n) => n.id === nodeId);
      if (!node) return;

      if (
        node.type !== 'promptEnhancerNode' &&
        node.type !== 'imageGeneratorNode' &&
        node.type !== 'imageUpscalerNode'
      ) {
        return;
      }

      if (node.data.status === 'running') return;

      const creditCost = node.data.creditCost;
      if (get().credits < creditCost) {
        get().showToast(`Insufficient credits (need ${creditCost}, have ${get().credits})`, 'error');
        return;
      }

      // Validate upstream inputs before deducting credits
      let upstreamText: string | null = null;
      let upstreamImage: string | null = null;

      if (node.type === 'promptEnhancerNode') {
        upstreamText = get().getUpstreamText(nodeId, 'text-in');
        if (!upstreamText) {
          get().showToast('Connect a non-empty Text Prompt to Prompt Enhancer first', 'error');
          return;
        }
      } else if (node.type === 'imageGeneratorNode') {
        upstreamText = get().getUpstreamText(nodeId, 'text-in');
        upstreamImage = get().getUpstreamImage(nodeId, 'image-ref-in');
        if (!upstreamText && !upstreamImage) {
          get().showToast('Connect a Text Prompt (or Reference Image) to Image Generator first', 'error');
          return;
        }
      } else if (node.type === 'imageUpscalerNode') {
        upstreamImage = get().getUpstreamImage(nodeId, 'image-in');
        if (!upstreamImage) {
          get().showToast('Connect an Image source to Image Upscaler first', 'error');
          return;
        }
      }

      // Deduct credits & mark running
      set((state) => ({
        credits: state.credits - creditCost,
        edges: state.edges.map((e) =>
          e.target === nodeId || e.source === nodeId ? { ...e, animated: true } : e
        ),
      }));

      get().updateNodeData(nodeId, { status: 'running', progress: 5 });

      const durationMs = node.type === 'promptEnhancerNode' ? 1500 : 2000;
      const stepMs = 50;
      const steps = durationMs / stepMs;

      for (let i = 1; i <= steps; i++) {
        await new Promise((r) => setTimeout(r, stepMs));
        const pct = Math.min(98, Math.round((i / steps) * 100));
        set({
          nodes: get().nodes.map((n) =>
            n.id === nodeId ? ({ ...n, data: { ...n.data, progress: pct } } as AppNode) : n
          ),
        });
      }

      // Produce realistic mock output
      if (node.type === 'promptEnhancerNode') {
        const enhanced = `${upstreamText} — enhanced with volumetric golden-hour rim lighting, 24mm tilt-shift architectural lens, f/8, V-Ray physical sun & sky, 8K PBR material fidelity.`;
        get().updateNodeData(nodeId, {
          enhancedText: enhanced,
          status: 'completed',
          progress: 100,
        });
      } else if (node.type === 'imageGeneratorNode') {
        const lower = (upstreamText ?? '').toLowerCase();
        const isInterior =
          lower.includes('interior') ||
          lower.includes('living') ||
          lower.includes('travertine') ||
          lower.includes('oak');
        const outputUrl = isInterior
          ? '/renders/daylight-interior.jpg'
          : '/renders/villa-base.jpg';
        get().updateNodeData(nodeId, {
          outputUrl,
          status: 'completed',
          progress: 100,
        });
      } else if (node.type === 'imageUpscalerNode') {
        const outputUrl =
          upstreamImage === '/renders/daylight-interior.jpg'
            ? '/renders/daylight-interior.jpg'
            : '/renders/villa-upscaled.jpg';
        get().updateNodeData(nodeId, {
          outputUrl,
          status: 'completed',
          progress: 100,
        });
      }

      set((state) => ({
        edges: state.edges.map((e) =>
          e.target === nodeId || e.source === nodeId ? { ...e, animated: false } : e
        ),
      }));
    },

    runAll: async () => {
      if (get().isRunningAll) return;
      set({ isRunningAll: true });

      try {
        // Topological sort of executable nodes
        const executableTypes = new Set([
          'promptEnhancerNode',
          'imageGeneratorNode',
          'imageUpscalerNode',
        ]);
        const nodes = get().nodes.filter((n) => executableTypes.has(n.type));
        const edges = get().edges;

        const visited = new Set<string>();
        const ordered: AppNode[] = [];

        const visit = (node: AppNode) => {
          if (visited.has(node.id)) return;
          visited.add(node.id);
          const incoming = edges.filter((e) => e.target === node.id);
          for (const edge of incoming) {
            const parent = nodes.find((n) => n.id === edge.source);
            if (parent) visit(parent);
          }
          ordered.push(node);
        };

        [...nodes].sort((a, b) => a.position.x - b.position.x).forEach(visit);

        for (const node of ordered) {
          await get().runNode(node.id);
        }
        get().showToast('Workflow execution complete', 'success');
      } finally {
        set({ isRunningAll: false });
      }
    },
  };
});
