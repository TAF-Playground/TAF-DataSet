'use client';

import { useEffect, useState } from 'react';
import { useFieldArray, useForm } from 'react-hook-form';
import { GripVertical, Plus, Trash2 } from 'lucide-react';
import {
  ATTRIBUTE_DATATYPES,
  ENTITY_TYPE_COLORS,
  type AttributeDatatype,
  type EntityType,
} from '@/lib/types/ontology';
import { slugifyKey } from '@/lib/utils';
import { Button, Field, Input, Select, Textarea } from '@/components/ui/primitives';
import { useDeleteEntityType, useUpdateEntityType } from '@/lib/hooks/ontology';
import { useEditorStore } from '@/lib/store/editor';

interface AttributeFormValue {
  fieldId: string;
  id: string;
  key: string;
  label: string;
  datatype: AttributeDatatype;
  required: boolean;
  optionsText: string;
}

interface FormValues {
  label: string;
  key: string;
  description: string;
  color: string;
  attributes: AttributeFormValue[];
}

function toFormValues(entityType: EntityType): FormValues {
  return {
    label: entityType.label,
    key: entityType.key,
    description: entityType.description,
    color: entityType.color,
    attributes: entityType.attributes.map((a) => ({
      fieldId: a.id,
      id: a.id,
      key: a.key,
      label: a.label,
      datatype: a.datatype,
      required: a.required,
      optionsText: a.options.join('\n'),
    })),
  };
}

export function EntityTypeForm({ entityType }: { entityType: EntityType }) {
  const update = useUpdateEntityType(entityType.ontologyId);
  const remove = useDeleteEntityType(entityType.ontologyId);
  const select = useEditorStore((s) => s.select);
  const setSaveStatus = useEditorStore((s) => s.setSaveStatus);
  const [error, setError] = useState<string | null>(null);

  const { register, control, handleSubmit, reset, watch, setValue } = useForm<FormValues>({
    defaultValues: toFormValues(entityType),
  });
  const { fields, append, remove: removeField } = useFieldArray({
    control,
    name: 'attributes',
    keyName: 'fieldId',
  });

  useEffect(() => {
    reset(toFormValues(entityType));
  }, [entityType.id, reset]); // eslint-disable-line react-hooks/exhaustive-deps

  const color = watch('color');

  const onSubmit = handleSubmit((values) => {
    setError(null);
    setSaveStatus('saving');
    update.mutate(
      {
        id: entityType.id,
        input: {
          label: values.label,
          key: values.key,
          description: values.description,
          color: values.color,
          attributes: values.attributes.map((a, index) => ({
            id: a.id,
            key: slugifyKey(a.key || a.label),
            label: a.label.trim() || a.key,
            datatype: a.datatype,
            required: a.required,
            options:
              a.datatype === 'enum'
                ? a.optionsText
                    .split('\n')
                    .map((o) => o.trim())
                    .filter(Boolean)
                : [],
            order: index,
          })),
        },
      },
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
    if (!window.confirm(`删除实体类型「${entityType.label}」将级联删除其关系与实例数据，确认？`)) return;
    remove.mutate(entityType.id, {
      onSuccess: () => select({ kind: 'ontology' }),
    });
  };

  return (
    <form onSubmit={onSubmit} className="flex h-full flex-col">
      <div className="flex-1 overflow-y-auto p-4">
        <Field label="名称">
          <Input {...register('label')} placeholder="例如：人物" />
        </Field>
        <Field label="Key（机器标识，唯一）" hint="用于 MCP 工具与数据存储，仅小写字母/数字/下划线">
          <Input {...register('key')} placeholder="person" className="font-mono" />
        </Field>
        <Field label="描述">
          <Textarea {...register('description')} placeholder="描述该实体类型的含义…" />
        </Field>
        <Field label="颜色">
          <div className="flex flex-wrap gap-2">
            {ENTITY_TYPE_COLORS.map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => setValue('color', c, { shouldDirty: true })}
                className="h-6 w-6 rounded-full ring-offset-2 ring-offset-zinc-950 transition-all"
                style={{ backgroundColor: c, boxShadow: color === c ? `0 0 0 2px ${c}` : undefined }}
                aria-label={c}
              />
            ))}
          </div>
        </Field>

        <div className="mb-2 mt-4 flex items-center justify-between">
          <h4 className="text-xs font-semibold uppercase tracking-wide text-zinc-400">属性</h4>
          <Button
            type="button"
            size="sm"
            variant="ghost"
            onClick={() =>
              append({
                fieldId: crypto.randomUUID(),
                id: crypto.randomUUID(),
                key: '',
                label: '',
                datatype: 'string',
                required: false,
                optionsText: '',
              })
            }
          >
            <Plus className="h-3.5 w-3.5" /> 添加属性
          </Button>
        </div>

        {fields.length === 0 ? (
          <p className="rounded-md border border-dashed border-zinc-800 p-3 text-center text-xs text-zinc-600">
            暂无属性，点击「添加属性」开始定义。
          </p>
        ) : (
          <ul className="space-y-3">
            {fields.map((field, index) => {
              const datatype = watch(`attributes.${index}.datatype`);
              return (
                <li key={field.fieldId} className="rounded-md border border-zinc-800 bg-zinc-900/50 p-3">
                  <div className="mb-2 flex items-center gap-2">
                    <GripVertical className="h-4 w-4 shrink-0 text-zinc-600" />
                    <Input
                      {...register(`attributes.${index}.label`)}
                      placeholder="属性名"
                      className="h-8"
                    />
                    <button
                      type="button"
                      onClick={() => removeField(index)}
                      className="shrink-0 rounded p-1.5 text-zinc-500 hover:bg-red-950/40 hover:text-red-400"
                      aria-label="删除属性"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <Input
                      {...register(`attributes.${index}.key`)}
                      placeholder="key"
                      className="h-8 font-mono text-xs"
                    />
                    <Select {...register(`attributes.${index}.datatype`)} className="h-8">
                      {ATTRIBUTE_DATATYPES.map((d) => (
                        <option key={d.value} value={d.value}>
                          {d.label}
                        </option>
                      ))}
                    </Select>
                  </div>
                  {datatype === 'enum' ? (
                    <Textarea
                      {...register(`attributes.${index}.optionsText`)}
                      placeholder="每行一个枚举值"
                      className="mt-2 min-h-[56px] text-xs"
                    />
                  ) : null}
                  <label className="mt-2 flex items-center gap-2 text-xs text-zinc-400">
                    <input
                      type="checkbox"
                      {...register(`attributes.${index}.required`)}
                      className="h-3.5 w-3.5 accent-white"
                    />
                    必填
                  </label>
                </li>
              );
            })}
          </ul>
        )}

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
