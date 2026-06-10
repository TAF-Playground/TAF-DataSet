'use client';

import { useEffect, useMemo, useState } from 'react';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import type {
  AttributeDef,
  EntityInstance,
  EntityType,
  OntologySchema,
} from '@/lib/types/ontology';
import { cn } from '@/lib/utils';
import { Button, Field, Input, Select, Spinner, Textarea } from '@/components/ui/primitives';
import { Modal } from '@/components/ui/modal';
import {
  useCreateEntity,
  useCreateRelation,
  useDeleteEntity,
  useDeleteRelation,
  useEntities,
  useRelations,
  useUpdateEntity,
} from '@/lib/hooks/ontology';
import { useEditorStore } from '@/lib/store/editor';

function renderValue(def: AttributeDef, value: unknown): string {
  if (value === undefined || value === null || value === '') return '—';
  if (def.datatype === 'boolean') return value ? '是' : '否';
  return String(value);
}

function AttributeInput({
  def,
  value,
  onChange,
}: {
  def: AttributeDef;
  value: unknown;
  onChange: (value: unknown) => void;
}) {
  if (def.datatype === 'boolean') {
    return (
      <label className="flex items-center gap-2 text-sm text-zinc-300">
        <input
          type="checkbox"
          checked={Boolean(value)}
          onChange={(e) => onChange(e.target.checked)}
          className="h-4 w-4 accent-white"
        />
        {def.label}
      </label>
    );
  }
  if (def.datatype === 'enum') {
    return (
      <Select value={String(value ?? '')} onChange={(e) => onChange(e.target.value)}>
        <option value="">（未选择）</option>
        {def.options.map((o) => (
          <option key={o} value={o}>
            {o}
          </option>
        ))}
      </Select>
    );
  }
  if (def.datatype === 'text') {
    return <Textarea value={String(value ?? '')} onChange={(e) => onChange(e.target.value)} />;
  }
  return (
    <Input
      type={def.datatype === 'number' ? 'number' : def.datatype === 'date' ? 'date' : 'text'}
      value={String(value ?? '')}
      onChange={(e) => onChange(e.target.value)}
    />
  );
}

function EntityInstanceModal({
  entityType,
  ontologyId,
  instance,
  onClose,
}: {
  entityType: EntityType;
  ontologyId: string;
  instance: EntityInstance | null;
  onClose: () => void;
}) {
  const create = useCreateEntity(ontologyId);
  const update = useUpdateEntity(ontologyId);
  const [values, setValues] = useState<Record<string, unknown>>(instance?.attributes ?? {});
  const [error, setError] = useState<string | null>(null);
  const pending = create.isPending || update.isPending;

  const submit = () => {
    setError(null);
    const onError = (e: unknown) => setError(e instanceof Error ? e.message : '保存失败');
    if (instance) {
      update.mutate({ id: instance.id, input: { attributes: values } }, { onSuccess: onClose, onError });
    } else {
      create.mutate({ entityTypeId: entityType.id, attributes: values }, { onSuccess: onClose, onError });
    }
  };

  return (
    <Modal
      open
      onClose={onClose}
      title={`${instance ? '编辑' : '新增'}「${entityType.label}」实例`}
      footer={
        <>
          <Button variant="ghost" size="sm" onClick={onClose}>
            取消
          </Button>
          <Button variant="primary" size="sm" onClick={submit} disabled={pending}>
            {pending ? <Spinner /> : '保存'}
          </Button>
        </>
      }
    >
      {entityType.attributes.length === 0 ? (
        <p className="text-sm text-zinc-500">该实体类型尚未定义属性，请先在 Schema 视图添加属性。</p>
      ) : (
        entityType.attributes.map((def) => (
          <Field
            key={def.id}
            label={`${def.label}${def.required ? ' *' : ''}`}
            hint={`${def.key} · ${def.datatype}`}
          >
            <AttributeInput
              def={def}
              value={values[def.key]}
              onChange={(v) => setValues((prev) => ({ ...prev, [def.key]: v }))}
            />
          </Field>
        ))
      )}
      {error ? <p className="text-xs text-red-400">{error}</p> : null}
    </Modal>
  );
}

function RelationsPanel({ schema }: { schema: OntologySchema }) {
  const ontologyId = schema.ontology.id;
  const { data: relations = [] } = useRelations(ontologyId);
  const { data: entities = [] } = useEntities(ontologyId);
  const createRelation = useCreateRelation(ontologyId);
  const deleteRelation = useDeleteRelation(ontologyId);

  const [relationTypeId, setRelationTypeId] = useState('');
  const [sourceId, setSourceId] = useState('');
  const [targetId, setTargetId] = useState('');
  const [error, setError] = useState<string | null>(null);

  const relationType = schema.relationTypes.find((r) => r.id === relationTypeId);
  const sources = entities.filter((e) => e.entityTypeId === relationType?.sourceTypeId);
  const targets = entities.filter((e) => e.entityTypeId === relationType?.targetTypeId);

  const entityLabel = (id: string) => {
    const entity = entities.find((e) => e.id === id);
    if (!entity) return id;
    const type = schema.entityTypes.find((t) => t.id === entity.entityTypeId);
    const firstAttr = type?.attributes[0];
    const display = firstAttr ? entity.attributes[firstAttr.key] : undefined;
    return `${type?.label ?? '?'}: ${display ?? entity.id.slice(0, 6)}`;
  };
  const relationLabel = (id: string) => schema.relationTypes.find((r) => r.id === id)?.label ?? '?';

  const add = () => {
    setError(null);
    if (!relationTypeId || !sourceId || !targetId) {
      setError('请选择关系类型、源实体与目标实体');
      return;
    }
    createRelation.mutate(
      { relationTypeId, sourceEntityId: sourceId, targetEntityId: targetId },
      {
        onSuccess: () => {
          setSourceId('');
          setTargetId('');
        },
        onError: (e) => setError(e instanceof Error ? e.message : '创建失败'),
      },
    );
  };

  return (
    <div className="border-t border-zinc-800 p-4">
      <h4 className="mb-3 text-xs font-semibold uppercase tracking-wide text-zinc-400">
        关系实例 ({relations.length})
      </h4>
      {schema.relationTypes.length === 0 ? (
        <p className="text-xs text-zinc-600">尚未定义关系类型。</p>
      ) : (
        <>
          <div className="mb-3 grid grid-cols-[1fr_1fr_1fr_auto] items-end gap-2">
            <Field label="关系">
              <Select
                value={relationTypeId}
                onChange={(e) => {
                  setRelationTypeId(e.target.value);
                  setSourceId('');
                  setTargetId('');
                }}
              >
                <option value="">选择关系</option>
                {schema.relationTypes.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.label}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="源实体">
              <Select value={sourceId} onChange={(e) => setSourceId(e.target.value)} disabled={!relationType}>
                <option value="">选择</option>
                {sources.map((s) => (
                  <option key={s.id} value={s.id}>
                    {entityLabel(s.id)}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="目标实体">
              <Select value={targetId} onChange={(e) => setTargetId(e.target.value)} disabled={!relationType}>
                <option value="">选择</option>
                {targets.map((t) => (
                  <option key={t.id} value={t.id}>
                    {entityLabel(t.id)}
                  </option>
                ))}
              </Select>
            </Field>
            <Button size="sm" variant="secondary" onClick={add} className="mb-3">
              <Plus className="h-3.5 w-3.5" /> 添加
            </Button>
          </div>
          {error ? <p className="mb-2 text-xs text-red-400">{error}</p> : null}
          <ul className="space-y-1">
            {relations.map((r) => (
              <li
                key={r.id}
                className="flex items-center gap-2 rounded-md border border-zinc-800 bg-zinc-900/40 px-3 py-1.5 text-xs text-zinc-300"
              >
                <span className="truncate">{entityLabel(r.sourceEntityId)}</span>
                <span className="shrink-0 rounded bg-zinc-800 px-1.5 py-0.5 text-[10px] text-zinc-400">
                  {relationLabel(r.relationTypeId)}
                </span>
                <span className="truncate">{entityLabel(r.targetEntityId)}</span>
                <button
                  onClick={() => deleteRelation.mutate(r.id)}
                  className="ml-auto shrink-0 rounded p-1 text-zinc-500 hover:bg-red-950/40 hover:text-red-400"
                  aria-label="删除关系"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </li>
            ))}
            {relations.length === 0 ? <li className="text-xs text-zinc-600">暂无关系实例</li> : null}
          </ul>
        </>
      )}
    </div>
  );
}

export function DataTableView({ schema }: { schema: OntologySchema }) {
  const ontologyId = schema.ontology.id;
  const dataEntityTypeId = useEditorStore((s) => s.dataEntityTypeId);
  const setDataEntityTypeId = useEditorStore((s) => s.setDataEntityTypeId);

  const activeId = useMemo(() => {
    if (dataEntityTypeId && schema.entityTypes.some((e) => e.id === dataEntityTypeId)) {
      return dataEntityTypeId;
    }
    return schema.entityTypes[0]?.id ?? null;
  }, [dataEntityTypeId, schema.entityTypes]);

  useEffect(() => {
    if (activeId && activeId !== dataEntityTypeId) setDataEntityTypeId(activeId);
  }, [activeId, dataEntityTypeId, setDataEntityTypeId]);

  const entityType = schema.entityTypes.find((e) => e.id === activeId) ?? null;
  const { data: instances = [], isLoading } = useEntities(ontologyId, activeId ?? undefined);
  const deleteEntity = useDeleteEntity(ontologyId);
  const [editing, setEditing] = useState<EntityInstance | null>(null);
  const [creating, setCreating] = useState(false);

  if (schema.entityTypes.length === 0) {
    return (
      <div className="flex h-full items-center justify-center p-8 text-center text-sm text-zinc-500">
        请先在 Schema 视图创建实体类型，然后在此录入实例数据。
      </div>
    );
  }

  return (
    <div className="flex h-full flex-col overflow-y-auto bg-zinc-950">
      <div className="flex flex-wrap items-center gap-2 border-b border-zinc-800 p-3">
        {schema.entityTypes.map((e) => (
          <button
            key={e.id}
            onClick={() => setDataEntityTypeId(e.id)}
            className={cn(
              'flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs transition-colors',
              activeId === e.id
                ? 'border-zinc-600 bg-zinc-800 text-white'
                : 'border-zinc-800 text-zinc-400 hover:border-zinc-600',
            )}
          >
            <span className="h-2 w-2 rounded-full" style={{ backgroundColor: e.color }} />
            {e.label}
          </button>
        ))}
        <Button
          size="sm"
          variant="primary"
          className="ml-auto"
          onClick={() => setCreating(true)}
          disabled={!entityType}
        >
          <Plus className="h-3.5 w-3.5" /> 新增实例
        </Button>
      </div>

      <div className="flex-1 overflow-auto">
        {isLoading ? (
          <div className="flex items-center justify-center p-8">
            <Spinner />
          </div>
        ) : entityType ? (
          <table className="w-full border-collapse text-sm">
            <thead className="sticky top-0 bg-zinc-900">
              <tr className="text-left text-xs text-zinc-400">
                {entityType.attributes.map((def) => (
                  <th key={def.id} className="border-b border-zinc-800 px-3 py-2 font-medium">
                    {def.label}
                    {def.required ? <span className="text-red-400"> *</span> : null}
                  </th>
                ))}
                <th className="border-b border-zinc-800 px-3 py-2" />
              </tr>
            </thead>
            <tbody>
              {instances.map((instance) => (
                <tr key={instance.id} className="text-zinc-300 hover:bg-zinc-900/50">
                  {entityType.attributes.map((def) => (
                    <td key={def.id} className="border-b border-zinc-900 px-3 py-2">
                      {renderValue(def, instance.attributes[def.key])}
                    </td>
                  ))}
                  <td className="border-b border-zinc-900 px-3 py-2">
                    <div className="flex justify-end gap-1">
                      <button
                        onClick={() => setEditing(instance)}
                        className="rounded p-1 text-zinc-500 hover:bg-zinc-800 hover:text-white"
                        aria-label="编辑"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                      <button
                        onClick={() => deleteEntity.mutate(instance.id)}
                        className="rounded p-1 text-zinc-500 hover:bg-red-950/40 hover:text-red-400"
                        aria-label="删除"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
              {instances.length === 0 ? (
                <tr>
                  <td
                    colSpan={entityType.attributes.length + 1}
                    className="px-3 py-8 text-center text-xs text-zinc-600"
                  >
                    暂无实例数据
                  </td>
                </tr>
              ) : null}
            </tbody>
          </table>
        ) : null}
      </div>

      <RelationsPanel schema={schema} />

      {creating && entityType ? (
        <EntityInstanceModal
          entityType={entityType}
          ontologyId={ontologyId}
          instance={null}
          onClose={() => setCreating(false)}
        />
      ) : null}
      {editing && entityType ? (
        <EntityInstanceModal
          entityType={entityType}
          ontologyId={ontologyId}
          instance={editing}
          onClose={() => setEditing(null)}
        />
      ) : null}
    </div>
  );
}
