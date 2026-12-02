'use client';

import React, { useState } from 'react';
import {
  BaseEdge,
  EdgeLabelRenderer,
  getBezierPath,
  type EdgeProps,
} from '@xyflow/react';
import { X } from 'lucide-react';
import { useWorkflowStore } from '@/store/workflowStore';

export function WorkflowEdge({
  id,
  sourceX,
  sourceY,
  targetX,
  targetY,
  sourcePosition,
  targetPosition,
  style = {},
  markerEnd,
  selected,
}: EdgeProps) {
  const [isHovered, setIsHovered] = useState(false);
  const deleteEdge = useWorkflowStore((s) => s.deleteEdge);
  const isStructureLocked = useWorkflowStore((s) => s.isStructureLocked);

  const [edgePath, labelX, labelY] = getBezierPath({
    sourceX,
    sourceY,
    sourcePosition,
    targetX,
    targetY,
    targetPosition,
  });

  const activeStroke =
    isHovered || selected
      ? 'var(--af-accent)'
      : (style.stroke as string) ?? '#3b82f6';

  return (
    <g
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
    >
      {/* Invisible wide hit-area for effortless hovering */}
      <path
        d={edgePath}
        fill="none"
        stroke="transparent"
        strokeWidth={20}
        className="react-flow__edge-interaction cursor-pointer"
      />

      <BaseEdge
        path={edgePath}
        markerEnd={markerEnd}
        style={{
          ...style,
          stroke: activeStroke,
          strokeWidth: isHovered || selected ? 3 : 2,
          filter:
            isHovered || selected
              ? 'drop-shadow(0 0 6px rgba(249, 115, 22, 0.45))'
              : undefined,
        }}
      />

      {isHovered && !isStructureLocked && (
        <EdgeLabelRenderer>
          <div
            style={{
              position: 'absolute',
              transform: `translate(-50%, -50%) translate(${labelX}px, ${labelY}px)`,
              pointerEvents: 'all',
            }}
            onMouseEnter={() => setIsHovered(true)}
            onMouseLeave={() => setIsHovered(false)}
            className="nodrag nopan z-40"
          >
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                deleteEdge(id);
              }}
              title="Delete connection (or Alt+Click)"
              aria-label="Delete connection"
              className="w-5 h-5 rounded-full bg-[var(--af-surface)] border border-[var(--af-accent)] text-[var(--af-accent)] hover:bg-[var(--af-accent)] hover:text-[var(--af-accent-contrast)] shadow-lg flex items-center justify-center transition-all cursor-pointer"
            >
              <X className="w-3 h-3 stroke-[2.5]" />
            </button>
          </div>
        </EdgeLabelRenderer>
      )}
    </g>
  );
}
