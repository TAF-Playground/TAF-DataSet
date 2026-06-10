'use client';

import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { Database } from 'lucide-react';
import type { OntologySchema } from '@/lib/types/ontology';
import { Button, Field, Input, Textarea } from '@/components/ui/primitives';
import { useUpdateOntology } from '@/lib/hooks/ontology';
import { useEditorStore } from '@/lib/store/editor';

export function OntologyMetaForm({ schema }: { schema: OntologySchema }) {
  const { ontology } = schema;
  const update = useUpdateOntology(ontology.id);
  const setSaveStatus = useEditorStore((s) => s.setSaveStatus);
  const setView = useEditorStore((s) => s.setView);
  const [error, setError] = useState<string | null>(null);

  const { register, handleSubmit, reset } = useForm({
    defaultValues: { name: ontology.name, description: ontology.description },
  });

  useEffect(() => {
    reset({ name: ontology.name, description: ontology.description });
  }, [ontology.id, reset]); // eslint-disable-line react-hooks/exhaustive-deps

  const onSubmit = handleSubmit((values) => {
    setError(null);
    setSaveStatus('saving');
    update.mutate(values, {
      onSuccess: () => setSaveStatus('saved'),
      onError: (e) => {
        setSaveStatus('error');
        setError(e instanceof Error ? e.message : '保存失败');
      },
    });
  });

  return (
    <form onSubmit={onSubmit} className="flex h-full flex-col">
      <div className="flex-1 overflow-y-auto p-4">
        <p className="mb-4 text-xs text-zinc-500">
          在画布空白处点击可编辑本体信息。选中节点或连线可编辑实体类型与关系。
        </p>
        <Field label="本体名称">
          <Input {...register('name')} />
        </Field>
        <Field label="描述">
          <Textarea {...register('description')} placeholder="描述这个本体的用途…" />
        </Field>

        <div className="mt-4 grid grid-cols-3 gap-2">
          <Stat label="实体类型" value={schema.entityTypes.length} />
          <Stat label="关系类型" value={schema.relationTypes.length} />
          <Stat
            label="属性总数"
            value={schema.entityTypes.reduce((sum, e) => sum + e.attributes.length, 0)}
          />
        </div>

        <div className="mt-4 rounded-md border border-zinc-800 bg-zinc-900/50 p-3">
          <p className="mb-1 text-xs font-medium text-zinc-400">机器标识 (slug)</p>
          <code className="text-xs text-zinc-300">{ontology.slug}</code>
        </div>

        <div className="mt-4 rounded-md border border-zinc-800 bg-zinc-900/50 p-3">
          <p className="text-xs leading-relaxed text-zinc-400">
            关系表示客观世界中实体之间的语义联系（如「人 拥有 钱」「员工 属于 部门」），
            而非数据库外键。完成建模后，可由 AI 推导出底层数据库结构。
          </p>
          <Button
            type="button"
            variant="secondary"
            size="sm"
            className="mt-3"
            onClick={() => setView('database')}
          >
            <Database className="h-3.5 w-3.5" /> 生成数据库 Schema
          </Button>
        </div>

        {error ? <p className="mt-3 text-xs text-red-400">{error}</p> : null}
      </div>
      <div className="flex items-center justify-end border-t border-zinc-800 p-3">
        <Button type="submit" variant="primary" size="sm" disabled={update.isPending}>
          保存
        </Button>
      </div>
    </form>
  );
}

function Stat({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-md border border-zinc-800 bg-zinc-900/50 p-2 text-center">
      <div className="text-lg font-semibold text-white">{value}</div>
      <div className="text-[11px] text-zinc-500">{label}</div>
    </div>
  );
}
