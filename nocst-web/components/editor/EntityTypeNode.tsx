'use client';

import { Handle, Position, type NodeProps, type Node } from '@xyflow/react';
import type { EntityType } from '@/lib/types/ontology';

export type EntityTypeNodeData = {
  entityType: EntityType;
  selected: boolean;
};

export type EntityTypeFlowNode = Node<EntityTypeNodeData, 'entityType'>;

export function EntityTypeNode({ data }: NodeProps<EntityTypeFlowNode>) {
  const { entityType, selected } = data;
  return (
    <div
      className="min-w-[180px] rounded-lg border bg-zinc-900 shadow-lg transition-colors"
      style={{ borderColor: selected ? entityType.color : '#3f3f46' }}
    >
      <Handle type="target" position={Position.Left} className="!h-2 !w-2 !border-zinc-500 !bg-zinc-700" />
      <Handle type="source" position={Position.Right} className="!h-2 !w-2 !border-zinc-500 !bg-zinc-700" />
      <div
        className="flex items-center gap-2 rounded-t-lg px-3 py-2"
        style={{ backgroundColor: `${entityType.color}22` }}
      >
        <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ backgroundColor: entityType.color }} />
        <span className="truncate text-sm font-semibold text-white">{entityType.label}</span>
        <span className="ml-auto font-mono text-[10px] text-zinc-500">{entityType.key}</span>
      </div>
      <div className="px-3 py-2">
        {entityType.attributes.length === 0 ? (
          <p className="text-[11px] italic text-zinc-600">暂无属性</p>
        ) : (
          <ul className="space-y-1">
            {entityType.attributes.slice(0, 6).map((attr) => (
              <li key={attr.id} className="flex items-center justify-between gap-2 text-[11px]">
                <span className="truncate text-zinc-300">
                  {attr.label}
                  {attr.required ? <span className="text-red-400"> *</span> : null}
                </span>
                <span className="font-mono text-zinc-600">{attr.datatype}</span>
              </li>
            ))}
            {entityType.attributes.length > 6 ? (
              <li className="text-[11px] text-zinc-600">+{entityType.attributes.length - 6} 更多…</li>
            ) : null}
          </ul>
        )}
      </div>
    </div>
  );
}
