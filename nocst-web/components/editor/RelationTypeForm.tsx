'use client';

import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { Trash2 } from 'lucide-react';
import {
  RELATION_CARDINALITIES,
  type OntologySchema,
  type RelationType,
} from '@/lib/types/ontology';
import { Button, Field, Input, Select } from '@/components/ui/primitives';
import { useDeleteRelationType, useUpdateRelationType } from '@/lib/hooks/ontology';
import { useEditorStore } from '@/lib/store/editor';

interface FormValues {
  label: string;
  key: string;
  sourceTypeId: string;
  targetTypeId: string;
  cardinality: RelationType['cardinality'];
}

export function RelationTypeForm({
  relationType,
  schema,
}: {
  relationType: RelationType;
  schema: OntologySchema;
}) {
  const update = useUpdateRelationType(relationType.ontologyId);
  const remove = useDeleteRelationType(relationType.ontologyId);
  const select = useEditorStore((s) => s.select);
  const setSaveStatus = useEditorStore((s) => s.setSaveStatus);
  const [error, setError] = useState<string | null>(null);

  const { register, handleSubmit, reset, watch } = useForm<FormValues>({
    defaultValues: {
      label: relationType.label,
      key: relationType.key,
      sourceTypeId: relationType.sourceTypeId,
      targetTypeId: relationType.targetTypeId,
      cardinality: relationType.cardinality,
    },
  });

  useEffect(() => {
    reset({
      label: relationType.label,
      key: relationType.key,
      sourceTypeId: relationType.sourceTypeId,
      targetTypeId: relationType.targetTypeId,
      cardinality: relationType.cardinality,
    });
  }, [relationType.id, reset]); // eslint-disable-line react-hooks/exhaustive-deps

  const onSubmit = handleSubmit((values) => {
    setError(null);
    setSaveStatus('saving');
    update.mutate(
      { id: relationType.id, input: values },
      {
        onSuccess: () => setSaveStatus('saved'),
        onError: (e) => {
          setSaveStatus('error');
          setError(e instanceof Error ? e.message : '保存失败');
        },
      },
    );
  });

  const onDelete = () => {
    if (!window.confirm(`删除关系类型「${relationType.label}」及其关系实例，确认？`)) return;
    remove.mutate(relationType.id, { onSuccess: () => select({ kind: 'ontology' }) });
  };

  const labelByType = (id: string) =>
    schema.entityTypes.find((e) => e.id === id)?.label ?? '?';
  const previewSubject = labelByType(watch('sourceTypeId'));
  const previewObject = labelByType(watch('targetTypeId'));
  const previewPredicate = watch('label')?.trim() || '关系';

  return (
    <form onSubmit={onSubmit} className="flex h-full flex-col">
      <div className="flex-1 overflow-y-auto p-4">
        <div className="mb-4 rounded-lg border border-zinc-800 bg-zinc-900/60 p-3">
          <p className="mb-1 text-[11px] uppercase tracking-wide text-zinc-500">语义关系预览</p>
          <p className="text-sm text-zinc-200">
            「<span className="font-medium text-white">{previewSubject}</span>」
            <span className="font-medium text-cyan-300">{previewPredicate}</span>
            「<span className="font-medium text-white">{previewObject}</span>」
          </p>
        </div>
        <Field label="谓词（关系动词）" hint="描述主体对客体做了什么，例如：拥有、属于、管理">
          <Input {...register('label')} placeholder="例如：拥有" />
        </Field>
        <Field label="Key（唯一）">
          <Input {...register('key')} className="font-mono" placeholder="owns" />
        </Field>
        <Field label="主体（源实体）">
          <Select {...register('sourceTypeId')}>
            {schema.entityTypes.map((e) => (
              <option key={e.id} value={e.id}>
                {e.label}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="客体（目标实体）">
          <Select {...register('targetTypeId')}>
            {schema.entityTypes.map((e) => (
              <option key={e.id} value={e.id}>
                {e.label}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="数量关系（可选，用于生成数据库结构）">
          <Select {...register('cardinality')}>
            {RELATION_CARDINALITIES.map((c) => (
              <option key={c.value} value={c.value}>
                {c.label}
              </option>
            ))}
          </Select>
        </Field>
        {error ? <p className="mt-3 text-xs text-red-400">{error}</p> : null}
      </div>
      <div className="flex items-center justify-between gap-2 border-t border-zinc-800 p-3">
        <Button type="button" variant="danger" size="sm" onClick={onDelete}>
          <Trash2 className="h-3.5 w-3.5" /> 删除
        </Button>
        <Button type="submit" variant="primary" size="sm" disabled={update.isPending}>
          保存
        </Button>
      </div>
    </form>
  );
}
