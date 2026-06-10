'use client';

import { useState } from 'react';
import { Database, KeyRound, Link2, Loader2, RefreshCw, Save, Send, Sparkles } from 'lucide-react';
import type { OntologySchema, TableDef } from '@/lib/types/ontology';
import { Badge, Button, Spinner } from '@/components/ui/primitives';
import {
  useDatabaseSchema,
  useGenerateDatabaseSchema,
  useSaveDatabaseSchema,
  useSubmitDatabaseSchema,
} from '@/lib/hooks/ontology';

function TableCard({ table }: { table: TableDef }) {
  const fkByColumn = new Map(table.foreignKeys.map((fk) => [fk.column, fk]));
  return (
    <div className="rounded-lg border border-zinc-800 bg-zinc-900/50">
      <div className="flex items-center gap-2 border-b border-zinc-800 px-3 py-2">
        <Database className="h-3.5 w-3.5 text-zinc-400" />
        <span className="font-mono text-sm font-semibold text-white">{table.name}</span>
        {!table.entityTypeId ? <Badge>关联表</Badge> : null}
        {table.comment ? <span className="ml-auto truncate text-xs text-zinc-500">{table.comment}</span> : null}
      </div>
      <ul className="divide-y divide-zinc-900">
        {table.columns.map((col) => {
          const fk = fkByColumn.get(col.name);
          return (
            <li key={col.name} className="flex items-center gap-2 px-3 py-1.5 text-xs">
              {col.primaryKey ? (
                <KeyRound className="h-3 w-3 shrink-0 text-amber-400" />
              ) : fk ? (
                <Link2 className="h-3 w-3 shrink-0 text-cyan-400" />
              ) : (
                <span className="h-3 w-3 shrink-0" />
              )}
              <span className="font-mono text-zinc-200">{col.name}</span>
              <span className="font-mono text-zinc-500">{col.type}</span>
              {!col.nullable ? <span className="text-[10px] text-zinc-600">NOT NULL</span> : null}
              {fk ? (
                <span className="ml-auto truncate text-[10px] text-cyan-300/80">
                  {fk.predicate ? `「${fk.predicate}」→ ` : '→ '}
                  {fk.referencesTable}
                </span>
              ) : null}
            </li>
          );
        })}
      </ul>
    </div>
  );
}

export function DatabaseSchemaView({ schema }: { schema: OntologySchema }) {
  const ontologyId = schema.ontology.id;
  const { data: dbSchema, isLoading } = useDatabaseSchema(ontologyId);
  const generate = useGenerateDatabaseSchema(ontologyId);
  const save = useSaveDatabaseSchema(ontologyId);
  const submit = useSubmitDatabaseSchema(ontologyId);

  const [sql, setSql] = useState('');
  const [syncedAt, setSyncedAt] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const hasEntityTypes = schema.entityTypes.length > 0;

  // Sync the editable SQL buffer when a newer schema arrives (render-phase, no effect).
  if (dbSchema && dbSchema.updatedAt !== syncedAt) {
    setSyncedAt(dbSchema.updatedAt);
    setSql(dbSchema.sql);
  }

  const runGenerate = () => {
    setError(null);
    generate.mutate(undefined, {
      onError: (e) => setError(e instanceof Error ? e.message : '生成失败'),
    });
  };

  if (isLoading) {
    return (
      <div className="flex h-full items-center justify-center bg-zinc-950">
        <Spinner className="h-5 w-5" />
      </div>
    );
  }

  if (!dbSchema) {
    return (
      <div className="flex h-full flex-col items-center justify-center gap-4 bg-zinc-950 p-8 text-center">
        <div className="flex h-14 w-14 items-center justify-center rounded-xl border border-zinc-800 bg-zinc-900">
          <Database className="h-6 w-6 text-zinc-400" />
        </div>
        <div>
          <h3 className="text-base font-semibold text-white">生成底层数据库 Schema</h3>
          <p className="mx-auto mt-1 max-w-md text-sm text-zinc-400">
            本体是对客观世界的概念建模，数据库是其物理落地层。AI 将依据实体、属性与语义关系
            （如「人 拥有 钱」）自动推导出表结构、字段与外键。
          </p>
        </div>
        <Button variant="primary" onClick={runGenerate} disabled={!hasEntityTypes || generate.isPending}>
          {generate.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
          AI 生成数据库 Schema
        </Button>
        {!hasEntityTypes ? (
          <p className="text-xs text-zinc-600">请先在「建模」视图创建至少一个实体类型。</p>
        ) : null}
        {error ? <p className="text-xs text-red-400">{error}</p> : null}
      </div>
    );
  }

  return (
    <div className="flex h-full flex-col bg-zinc-950">
      <div className="flex flex-wrap items-center gap-3 border-b border-zinc-800 px-4 py-3">
        <div className="flex items-center gap-2">
          <Database className="h-4 w-4 text-zinc-400" />
          <span className="text-sm font-semibold text-white">数据库 Schema</span>
          <Badge>{dbSchema.dialect}</Badge>
          <Badge
            className={
              dbSchema.status === 'submitted'
                ? 'border-emerald-900/60 bg-emerald-950/40 text-emerald-300'
                : 'border-amber-900/60 bg-amber-950/40 text-amber-300'
            }
          >
            {dbSchema.status === 'submitted' ? '已提交' : '草稿'}
          </Badge>
          <span className="text-xs text-zinc-600">
            生成于 {new Date(dbSchema.generatedAt).toLocaleString()}
          </span>
        </div>
        <div className="ml-auto flex items-center gap-2">
          <Button size="sm" variant="secondary" onClick={runGenerate} disabled={generate.isPending}>
            {generate.isPending ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <RefreshCw className="h-3.5 w-3.5" />}
            重新生成
          </Button>
          <Button
            size="sm"
            variant="secondary"
            onClick={() =>
              save.mutate(
                { sql },
                { onError: (e) => setError(e instanceof Error ? e.message : '保存失败') },
              )
            }
            disabled={save.isPending}
          >
            <Save className="h-3.5 w-3.5" /> 保存
          </Button>
          <Button
            size="sm"
            variant="primary"
            onClick={() =>
              submit.mutate(undefined, {
                onError: (e) => setError(e instanceof Error ? e.message : '提交失败'),
              })
            }
            disabled={submit.isPending}
          >
            <Send className="h-3.5 w-3.5" /> 提交
          </Button>
        </div>
      </div>

      {error ? <p className="border-b border-zinc-800 px-4 py-2 text-xs text-red-400">{error}</p> : null}

      <div className="grid min-h-0 flex-1 grid-cols-1 lg:grid-cols-2">
        <div className="overflow-y-auto border-r border-zinc-800 p-4">
          <h4 className="mb-3 text-xs font-semibold uppercase tracking-wide text-zinc-400">
            表结构 ({dbSchema.tables.length})
          </h4>
          <div className="space-y-3">
            {dbSchema.tables.map((table) => (
              <TableCard key={table.name} table={table} />
            ))}
          </div>
        </div>
        <div className="flex min-h-0 flex-col">
          <div className="border-b border-zinc-800 px-4 py-2 text-xs font-semibold uppercase tracking-wide text-zinc-400">
            SQL DDL（可编辑）
          </div>
          <textarea
            value={sql}
            onChange={(e) => setSql(e.target.value)}
            spellCheck={false}
            className="flex-1 resize-none bg-zinc-950 p-4 font-mono text-xs text-zinc-200 focus:outline-none"
          />
        </div>
      </div>
    </div>
  );
}
