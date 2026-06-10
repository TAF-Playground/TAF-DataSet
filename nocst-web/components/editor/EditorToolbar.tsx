'use client';

import Link from 'next/link';
import { ArrowLeft, Check, CircleDashed, Database, Network, Rocket, Table2, TriangleAlert } from 'lucide-react';
import type { OntologySchema } from '@/lib/types/ontology';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/primitives';
import { useEditorStore, type SaveStatus } from '@/lib/store/editor';

function SaveIndicator({ status }: { status: SaveStatus }) {
  const map: Record<SaveStatus, { icon: React.ReactNode; text: string; className: string }> = {
    idle: { icon: <CircleDashed className="h-3.5 w-3.5" />, text: '已就绪', className: 'text-zinc-500' },
    saving: { icon: <CircleDashed className="h-3.5 w-3.5 animate-spin" />, text: '保存中…', className: 'text-amber-400' },
    saved: { icon: <Check className="h-3.5 w-3.5" />, text: '已保存', className: 'text-emerald-400' },
    error: { icon: <TriangleAlert className="h-3.5 w-3.5" />, text: '保存失败', className: 'text-red-400' },
  };
  const { icon, text, className } = map[status];
  return (
    <span className={cn('inline-flex items-center gap-1.5 text-xs', className)}>
      {icon}
      {text}
    </span>
  );
}

export function EditorToolbar({ schema }: { schema: OntologySchema }) {
  const view = useEditorStore((s) => s.view);
  const setView = useEditorStore((s) => s.setView);
  const saveStatus = useEditorStore((s) => s.saveStatus);

  return (
    <header className="flex h-14 shrink-0 items-center gap-4 border-b border-zinc-800 bg-zinc-950 px-4">
      <Link
        href="/ontologies"
        className="flex items-center gap-1.5 text-sm text-zinc-400 transition-colors hover:text-white"
      >
        <ArrowLeft className="h-4 w-4" />
        本体列表
      </Link>
      <div className="h-5 w-px bg-zinc-800" />
      <div className="min-w-0">
        <h1 className="truncate text-sm font-semibold text-white">{schema.ontology.name}</h1>
      </div>

      <div className="ml-2 flex items-center rounded-lg border border-zinc-800 bg-zinc-900 p-0.5">
        <button
          onClick={() => setView('schema')}
          className={cn(
            'flex items-center gap-1.5 rounded-md px-3 py-1 text-xs font-medium transition-colors',
            view === 'schema' ? 'bg-zinc-800 text-white' : 'text-zinc-400 hover:text-white',
          )}
        >
          <Network className="h-3.5 w-3.5" /> 建模
        </button>
        <button
          onClick={() => setView('data')}
          className={cn(
            'flex items-center gap-1.5 rounded-md px-3 py-1 text-xs font-medium transition-colors',
            view === 'data' ? 'bg-zinc-800 text-white' : 'text-zinc-400 hover:text-white',
          )}
        >
          <Table2 className="h-3.5 w-3.5" /> 实例
        </button>
        <button
          onClick={() => setView('database')}
          className={cn(
            'flex items-center gap-1.5 rounded-md px-3 py-1 text-xs font-medium transition-colors',
            view === 'database' ? 'bg-zinc-800 text-white' : 'text-zinc-400 hover:text-white',
          )}
        >
          <Database className="h-3.5 w-3.5" /> 数据库
        </button>
      </div>

      <div className="ml-auto flex items-center gap-4">
        <SaveIndicator status={saveStatus} />
        <Button variant="primary" size="sm" disabled title="发布功能将在后续阶段开放">
          <Rocket className="h-3.5 w-3.5" /> 发布
        </Button>
      </div>
    </header>
  );
}
