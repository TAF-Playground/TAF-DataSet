'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Boxes, Network, Plus, Spline, Trash2 } from 'lucide-react';
import { Badge, Button, Field, Input, Spinner, Textarea } from '@/components/ui/primitives';
import { Modal } from '@/components/ui/modal';
import { useCreateOntology, useDeleteOntology, useOntologies } from '@/lib/hooks/ontology';

function CreateOntologyModal({ onClose }: { onClose: () => void }) {
  const router = useRouter();
  const create = useCreateOntology();
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [error, setError] = useState<string | null>(null);

  const submit = () => {
    setError(null);
    create.mutate(
      { name, description },
      {
        onSuccess: (ontology) => router.push(`/ontologies/${(ontology as { id: string }).id}`),
        onError: (e) => setError(e instanceof Error ? e.message : '创建失败'),
      },
    );
  };

  return (
    <Modal
      open
      onClose={onClose}
      title="新建本体"
      description="定义一个知识本体，稍后可发布为 Skills + MCP"
      footer={
        <>
          <Button variant="ghost" size="sm" onClick={onClose}>
            取消
          </Button>
          <Button variant="primary" size="sm" onClick={submit} disabled={create.isPending}>
            {create.isPending ? <Spinner /> : '创建并编辑'}
          </Button>
        </>
      }
    >
      <Field label="本体名称">
        <Input
          autoFocus
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="例如：客户关系图谱"
          onKeyDown={(e) => e.key === 'Enter' && submit()}
        />
      </Field>
      <Field label="描述（可选）">
        <Textarea
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder="描述这个本体的用途与领域…"
        />
      </Field>
      {error ? <p className="text-xs text-red-400">{error}</p> : null}
    </Modal>
  );
}

export default function OntologiesPage() {
  const { data: ontologies = [], isLoading } = useOntologies();
  const deleteOntology = useDeleteOntology();
  const [creating, setCreating] = useState(false);

  return (
    <div className="min-h-screen bg-black text-white">
      <header className="border-b border-zinc-800">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-4">
          <div className="flex items-center gap-2">
            <Network className="h-5 w-5" />
            <span className="font-semibold">nocst · 本体开发</span>
          </div>
          <Button variant="primary" size="sm" onClick={() => setCreating(true)}>
            <Plus className="h-4 w-4" /> 新建本体
          </Button>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-6 py-8">
        <div className="mb-6">
          <h1 className="text-xl font-semibold">我的本体</h1>
          <p className="mt-1 text-sm text-zinc-400">
            创建并维护知识本体（实体 · 属性 · 关系），随后发布给不同 Agent 使用。
          </p>
        </div>

        {isLoading ? (
          <div className="flex items-center justify-center py-20">
            <Spinner className="h-6 w-6" />
          </div>
        ) : ontologies.length === 0 ? (
          <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-zinc-800 py-20 text-center">
            <Network className="h-8 w-8 text-zinc-600" />
            <p className="mt-3 text-sm text-zinc-400">还没有本体，创建第一个开始建模。</p>
            <Button variant="secondary" size="sm" className="mt-4" onClick={() => setCreating(true)}>
              <Plus className="h-4 w-4" /> 新建本体
            </Button>
          </div>
        ) : (
          <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {ontologies.map((ontology) => (
              <li
                key={ontology.id}
                className="group relative rounded-xl border border-zinc-800 bg-zinc-950 p-5 transition-colors hover:border-zinc-600"
              >
                <Link href={`/ontologies/${ontology.id}`} className="block">
                  <div className="mb-2 flex items-start justify-between gap-2">
                    <h3 className="font-semibold text-white">{ontology.name}</h3>
                    <Badge
                      className={
                        ontology.status === 'published'
                          ? 'border-emerald-900/60 bg-emerald-950/40 text-emerald-300'
                          : ''
                      }
                    >
                      {ontology.status === 'published' ? '已发布' : '草稿'}
                    </Badge>
                  </div>
                  <p className="line-clamp-2 min-h-[2.5rem] text-sm text-zinc-400">
                    {ontology.description || '暂无描述'}
                  </p>
                  <div className="mt-4 flex items-center gap-3 text-xs text-zinc-500">
                    <span className="flex items-center gap-1">
                      <Boxes className="h-3.5 w-3.5" /> 实体
                    </span>
                    <span className="flex items-center gap-1">
                      <Spline className="h-3.5 w-3.5" /> 关系
                    </span>
                    <span className="ml-auto font-mono">{ontology.slug}</span>
                  </div>
                </Link>
                <button
                  onClick={() => {
                    if (window.confirm(`删除本体「${ontology.name}」及其全部数据？`)) {
                      deleteOntology.mutate(ontology.id);
                    }
                  }}
                  className="absolute right-3 top-3 rounded p-1.5 text-zinc-600 opacity-0 transition-opacity hover:bg-red-950/40 hover:text-red-400 group-hover:opacity-100"
                  aria-label="删除本体"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </li>
            ))}
          </ul>
        )}
      </main>

      {creating ? <CreateOntologyModal onClose={() => setCreating(false)} /> : null}
    </div>
  );
}
