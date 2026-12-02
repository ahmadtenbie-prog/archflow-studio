'use client';

import React from 'react';
import { Handle, Position } from '@xyflow/react';
import { PORT_COLORS, PORT_LABELS } from '@/lib/constants';
import type { PortType } from '@/types/workflow';

interface TypedHandleProps {
  id: string;
  type: 'source' | 'target';
  portType: PortType;
  position?: Position;
  label?: string;
  top?: string;
}

export function TypedHandle({
  id,
  type,
  portType,
  position = type === 'target' ? Position.Left : Position.Right,
  label,
  top = '50%',
}: TypedHandleProps) {
  const color = PORT_COLORS[portType];
  const typeLabel = PORT_LABELS[portType];
  const isLeft = position === Position.Left;

  return (
    <div
      style={{ top }}
      className={`absolute -translate-y-1/2 pointer-events-none z-20 ${
        isLeft ? '-left-[7px]' : '-right-[7px]'
      }`}
    >
      <Handle
        id={id}
        type={type}
        position={position}
        title={`${label ?? typeLabel} (${typeLabel})`}
        style={{
          position: 'relative',
          top: 'auto',
          left: 'auto',
          right: 'auto',
          transform: 'none',
          width: 13,
          height: 13,
          backgroundColor: color,
          border: '2.5px solid var(--af-surface)',
          boxShadow: `0 0 0 1px ${color}66`,
          pointerEvents: 'auto',
        }}
      />
      {label && (
        <span
          className={`absolute top-1/2 -translate-y-1/2 px-1.5 py-0.5 text-[9px] font-semibold tracking-wider uppercase rounded bg-[var(--af-surface)] border border-[var(--af-border)] text-[var(--af-text-muted)] whitespace-nowrap shadow-sm ${
            isLeft ? 'right-4' : 'left-4'
          }`}
        >
          {label}
        </span>
      )}
    </div>
  );
}
