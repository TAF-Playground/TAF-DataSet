'use client';

import { memo } from 'react';
import { BaseEdge, EdgeLabelRenderer, type EdgeProps } from '@xyflow/react';

export interface RelationEdgeData {
  label: string;
  selected: boolean;
  /** Index of this edge among parallel edges sharing the same node pair. */
  parallelIndex: number;
  /** Total number of parallel edges sharing the same node pair. */
  parallelCount: number;
  [key: string]: unknown;
}

// Spacing (in canvas units) between parallel relations connecting the same pair.
const PARALLEL_GAP = 64;

function RelationEdgeImpl({
  id,
  sourceX,
  sourceY,
  targetX,
  targetY,
  markerEnd,
  data,
}: EdgeProps) {
  const { label, selected, parallelIndex, parallelCount } = (data ??
    {}) as RelationEdgeData;

  const stroke = selected ? '#22d3ee' : '#52525b';
  const strokeWidth = selected ? 2 : 1.5;

  // Self-relation: draw a small loop above the node.
  if (sourceX === targetX && sourceY === targetY) {
    const r = 30 + (parallelIndex ?? 0) * 16;
    const path = `M ${sourceX},${sourceY} C ${sourceX - r},${sourceY - r * 1.6} ${
      sourceX + r
    },${sourceY - r * 1.6} ${targetX},${targetY}`;
    return (
      <>
        <BaseEdge id={id} path={path} markerEnd={markerEnd} style={{ stroke, strokeWidth }} />
        <EdgeLabelRenderer>
          <Label x={sourceX} y={sourceY - r * 1.25} text={label} selected={selected} />
        </EdgeLabelRenderer>
      </>
    );
  }

  const count = parallelCount ?? 1;
  const index = parallelIndex ?? 0;
  const offset = count > 1 ? (index - (count - 1) / 2) * PARALLEL_GAP : 0;

  // Perpendicular unit normal to the straight source→target line.
  const dx = targetX - sourceX;
  const dy = targetY - sourceY;
  const len = Math.hypot(dx, dy) || 1;
  const nx = -dy / len;
  const ny = dx / len;

  // Quadratic control point pushed along the normal → fans parallels apart.
  const cx = (sourceX + targetX) / 2 + nx * offset;
  const cy = (sourceY + targetY) / 2 + ny * offset;
  const path = `M ${sourceX},${sourceY} Q ${cx},${cy} ${targetX},${targetY}`;

  // Label sits at the curve's apex (the control point) so parallel labels are
  // spread the full gap apart instead of bunching near the midpoint.
  const labelX = cx;
  const labelY = cy;

  return (
    <>
      <BaseEdge id={id} path={path} markerEnd={markerEnd} style={{ stroke, strokeWidth }} />
      <EdgeLabelRenderer>
        <Label x={labelX} y={labelY} text={label} selected={selected} />
      </EdgeLabelRenderer>
    </>
  );
}

function Label({
  x,
  y,
  text,
  selected,
}: {
  x: number;
  y: number;
  text: string;
  selected: boolean;
}) {
  return (
    <div
      className="nodrag nopan pointer-events-none absolute rounded border px-1.5 py-0.5 text-[11px] leading-none"
      style={{
        transform: `translate(-50%, -50%) translate(${x}px, ${y}px)`,
        background: '#18181b',
        borderColor: selected ? '#22d3ee' : '#3f3f46',
        color: selected ? '#a5f3fc' : '#d4d4d8',
      }}
    >
      {text}
    </div>
  );
}

export const RelationEdge = memo(RelationEdgeImpl);
