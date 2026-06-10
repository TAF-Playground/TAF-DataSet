'use client';

import { useEffect } from 'react';
import Link from 'next/link';
import { Spinner } from '@/components/ui/primitives';
import { useSchema } from '@/lib/hooks/ontology';
import { useEditorStore } from '@/lib/store/editor';
import { EditorToolbar } from './EditorToolbar';
import { LeftRail } from './LeftRail';
import { SchemaCanvas } from './SchemaCanvas';
import { InspectorPanel } from './InspectorPanel';
import { DataTableView } from './DataTableView';
import { DatabaseSchemaView } from './DatabaseSchemaView';

export function OntologyEditor({ ontologyId }: { ontologyId: string }) {
  const { data: schema, isLoading, isError, error } = useSchema(ontologyId);
  const view = useEditorStore((s) => s.view);
  const select = useEditorStore((s) => s.select);
  const setSaveStatus = useEditorStore((s) => s.setSaveStatus);
  const setDataEntityTypeId = useEditorStore((s) => s.setDataEntityTypeId);

  // Reset transient editor state when switching between ontologies.
  useEffect(() => {
    select({ kind: 'ontology' });
    setSaveStatus('idle');
    setDataEntityTypeId(null);
  }, [ontologyId, select, setSaveStatus, setDataEntityTypeId]);

  if (isLoading) {
    return (
      <div className="flex h-screen items-center justify-center bg-black">
        <Spinner className="h-6 w-6" />
      </div>
    );
  }

  if (isError || !schema) {
    return (
      <div className="flex h-screen flex-col items-center justify-center gap-3 bg-black text-center">
        <p className="text-sm text-zinc-400">
          {error instanceof Error ? error.message : '无法加载本体'}
        </p>
        <Link href="/ontologies" className="text-sm text-white underline">
          返回本体列表
        </Link>
      </div>
    );
  }

  return (
    <div className="flex h-screen flex-col bg-black">
      <EditorToolbar schema={schema} />
      <div className="flex min-h-0 flex-1">
        {view === 'schema' ? (
          <>
            <LeftRail schema={schema} />
            <main className="relative min-w-0 flex-1">
              <SchemaCanvas schema={schema} />
            </main>
            <InspectorPanel schema={schema} />
          </>
        ) : view === 'data' ? (
          <main className="min-w-0 flex-1">
            <DataTableView schema={schema} />
          </main>
        ) : (
          <main className="min-w-0 flex-1">
            <DatabaseSchemaView schema={schema} />
          </main>
        )}
      </div>
    </div>
  );
}
