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
  ExecutionProvider,
  GroupTintId,
  PendingConnection,
  PortType,
} from '@/types/workflow';
import { HANDLE_TYPE_REGISTRY, NODE_CATALOG, PORT_COLORS } from '@/lib/constants';
import { INITIAL_EDGES, INITIAL_NODES } from '@/lib/starterTemplate';

import type { SpaceTemplate } from '@/lib/templates';
import {
  INITIAL_ACTIVITY_LOG,
  INITIAL_SHARED_ITEMS,
  INITIAL_STUDENTS,
  type ActivityLogEntry,
  type SharedBoardItem,
  type StudentAccount,
} from '@/lib/demoStudents';

export interface SpaceRecord {
  id: string;
  title: string;
  nodes: AppNode[];
  edges: Edge[];
  updatedAt: number;
}

interface ToastState {
  id: number;
  text: string;
  type: 'info' | 'error' | 'success';
}

interface WorkflowState {
  view: 'home' | 'canvas';
  role: 'student' | 'instructor';
  studentName: string;
  currentStudentId: string | null;
  students: StudentAccount[];
  activityLog: ActivityLogEntry[];
  sharedItems: SharedBoardItem[];
  projectTitle: string;
  saveStatus: 'saved' | 'saving';
  theme: 'dark' | 'light';
  credits: number;
  maxCredits: number;
  isStructureLocked: boolean;
  activeSpaceId: string;
  spaces: SpaceRecord[];
  nodes: AppNode[];
  edges: Edge[];
  past: { nodes: AppNode[]; edges: Edge[] }[];
  future: { nodes: AppNode[]; edges: Edge[] }[];
  lightboxImage: { url: string; title: string } | null;
  toast: ToastState | null;
  isRunningAll: boolean;
  configuredProviders: {
    fal: boolean;
    runninghub: boolean;
    openrouter: boolean;
  };
  apiSettings: {
    runninghubKey: string;
    runninghubBaseUrl: string;
    runninghubDefaultWorkflowId: string;
    falKey: string;
    openrouterKey: string;
  };

  setView: (view: 'home' | 'canvas') => void;
  setRole: (role: 'student' | 'instructor') => void;
  setStudentName: (name: string) => void;
  loginStudent: (payload: {
    email: string;
    phone: string;
    accessCode: string;
    name?: string;
  }) => { ok: boolean; error?: string };
  grantStudentCredits: (studentId: string, amount: number) => void;
  toggleStudentStatus: (studentId: string) => void;
  publishToHomeBoard: (payload: {
    kind: 'flow' | 'prompt';
    title: string;
    category: string;
    description: string;
    promptText?: string;
  }) => void;
  removeSharedItem: (itemId: string) => void;
  useSharedItem: (item: SharedBoardItem) => void;
  hydrateSharedItems: () => void;
  hydrateWorkspace: () => void;
  hydrateApiSettings: () => void;
  setApiSettings: (
    patch: Partial<{
      runninghubKey: string;
      runninghubBaseUrl: string;
      runninghubDefaultWorkflowId: string;
      falKey: string;
      openrouterKey: string;
    }>
  ) => void;
  applyProviderToAllNodes: (provider: ExecutionProvider) => void;
  fetchConfiguredProviders: () => Promise<void>;
  setProjectTitle: (title: string) => void;
  setTheme: (theme: 'dark' | 'light') => void;
  toggleTheme: () => void;
  toggleStructureLock: () => void;
  setLightboxImage: (payload: { url: string; title: string } | null) => void;
  showToast: (text: string, type?: 'info' | 'error' | 'success') => void;
  clearToast: () => void;

  loadTemplate: (template: SpaceTemplate) => void;
  createNewSpace: (title?: string) => void;
  switchSpace: (spaceId: string) => void;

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
  createGroup: (payload: {
    title: string;
    tint: GroupTintId;
    memberIds: string[];
  }) => string | null;
  renameGroup: (groupId: string, title: string, recordHistory?: boolean) => void;
  ungroupNodes: (groupId: string) => void;
  duplicateGroup: (groupId: string) => void;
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
        provider: 'mock',
        model: 'openai/gpt-4o-mini',
        enhancedText: '',
        status: 'idle',
        progress: 0,
        creditCost: 1,
        errorMessage: null,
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
        provider: 'mock',
        aspectRatio: '16:9',
        model: 'Flux 3',
        workflowId: '',
        outputUrl: null,
        status: 'idle',
        progress: 0,
        creditCost: 2,
        errorMessage: null,
      };
    case 'imageUpscalerNode':
      return {
        label: 'Image Upscaler',
        provider: 'mock',
        scale: '4x',
        creativity: 45,
        workflowId: '',
        outputUrl: null,
        status: 'idle',
        progress: 0,
        creditCost: 3,
        errorMessage: null,
      };
    case 'previewCompareNode':
      return { label: 'Preview Compare' };
    case 'stickyNoteNode':
      return {
        label: 'Sticky Note',
        content: 'Add architectural notes or iteration reminders here...',
      };
    case 'listNode':
      return {
        label: 'List Node',
        activeIndex: 0,
        items: [
          'Modern concrete and warm cedar timber villa at golden hour',
          'Minimalist white limestone pavilion with bronze mullions',
          'Sunlit double-height travertine interior with oak joinery',
        ],
      };
    case 'groupNode':
      return {
        label: 'Workflow Group',
        title: 'Workflow Group',
        tint: 'ember',
        memberIds: [],
        width: 480,
        height: 360,
      };
  }
}

export const useWorkflowStore = create<WorkflowState>((set, get) => {
  const triggerAutoSave = () => {
    set({ saveStatus: 'saving' });
    if (saveTimer) clearTimeout(saveTimer);
    saveTimer = setTimeout(() => {
      if (typeof window !== 'undefined') {
        try {
          const state = get();
          const syncedSpaces = state.spaces.map((sp) =>
            sp.id === state.activeSpaceId
              ? {
                  ...sp,
                  title: state.projectTitle,
                  nodes: state.nodes,
                  edges: state.edges,
                  updatedAt: Date.now(),
                }
              : sp
          );
          window.localStorage.setItem(
            'archflow-workspace-v1',
            JSON.stringify({
              spaces: syncedSpaces,
              activeSpaceId: state.activeSpaceId,
              projectTitle: state.projectTitle,
              students: state.students,
              activityLog: state.activityLog,
              currentStudentId: state.currentStudentId,
              studentName: state.studentName,
              role: state.role,
            })
          );
        } catch {
          get().showToast(
            'تعذر الحفظ المحلي (قد تكون مساحة المتصفح ممتلئة)',
            'error'
          );
        }
      }
      set({ saveStatus: 'saved' });
    }, 450);
  };

  return {
    view: 'home',
    role: 'instructor',
    studentName: INITIAL_STUDENTS[0].name,
    currentStudentId: INITIAL_STUDENTS[0].id,
    students: INITIAL_STUDENTS,
    activityLog: INITIAL_ACTIVITY_LOG,
    sharedItems: INITIAL_SHARED_ITEMS,
    projectTitle: 'Desert Villa — Concept Workflow',
    saveStatus: 'saved',
    theme: 'dark',
    credits: INITIAL_STUDENTS[0].credits,
    maxCredits: INITIAL_STUDENTS[0].maxCredits,
    isStructureLocked: false,
    activeSpaceId: 'space-default',
    spaces: [
      {
        id: 'space-default',
        title: 'Desert Villa — Concept Workflow',
        nodes: INITIAL_NODES,
        edges: INITIAL_EDGES,
        updatedAt: 0,
      },
    ],
    nodes: INITIAL_NODES,
    edges: INITIAL_EDGES,
    past: [],
    future: [],
    lightboxImage: null,
    toast: null,
    isRunningAll: false,
    configuredProviders: {
      fal: false,
      runninghub: false,
      openrouter: false,
    },
    apiSettings: {
      runninghubKey: '',
      runninghubBaseUrl: 'https://www.runninghub.ai',
      runninghubDefaultWorkflowId: '',
      falKey: '',
      openrouterKey: '',
    },

    setView: (view) => set({ view }),
    setRole: (role) => set({ role }),
    setStudentName: (studentName) => set({ studentName }),

    hydrateApiSettings: () => {
      if (typeof window === 'undefined') return;
      try {
        const raw = window.localStorage.getItem('archflow-api-keys-v1');
        if (raw) {
          const parsed = JSON.parse(raw) as Partial<{
            runninghubKey: string;
            runninghubBaseUrl: string;
            runninghubDefaultWorkflowId: string;
            falKey: string;
            openrouterKey: string;
          }>;
          set({
            apiSettings: {
              ...get().apiSettings,
              ...parsed,
            },
          });
        }
      } catch {
        // ignore storage errors
      }
    },

    setApiSettings: (patch) => {
      const next = { ...get().apiSettings, ...patch };
      set({ apiSettings: next });
      if (typeof window !== 'undefined') {
        try {
          window.localStorage.setItem('archflow-api-keys-v1', JSON.stringify(next));
        } catch {
          // ignore storage errors
        }
      }
    },

    applyProviderToAllNodes: (provider) => {
      const defaultWf = get().apiSettings.runninghubDefaultWorkflowId.trim();
      set({
        nodes: get().nodes.map((n) => {
          if (n.type === 'imageGeneratorNode' || n.type === 'imageUpscalerNode') {
            return {
              ...n,
              data: {
                ...n.data,
                provider,
                workflowId:
                  provider === 'runninghub' && !n.data.workflowId && defaultWf
                    ? defaultWf
                    : n.data.workflowId,
              },
            } as AppNode;
          }
          return n;
        }),
      });
      triggerAutoSave();
      get().showToast(
        provider === 'runninghub'
          ? 'تم تحويل جميع عقد التوليد والتحسين إلى RunningHub'
          : `تم تحويل جميع العقد إلى ${provider}`,
        'success'
      );
    },

    hydrateSharedItems: () => {
      if (typeof window === 'undefined') return;
      try {
        const raw = window.localStorage.getItem('archflow-shared-v1');
        if (raw) {
          const parsed = JSON.parse(raw) as SharedBoardItem[];
          if (Array.isArray(parsed)) {
            set({ sharedItems: parsed });
          }
        }
      } catch {
        // ignore storage errors
      }
    },

    hydrateWorkspace: () => {
      if (typeof window === 'undefined') return;
      try {
        const raw = window.localStorage.getItem('archflow-workspace-v1');
        if (!raw) return;
        const parsed = JSON.parse(raw) as {
          spaces?: SpaceRecord[];
          activeSpaceId?: string;
          projectTitle?: string;
          students?: StudentAccount[];
          activityLog?: ActivityLogEntry[];
          currentStudentId?: string;
          studentName?: string;
          role?: 'student' | 'instructor';
        };
        if (Array.isArray(parsed.spaces) && parsed.spaces.length > 0) {
          const activeId =
            parsed.activeSpaceId &&
            parsed.spaces.some((s) => s.id === parsed.activeSpaceId)
              ? parsed.activeSpaceId
              : parsed.spaces[0].id;
          const activeSpace = parsed.spaces.find((s) => s.id === activeId);
          set({
            spaces: parsed.spaces,
            activeSpaceId: activeId,
            projectTitle:
              parsed.projectTitle ?? activeSpace?.title ?? get().projectTitle,
            nodes: activeSpace?.nodes ?? get().nodes,
            edges: activeSpace?.edges ?? get().edges,
          });
        }
        if (Array.isArray(parsed.students) && parsed.students.length > 0) {
          set({ students: parsed.students });
        }
        if (Array.isArray(parsed.activityLog)) {
          set({ activityLog: parsed.activityLog });
        }
        if (parsed.currentStudentId) {
          const stu = (parsed.students ?? get().students).find(
            (s) => s.id === parsed.currentStudentId
          );
          if (stu) {
            set({
              currentStudentId: stu.id,
              studentName: stu.name,
              credits: stu.credits,
              maxCredits: stu.maxCredits,
            });
          }
        }
        if (parsed.role === 'student' || parsed.role === 'instructor') {
          set({ role: parsed.role });
        }
      } catch {
        // ignore storage errors
      }
    },

    loginStudent: ({ email, phone, accessCode, name }) => {
      const code = accessCode.trim().toUpperCase();
      const cleanEmail = email.trim();
      const cleanPhone = phone.trim();

      if (!cleanEmail || !cleanPhone || !code) {
        return {
          ok: false,
          error: 'يرجى إدخال الإيميل ورقم الهاتف وكود الدخول',
        };
      }

      const students = get().students;
      const match = students.find((s) => s.accessCode.toUpperCase() === code);
      if (!match) {
        return {
          ok: false,
          error: 'كود الطالب غير صحيح (الأكواد التجريبية: ARCH-101 إلى ARCH-105)',
        };
      }

      if (match.status === 'paused') {
        return {
          ok: false,
          error: 'هذا الحساب موقوف مؤقتاً من لوحة تحكم المدرب',
        };
      }

      const updatedStudent: StudentAccount = {
        ...match,
        name: name?.trim() || match.name,
        email: cleanEmail,
        phone: cleanPhone,
        lastActive: 'متصل الآن',
      };

      set({
        students: students.map((s) => (s.id === match.id ? updatedStudent : s)),
        currentStudentId: updatedStudent.id,
        studentName: updatedStudent.name,
        credits: updatedStudent.credits,
        maxCredits: updatedStudent.maxCredits,
        role: 'student',
      });
      get().showToast(`تم تسجيل الدخول بنجاح: ${updatedStudent.name}`, 'success');
      return { ok: true };
    },

    grantStudentCredits: (studentId, amount) => {
      set((state) => {
        const nextStudents = state.students.map((s) =>
          s.id === studentId
            ? {
                ...s,
                credits: s.credits + amount,
                maxCredits: Math.max(s.maxCredits, s.credits + amount),
              }
            : s
        );
        const activeMatch = nextStudents.find(
          (s) => s.id === state.currentStudentId
        );
        return {
          students: nextStudents,
          credits: activeMatch ? activeMatch.credits : state.credits,
          maxCredits: activeMatch ? activeMatch.maxCredits : state.maxCredits,
        };
      });
      get().showToast(`تمت إضافة ${amount} رصيد للطالب`, 'success');
    },

    toggleStudentStatus: (studentId) => {
      set((state) => ({
        students: state.students.map((s) =>
          s.id === studentId
            ? { ...s, status: s.status === 'active' ? 'paused' : 'active' }
            : s
        ),
      }));
    },

    publishToHomeBoard: ({ kind, title, category, description, promptText }) => {
      const { nodes, edges, studentName, role, sharedItems } = get();
      const newItem: SharedBoardItem = {
        id: `shared-${Date.now().toString(36)}`,
        kind,
        title: title.trim() || (kind === 'flow' ? 'مسار عمل جديد' : 'برومبت معماري'),
        category: category.trim() || 'Architecture',
        description:
          description.trim() ||
          (kind === 'flow'
            ? `مسار عمل متكامل (${nodes.length} عقدة)`
            : 'برومبت جاهز للاستخدام على اللوحة'),
        authorName: role === 'instructor' ? 'المدرب' : studentName,
        createdAt: 'الآن',
        promptText: kind === 'prompt' ? promptText?.trim() : undefined,
        nodes:
          kind === 'flow'
            ? nodes.map(
                (n) =>
                  ({
                    ...n,
                    selected: false,
                    position: { ...n.position },
                    data: { ...n.data },
                  } as AppNode)
              )
            : undefined,
        edges: kind === 'flow' ? edges.map((e) => ({ ...e })) : undefined,
      };

      const nextShared = [newItem, ...sharedItems];
      set({ sharedItems: nextShared });

      if (typeof window !== 'undefined') {
        try {
          window.localStorage.setItem(
            'archflow-shared-v1',
            JSON.stringify(nextShared)
          );
        } catch {
          // ignore storage errors
        }
      }

      get().showToast(
        `تمت مشاركة "${newItem.title}" على اللوحة الرئيسية للطلاب`,
        'success'
      );
    },

    removeSharedItem: (itemId) => {
      const nextShared = get().sharedItems.filter((item) => item.id !== itemId);
      set({ sharedItems: nextShared });
      if (typeof window !== 'undefined') {
        try {
          window.localStorage.setItem(
            'archflow-shared-v1',
            JSON.stringify(nextShared)
          );
        } catch {
          // ignore storage errors
        }
      }
    },

    useSharedItem: (item) => {
      if (item.kind === 'flow' && item.nodes && item.edges) {
        get().pushHistory();
        const clonedNodes = item.nodes.map(
          (n) =>
            ({
              ...n,
              position: { ...n.position },
              data: { ...n.data },
            } as AppNode)
        );
        const clonedEdges = item.edges.map((e) => ({ ...e }));
        set({
          projectTitle: item.title,
          nodes: clonedNodes,
          edges: clonedEdges,
          view: 'canvas',
        });
        get().showToast(`تم تحميل المسار "${item.title}"`, 'success');
        return;
      }

      if (item.kind === 'prompt' && item.promptText) {
        const nodes = get().nodes;
        const firstTextNode = nodes.find((n) => n.type === 'textNode');
        if (firstTextNode) {
          get().updateNodeData(firstTextNode.id, {
            text: item.promptText,
            activePresetId: undefined,
          });
        } else {
          const newId = get().addNode('textNode', { x: 180, y: 200 });
          if (newId) {
            get().updateNodeData(newId, { text: item.promptText });
          }
        }
        set({ view: 'canvas' });
        get().showToast(`تم إدراج البرومبت "${item.title}" في اللوحة`, 'success');
      }
    },

    loadTemplate: (template) => {
      if (get().isStructureLocked) {
        get().showToast('Structure is locked — unlock to load template', 'error');
        return;
      }
      get().pushHistory();
      const clonedNodes = template.nodes.map(
        (n) => ({ ...n, position: { ...n.position }, data: { ...n.data } } as AppNode)
      );
      const clonedEdges = template.edges.map((e) => ({ ...e }));
      set({
        projectTitle: template.title,
        nodes: clonedNodes,
        edges: clonedEdges,
      });
      triggerAutoSave();
      get().showToast(`Loaded template "${template.title}"`, 'success');
    },

    createNewSpace: (title) => {
      const { activeSpaceId, projectTitle, nodes, edges, spaces } = get();
      const syncedSpaces = spaces.map((s) =>
        s.id === activeSpaceId
          ? { ...s, title: projectTitle, nodes, edges, updatedAt: Date.now() }
          : s
      );
      const newId = `space-${Date.now().toString(36)}`;
      const newTitle = title?.trim() || `Untitled Space ${syncedSpaces.length + 1}`;
      const newSpace: SpaceRecord = {
        id: newId,
        title: newTitle,
        nodes: [
          {
            id: `text-${Date.now().toString(36)}`,
            type: 'textNode',
            position: { x: 180, y: 200 },
            data: {
              label: 'Text Prompt',
              text: '',
            },
          },
        ],
        edges: [],
        updatedAt: Date.now(),
      };
      set({
        spaces: [...syncedSpaces, newSpace],
        activeSpaceId: newId,
        projectTitle: newTitle,
        nodes: newSpace.nodes,
        edges: [],
        past: [],
        future: [],
      });
      get().showToast(`Created new space "${newTitle}"`, 'success');
    },

    switchSpace: (spaceId) => {
      const { activeSpaceId, projectTitle, nodes, edges, spaces } = get();
      if (spaceId === activeSpaceId) return;
      const syncedSpaces = spaces.map((s) =>
        s.id === activeSpaceId
          ? { ...s, title: projectTitle, nodes, edges, updatedAt: Date.now() }
          : s
      );
      const target = syncedSpaces.find((s) => s.id === spaceId);
      if (!target) return;
      set({
        spaces: syncedSpaces,
        activeSpaceId: target.id,
        projectTitle: target.title,
        nodes: target.nodes,
        edges: target.edges,
        past: [],
        future: [],
      });
      get().showToast(`Switched to "${target.title}"`, 'info');
    },

    fetchConfiguredProviders: async () => {
      try {
        const res = await fetch('/api/providers');
        if (!res.ok) return;
        const json = (await res.json()) as {
          ok?: boolean;
          providers?: { fal: boolean; runninghub: boolean; openrouter: boolean };
        };
        if (json.ok && json.providers) {
          set({ configuredProviders: json.providers });
        }
      } catch {
        // ignore network errors during provider check
      }
    },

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

      const prevNodes = get().nodes;
      const list = changes.toArray();
      let nextNodes = changes.applyTo(prevNodes);

      // If any groupNode moved, shift all its member nodes by the same delta
      const posChanges = changes.getByType('position');
      if (posChanges.length > 0) {
        const memberDeltas = new Map<string, { dx: number; dy: number }>();
        for (const pc of posChanges) {
          if (!pc.position) continue;
          const oldNode = prevNodes.find((n) => n.id === pc.id);
          if (oldNode?.type === 'groupNode') {
            const dx = pc.position.x - oldNode.position.x;
            const dy = pc.position.y - oldNode.position.y;
            if (dx !== 0 || dy !== 0) {
              for (const mid of oldNode.data.memberIds) {
                memberDeltas.set(mid, { dx, dy });
              }
            }
          }
        }
        if (memberDeltas.size > 0) {
          nextNodes = nextNodes.map((n) => {
            const d = memberDeltas.get(n.id);
            if (!d) return n;
            return {
              ...n,
              position: { x: n.position.x + d.dx, y: n.position.y + d.dy },
            } as AppNode;
          });
        }
      }

      set({ nodes: nextNodes });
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

      const isMultiImageTarget = connection.targetHandle === 'image-ref-in';
      const existingEdges = get().edges;

      if (isMultiImageTarget) {
        const currentIncoming = existingEdges.filter(
          (e) => e.target === connection.target && e.targetHandle === 'image-ref-in'
        );
        const isDuplicate = currentIncoming.some(
          (e) =>
            e.source === connection.source &&
            (e.sourceHandle ?? null) === (connection.sourceHandle ?? null)
        );
        if (isDuplicate) {
          return;
        }
        if (currentIncoming.length >= 10) {
          get().showToast('الحد الأقصى 10 صور مرجعية موصولة', 'error');
          return;
        }
      }

      // Replace existing connection on 1-to-1 handles, but allow multiple incoming wires on image-ref-in
      const existingFiltered = isMultiImageTarget
        ? existingEdges
        : existingEdges.filter(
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

    createGroup: ({ title, tint, memberIds }) => {
      if (get().isStructureLocked) {
        get().showToast('Structure is locked — unlock to create groups', 'error');
        return null;
      }

      const nodes = get().nodes;
      const members = nodes.filter(
        (n) => memberIds.includes(n.id) && n.type !== 'groupNode'
      );
      if (members.length === 0) {
        get().showToast('Select at least one node to group', 'error');
        return null;
      }

      get().pushHistory();

      const minX = Math.min(...members.map((n) => n.position.x));
      const minY = Math.min(...members.map((n) => n.position.y));
      const maxX = Math.max(
        ...members.map((n) => n.position.x + (n.measured?.width ?? 340))
      );
      const maxY = Math.max(
        ...members.map((n) => n.position.y + (n.measured?.height ?? 320))
      );

      const padX = 36;
      const padTop = 68;
      const padBottom = 36;

      const cleanTitle = title.trim() || 'Workflow Group';
      const id = `group-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`;

      const groupWidth = Math.max(360, maxX - minX + padX * 2);
      const groupHeight = Math.max(260, maxY - minY + padTop + padBottom);

      const groupNode: AppNode = {
        id,
        type: 'groupNode',
        position: { x: minX - padX, y: minY - padTop },
        zIndex: -1,
        selected: true,
        style: { width: groupWidth, height: groupHeight },
        data: {
          label: cleanTitle,
          title: cleanTitle,
          tint,
          memberIds: members.map((m) => m.id),
          width: groupWidth,
          height: groupHeight,
        },
      };

      set({
        nodes: [
          groupNode,
          ...nodes.map((n) => ({ ...n, selected: false } as AppNode)),
        ],
      });
      triggerAutoSave();
      get().showToast(`Created group "${cleanTitle}"`, 'success');
      return id;
    },

    renameGroup: (groupId, title, recordHistory = false) => {
      if (recordHistory) {
        get().pushHistory();
      }
      set({
        nodes: get().nodes.map((n) =>
          n.id === groupId && n.type === 'groupNode'
            ? ({
                ...n,
                data: { ...n.data, title, label: title },
              } as AppNode)
            : n
        ),
      });
      triggerAutoSave();
    },

    ungroupNodes: (groupId) => {
      if (get().isStructureLocked) {
        get().showToast('Structure is locked — cannot ungroup', 'error');
        return;
      }
      get().pushHistory();
      set({
        nodes: get().nodes.filter((n) => n.id !== groupId),
      });
      triggerAutoSave();
      get().showToast('Group frame removed (nodes kept)', 'info');
    },

    duplicateGroup: (groupId) => {
      if (get().isStructureLocked) {
        get().showToast('Structure is locked — unlock to duplicate group', 'error');
        return;
      }

      const { nodes, edges } = get();
      const groupNode = nodes.find(
        (n): n is Extract<AppNode, { type: 'groupNode' }> =>
          n.id === groupId && n.type === 'groupNode'
      );
      if (!groupNode) return;

      const memberSet = new Set(groupNode.data.memberIds);
      const members = nodes.filter((n) => memberSet.has(n.id));

      get().pushHistory();

      const suffix = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`;
      const idMap = new Map<string, string>();
      members.forEach((m) => idMap.set(m.id, `${m.id}-copy-${suffix}`));

      const groupHeight = Math.max(360, groupNode.data.height + 60);
      const offsetX = 40;
      let offsetY = groupHeight;

      for (let attempt = 0; attempt < 10; attempt++) {
        const cx1 = groupNode.position.x + offsetX;
        const cx2 = cx1 + groupNode.data.width;
        const cy1 = groupNode.position.y + offsetY;
        const cy2 = cy1 + groupNode.data.height;

        const overlaps = nodes.some((other) => {
          const ow =
            other.type === 'groupNode'
              ? other.data.width
              : (other.measured?.width ?? 340);
          const oh =
            other.type === 'groupNode'
              ? other.data.height
              : (other.measured?.height ?? 300);
          const ox1 = other.position.x;
          const oy1 = other.position.y;
          return cx1 < ox1 + ow && cx2 > ox1 && cy1 < oy1 + oh && cy2 > oy1;
        });

        if (!overlaps) break;
        offsetY += groupHeight;
      }

      const newTitle = `${groupNode.data.title} (Copy)`;
      const newGroupId = `group-copy-${suffix}`;

      const clonedGroup: AppNode = {
        ...groupNode,
        id: newGroupId,
        zIndex: -1,
        selected: true,
        style: { width: groupNode.data.width, height: groupNode.data.height },
        position: {
          x: groupNode.position.x + offsetX,
          y: groupNode.position.y + offsetY,
        },
        data: {
          ...groupNode.data,
          title: newTitle,
          label: newTitle,
          memberIds: members.map((m) => idMap.get(m.id)!),
        },
      };

      const clonedMembers: AppNode[] = members.map((m) => {
        const clonedData = { ...m.data };
        if ('status' in clonedData && clonedData.status === 'running') {
          clonedData.status = 'idle';
          clonedData.progress = 0;
        }
        return {
          ...m,
          id: idMap.get(m.id)!,
          selected: true,
          position: {
            x: m.position.x + offsetX,
            y: m.position.y + offsetY,
          },
          data: clonedData,
        } as AppNode;
      });

      const clonedEdges: Edge[] = edges
        .filter((e) => memberSet.has(e.source) && memberSet.has(e.target))
        .map((e, idx) => ({
          ...e,
          id: `e-group-copy-${suffix}-${idx}`,
          source: idMap.get(e.source)!,
          target: idMap.get(e.target)!,
          animated: false,
        }));

      const deselected = nodes.map((n) => ({ ...n, selected: false } as AppNode));

      set({
        nodes: [clonedGroup, ...deselected, ...clonedMembers],
        edges: [...edges, ...clonedEdges],
      });
      triggerAutoSave();
      get().showToast(`Duplicated group "${newTitle}"`, 'success');
    },

    deleteNode: (nodeId) => {
      if (get().isStructureLocked) {
        get().showToast('Structure is locked — cannot delete nodes', 'error');
        return;
      }
      get().pushHistory();
      set({
        nodes: get()
          .nodes.filter((n) => n.id !== nodeId)
          .map((n) =>
            n.type === 'groupNode' && n.data.memberIds.includes(nodeId)
              ? ({
                  ...n,
                  data: {
                    ...n.data,
                    memberIds: n.data.memberIds.filter((id) => id !== nodeId),
                  },
                } as AppNode)
              : n
          ),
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
      if (sourceNode.type === 'listNode') {
        const idx = sourceNode.data.activeIndex ?? 0;
        const item = sourceNode.data.items[idx] ?? sourceNode.data.items[0];
        return item?.trim() || null;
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
        upstreamImage =
          get().getUpstreamImage(nodeId, 'image-in') ||
          ((node.data as { localImageUrl?: string | null }).localImageUrl ?? null);
        if (!upstreamImage) {
          get().showToast('Connect an Image source to Image Upscaler first', 'error');
          return;
        }
      }

      // Deduct credits (only charge student record when role === 'student')
      const isStudentRole = get().role === 'student';
      set((state) => {
        const nextCredits = isStudentRole
          ? state.credits - creditCost
          : state.credits;
        const actionLabel =
          node.type === 'imageGeneratorNode'
            ? `Image Generator (${node.data.model})`
            : node.type === 'imageUpscalerNode'
            ? `Image Upscaler (${node.data.scale})`
            : 'Prompt Enhancer';

        const newLog: ActivityLogEntry = {
          id: `act-${Date.now().toString(36)}`,
          studentName: isStudentRole ? state.studentName : 'المدرب',
          action: actionLabel,
          creditsUsed: isStudentRole ? creditCost : 0,
          timestamp: 'الآن',
        };

        return {
          credits: nextCredits,
          students: isStudentRole
            ? state.students.map((s) =>
                s.id === state.currentStudentId
                  ? {
                      ...s,
                      credits: nextCredits,
                      runsCount: s.runsCount + 1,
                      lastActive: 'الآن',
                      currentProject: state.projectTitle,
                    }
                  : s
              )
            : state.students,
          activityLog: [newLog, ...state.activityLog].slice(0, 20),
          edges: state.edges.map((e) =>
            e.target === nodeId || e.source === nodeId
              ? { ...e, animated: true }
              : e
          ),
        };
      });

      get().updateNodeData(nodeId, {
        status: 'running',
        progress: 8,
        errorMessage: null,
      });

      let currentPct = 8;
      const progressTimer = setInterval(() => {
        currentPct = Math.min(88, currentPct + 6);
        set({
          nodes: get().nodes.map((n) =>
            n.id === nodeId
              ? ({ ...n, data: { ...n.data, progress: currentPct } } as AppNode)
              : n
          ),
        });
      }, 120);

      try {
        const { apiSettings } = get();
        const apiHeaders: Record<string, string> = {
          'Content-Type': 'application/json',
        };
        if (apiSettings.runninghubKey.trim()) {
          apiHeaders['x-runninghub-key'] = apiSettings.runninghubKey.trim();
        }
        if (apiSettings.runninghubBaseUrl.trim()) {
          apiHeaders['x-runninghub-base-url'] =
            apiSettings.runninghubBaseUrl.trim();
        }
        if (apiSettings.falKey.trim()) {
          apiHeaders['x-fal-key'] = apiSettings.falKey.trim();
        }
        if (apiSettings.openrouterKey.trim()) {
          apiHeaders['x-openrouter-key'] = apiSettings.openrouterKey.trim();
        }

        if (node.type === 'promptEnhancerNode') {
          const res = await fetch('/api/prompt', {
            method: 'POST',
            headers: apiHeaders,
            body: JSON.stringify({
              prompt: upstreamText,
              provider: node.data.provider ?? 'mock',
              model: node.data.model ?? 'openai/gpt-4o-mini',
            }),
          });
          const json = (await res.json()) as {
            ok: boolean;
            enhancedText?: string;
            fallbackReason?: string;
            error?: string;
          };

          if (!res.ok || !json.ok || !json.enhancedText) {
            throw new Error(json.error || 'Prompt enhancement failed');
          }

          if (json.fallbackReason) {
            get().showToast(json.fallbackReason, 'info');
          }

          get().updateNodeData(nodeId, {
            enhancedText: json.enhancedText,
            status: 'completed',
            progress: 100,
            errorMessage: null,
          });
        } else if (node.type === 'imageGeneratorNode') {
          const res = await fetch('/api/generate', {
            method: 'POST',
            headers: apiHeaders,
            body: JSON.stringify({
              prompt: upstreamText ?? '',
              provider: node.data.provider ?? 'mock',
              model: node.data.model,
              aspectRatio: node.data.aspectRatio,
              referenceImageUrl: upstreamImage,
              workflowId:
                node.data.workflowId?.trim() ||
                apiSettings.runninghubDefaultWorkflowId.trim() ||
                undefined,
            }),
          });
          const json = (await res.json()) as {
            ok: boolean;
            imageUrl?: string;
            fallbackReason?: string;
            error?: string;
          };

          if (!res.ok || !json.ok || !json.imageUrl) {
            throw new Error(json.error || 'Image generation failed');
          }

          if (json.fallbackReason) {
            get().showToast(json.fallbackReason, 'info');
          }

          get().updateNodeData(nodeId, {
            outputUrl: json.imageUrl,
            status: 'completed',
            progress: 100,
            errorMessage: null,
          });
        } else if (node.type === 'imageUpscalerNode') {
          const res = await fetch('/api/upscale', {
            method: 'POST',
            headers: apiHeaders,
            body: JSON.stringify({
              imageUrl: upstreamImage,
              provider: node.data.provider ?? 'mock',
              scale: node.data.scale,
              creativity: node.data.creativity,
              prompt: node.data.prompt ?? undefined,
              structureStrength: node.data.structureStrength,
              seed: node.data.seedLocked ? node.data.seed ?? undefined : undefined,
              workflowId:
                node.data.workflowId?.trim() ||
                apiSettings.runninghubDefaultWorkflowId.trim() ||
                undefined,
            }),
          });
          const json = (await res.json()) as {
            ok: boolean;
            imageUrl?: string;
            fallbackReason?: string;
            error?: string;
          };

          if (!res.ok || !json.ok || !json.imageUrl) {
            throw new Error(json.error || 'Image upscaling failed');
          }

          if (json.fallbackReason) {
            get().showToast(json.fallbackReason, 'info');
          }

          get().updateNodeData(nodeId, {
            outputUrl: json.imageUrl,
            status: 'completed',
            progress: 100,
            errorMessage: null,
          });
        }
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Execution failed';
        if (isStudentRole) {
          set((state) => {
            const refunded = state.credits + creditCost;
            return {
              credits: refunded,
              students: state.students.map((s) =>
                s.id === state.currentStudentId
                  ? {
                      ...s,
                      credits: refunded,
                      runsCount: Math.max(0, s.runsCount - 1),
                    }
                  : s
              ),
            };
          });
        }
        get().updateNodeData(nodeId, {
          status: 'error',
          progress: 0,
          errorMessage: msg,
        });
        get().showToast(msg, 'error');
      } finally {
        clearInterval(progressTimer);
        set((state) => ({
          edges: state.edges.map((e) =>
            e.target === nodeId || e.source === nodeId
              ? { ...e, animated: false }
              : e
          ),
        }));
        triggerAutoSave();
      }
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

        let failedCount = 0;
        for (const node of ordered) {
          await get().runNode(node.id);
          const latest = get().nodes.find((n) => n.id === node.id);
          if (
            latest &&
            'status' in latest.data &&
            latest.data.status === 'error'
          ) {
            failedCount++;
          }
        }

        if (failedCount > 0) {
          get().showToast(
            `انتهى التشغيل مع ${failedCount} عقدة فاشلة`,
            'error'
          );
        } else if (ordered.length > 0) {
          get().showToast('Workflow execution complete', 'success');
        }
      } finally {
        set({ isRunningAll: false });
      }
    },
  };
});
