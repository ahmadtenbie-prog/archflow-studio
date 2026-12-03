'use client';

import React, { useEffect } from 'react';
import { useWorkflowStore } from '@/store/workflowStore';
import { HomeDashboard } from './HomeDashboard';
import { WorkflowCanvas } from './WorkflowCanvas';

export function AppShell() {
  const view = useWorkflowStore((s) => s.view);
  const setTheme = useWorkflowStore((s) => s.setTheme);
  const fetchConfiguredProviders = useWorkflowStore(
    (s) => s.fetchConfiguredProviders
  );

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

  return view === 'home' ? <HomeDashboard /> : <WorkflowCanvas />;
}
