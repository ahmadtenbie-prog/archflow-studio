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
  left?: string;
  /** "orb" renders a 28px circular port outside the card with a type icon */
  variant?: 'dot' | 'orb';
  icon?: React.ReactNode;
}

export function TypedHandle({
  id,
  type,
  portType,
  position = type === 'target' ? Position.Left : Position.Right,
  label,
  top = '50%',
  left = '50%',
  variant = 'dot',
  icon,
}: TypedHandleProps) {
  const color = PORT_COLORS[portType];
  const typeLabel = PORT_LABELS[portType];
  const isLeft = position === Position.Left;
  const isTop = position === Position.Top;
  const isBottom = position === Position.Bottom;
  const isVertical = isTop || isBottom;

  if (variant === 'orb') {
    return (
      <div
        style={isVertical ? { left } : { top }}
        className={`group/handle absolute pointer-events-none z-20 ${
          isTop
            ? '-top-4 -translate-y-full -translate-x-1/2'
            : isBottom
            ? '-bottom-4 translate-y-full -translate-x-1/2'
            : isLeft
            ? '-left-4 -translate-x-full -translate-y-1/2'
            : '-right-4 translate-x-full -translate-y-1/2'
        }`}
      >
        <Handle
          id={id}
          type={type}
          position={position}
          title={`${label ?? typeLabel} (${typeLabel})`}
          aria-label={`${label ?? typeLabel} (${typeLabel})`}
          className="!flex items-center justify-center"
          style={{
            position: 'relative',
            top: 'auto',
            bottom: 'auto',
            left: 'auto',
            right: 'auto',
            transform: 'none',
            width: 28,
            height: 28,
            borderRadius: 9999,
            backgroundColor: 'var(--af-node-bg)',
            border: `1.5px solid ${color}`,
            color,
            boxShadow: `0 0 0 3px ${color}1f, 0 4px 12px rgba(0,0,0,0.25)`,
            pointerEvents: 'auto',
          }}
        >
          <span className="pointer-events-none flex items-center justify-center">{icon}</span>
        </Handle>
        {label && (
          <span
            className={`pointer-events-none absolute px-1.5 py-0.5 text-[10px] font-medium rounded-md bg-[var(--af-node-chrome)] border border-[var(--af-border)] text-[var(--af-text-muted)] whitespace-nowrap opacity-0 group-hover/handle:opacity-100 transition-opacity ${
              isTop
                ? 'bottom-9 left-1/2 -translate-x-1/2'
                : isBottom
                ? 'top-9 left-1/2 -translate-x-1/2'
                : isLeft
                ? 'top-1/2 -translate-y-1/2 right-9'
                : 'top-1/2 -translate-y-1/2 left-9'
            }`}
          >
            {label}
          </span>
        )}
      </div>
    );
  }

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
