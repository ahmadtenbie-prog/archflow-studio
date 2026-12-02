'use client';

import dynamic from 'next/dynamic';

const WorkflowCanvas = dynamic(
  () => import('./WorkflowCanvas').then((mod) => mod.WorkflowCanvas),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-screen w-screen items-center justify-center bg-[#0F0F11] text-xs font-medium text-zinc-500">
        Loading ArchFlow Studio Canvas...
      </div>
    ),
  }
);

export function WorkflowCanvasClient() {
  return <WorkflowCanvas />;
}
