'use client';

import { useState } from 'react';
import { Boxes, Plus, Search, Spline } from 'lucide-react';
import type { OntologySchema } from '@/lib/types/ontology';
import { cn } from '@/lib/utils';
import { Button, Input } from '@/components/ui/primitives';
import { useCreateEntityType } from '@/lib/hooks/ontology';
import { useEditorStore } from '@/lib/store/editor';

export function LeftRail({ schema }: { schema: OntologySchema }) {
  const [query, setQuery] = useState('');
  const selection = useEditorStore((s) => s.selection);
  const select = useEditorStore((s) => s.select);
  const setSaveStatus = useEditorStore((s) => s.setSaveStatus);
  const createEntityType = useCreateEntityType(schema.ontology.id);

  const q = query.trim().toLowerCase();
  const entityTypes = schema.entityTypes.filter(
    (e) => !q || e.label.toLowerCase().includes(q) || e.key.toLowerCase().includes(q),
  );
  const relationTypes = schema.relationTypes.filter(
    (r) => !q || r.label.toLowerCase().includes(q) || r.key.toLowerCase().includes(q),
  );
  const typeLabel = (id: string) => schema.entityTypes.find((e) => e.id === id)?.label ?? '?';

  const addEntityType = () => {
    setSaveStatus('saving');
    createEntityType.mutate(
      { label: `实体${schema.entityTypes.length + 1}` },
      {
        onSuccess: (created) => {
          setSaveStatus('saved');
          select({ kind: 'entityType', id: created.id });
        },
        onError: () => setSaveStatus('error'),
      },
    );
  };

  return (
    <aside className="flex w-64 shrink-0 flex-col border-r border-zinc-800 bg-zinc-950">
      <div className="border-b border-zinc-800 p-3">
        <div className="relative">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-zinc-500" />
          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="搜索类型…"
            className="h-8 pl-8 text-xs"
          />
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-2">
        <div className="mb-1 flex items-center justify-between px-2 py-1">
          <span className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-zinc-400">
            <Boxes className="h-3.5 w-3.5" /> 实体类型 ({entityTypes.length})
          </span>
          <button
            onClick={addEntityType}
            className="rounded p-1 text-zinc-400 hover:bg-zinc-800 hover:text-white"
            aria-label="添加实体类型"
          >
            <Plus className="h-3.5 w-3.5" />
          </button>
        </div>
        <ul className="mb-3 space-y-0.5">
          {entityTypes.map((e) => (
            <li key={e.id}>
              <button
                onClick={() => select({ kind: 'entityType', id: e.id })}
                className={cn(
                  'flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-sm transition-colors',
                  selection?.kind === 'entityType' && selection.id === e.id
                    ? 'bg-zinc-800 text-white'
                    : 'text-zinc-300 hover:bg-zinc-900',
                )}
              >
                <span className="h-2 w-2 shrink-0 rounded-full" style={{ backgroundColor: e.color }} />
                <span className="truncate">{e.label}</span>
                <span className="ml-auto text-[10px] text-zinc-600">{e.attributes.length}</span>
              </button>
            </li>
          ))}
          {entityTypes.length === 0 ? (
            <li className="px-2 py-2 text-xs text-zinc-600">无实体类型</li>
          ) : null}
        </ul>

        <div className="mb-1 px-2 py-1">
          <span className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-zinc-400">
            <Spline className="h-3.5 w-3.5" /> 关系类型 ({relationTypes.length})
          </span>
        </div>
        <ul className="space-y-0.5">
          {relationTypes.map((r) => (
            <li key={r.id}>
              <button
                onClick={() => select({ kind: 'relationType', id: r.id })}
                className={cn(
                  'flex w-full flex-col items-start gap-0.5 rounded-md px-2 py-1.5 text-left transition-colors',
                  selection?.kind === 'relationType' && selection.id === r.id
                    ? 'bg-zinc-800 text-white'
                    : 'text-zinc-300 hover:bg-zinc-900',
                )}
              >
                <span className="truncate text-sm">{r.label}</span>
                <span className="truncate text-[10px] text-zinc-600">
                  {typeLabel(r.sourceTypeId)} → {typeLabel(r.targetTypeId)}
                </span>
              </button>
            </li>
          ))}
          {relationTypes.length === 0 ? (
            <li className="px-2 py-2 text-xs text-zinc-600">在画布拖拽连线以创建关系</li>
          ) : null}
        </ul>
      </div>

      <div className="border-t border-zinc-800 p-2">
        <Button variant="secondary" size="sm" className="w-full" onClick={addEntityType}>
          <Plus className="h-3.5 w-3.5" /> 新建实体类型
        </Button>
      </div>
    </aside>
  );
}
