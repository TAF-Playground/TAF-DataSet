'use client';

import type { OntologySchema } from '@/lib/types/ontology';
import { useEditorStore } from '@/lib/store/editor';
import { EntityTypeForm } from './EntityTypeForm';
import { RelationTypeForm } from './RelationTypeForm';
import { OntologyMetaForm } from './OntologyMetaForm';

export function InspectorPanel({ schema }: { schema: OntologySchema }) {
  const selection = useEditorStore((s) => s.selection);

  let title = '本体信息';
  let body: React.ReactNode = <OntologyMetaForm schema={schema} />;

  if (selection?.kind === 'entityType') {
    const entityType = schema.entityTypes.find((e) => e.id === selection.id);
    if (entityType) {
      title = '实体类型';
      body = <EntityTypeForm key={entityType.id} entityType={entityType} />;
    }
  } else if (selection?.kind === 'relationType') {
    const relationType = schema.relationTypes.find((r) => r.id === selection.id);
    if (relationType) {
      title = '关系类型';
      body = <RelationTypeForm key={relationType.id} relationType={relationType} schema={schema} />;
    }
  }

  return (
    <aside className="flex w-80 shrink-0 flex-col border-l border-zinc-800 bg-zinc-950">
      <div className="border-b border-zinc-800 px-4 py-3">
        <h3 className="text-sm font-semibold text-white">{title}</h3>
      </div>
      <div className="flex-1 overflow-hidden">{body}</div>
    </aside>
  );
}
