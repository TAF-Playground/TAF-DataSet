'use client';

import { useCallback, useEffect, useMemo, useRef } from 'react';
import {
  Background,
  Controls,
  MarkerType,
  ReactFlow,
  ReactFlowProvider,
  useEdgesState,
  useNodesState,
  type Connection,
  type Edge,
  type Node,
  type NodeChange,
} from '@xyflow/react';
import '@xyflow/react/dist/style.css';
import type { OntologySchema } from '@/lib/types/ontology';
import { useEditorStore } from '@/lib/store/editor';
import { useCreateRelationType, useUpdateLayout } from '@/lib/hooks/ontology';
import { EntityTypeNode, type EntityTypeFlowNode } from './EntityTypeNode';
import { RelationEdge } from './RelationEdge';

function buildNodes(schema: OntologySchema, selectedId: string | null): EntityTypeFlowNode[] {
  return schema.entityTypes.map((entityType) => ({
    id: entityType.id,
    type: 'entityType',
    position: { x: entityType.x, y: entityType.y },
    data: { entityType, selected: selectedId === entityType.id },
  }));
}

function buildEdges(schema: OntologySchema, selectedId: string | null): Edge[] {
  // Group relations by the unordered node pair so parallel relations between the
  // same two entity types can be fanned apart instead of overlapping.
  const groups = new Map<string, string[]>();
  for (const relation of schema.relationTypes) {
    const key = [relation.sourceTypeId, relation.targetTypeId].sort().join('::');
    const list = groups.get(key) ?? [];
    list.push(relation.id);
    groups.set(key, list);
  }

  return schema.relationTypes.map((relation) => {
    const key = [relation.sourceTypeId, relation.targetTypeId].sort().join('::');
    const list = groups.get(key) ?? [relation.id];
    return {
      id: relation.id,
      type: 'relation',
      source: relation.sourceTypeId,
      target: relation.targetTypeId,
      markerEnd: { type: MarkerType.ArrowClosed },
      data: {
        label: relation.label,
        selected: selectedId === relation.id,
        parallelIndex: list.indexOf(relation.id),
        parallelCount: list.length,
      },
    };
  });
}

function Canvas({ schema }: { schema: OntologySchema }) {
  const nodeTypes = useMemo(() => ({ entityType: EntityTypeNode }), []);
  const edgeTypes = useMemo(() => ({ relation: RelationEdge }), []);
  const selection = useEditorStore((s) => s.selection);
  const select = useEditorStore((s) => s.select);
  const setSaveStatus = useEditorStore((s) => s.setSaveStatus);

  const selectedId =
    selection?.kind === 'entityType' || selection?.kind === 'relationType' ? selection.id : null;

  const [nodes, setNodes, onNodesChange] = useNodesState<EntityTypeFlowNode>(
    buildNodes(schema, selectedId),
  );
  const [edges, setEdges] = useEdgesState<Edge>(buildEdges(schema, selectedId));

  const updateLayout = useUpdateLayout(schema.ontology.id);
  const createRelationType = useCreateRelationType(schema.ontology.id);

  // Re-sync graph when the schema changes server-side.
  const schemaSignature = JSON.stringify(
    schema.entityTypes.map((e) => [e.id, e.x, e.y, e.label, e.key, e.color, e.attributes.length]),
  );
  const relationSignature = JSON.stringify(
    schema.relationTypes.map((r) => [r.id, r.label, r.sourceTypeId, r.targetTypeId, r.cardinality]),
  );

  useEffect(() => {
    // Merge into existing nodes so React Flow keeps each node's measured size and
    // live position. Recreating the array on every selection change would mark
    // nodes as uninitialized (triggering the "drag a node that is not
    // initialized" warning) and discard in-progress drag positions.
    setNodes((prev) => {
      const prevById = new Map(prev.map((n) => [n.id, n]));
      return buildNodes(schema, selectedId).map((next) => {
        const existing = prevById.get(next.id);
        return existing ? { ...existing, data: next.data } : next;
      });
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [schemaSignature, selectedId]);

  useEffect(() => {
    setEdges(buildEdges(schema, selectedId));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [relationSignature, selectedId]);

  const persistTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const handleNodesChange = useCallback(
    (changes: NodeChange<EntityTypeFlowNode>[]) => {
      onNodesChange(changes);
      const positionChange = changes.some((c) => c.type === 'position' && c.dragging === false);
      if (!positionChange) return;
      setSaveStatus('saving');
      if (persistTimer.current) clearTimeout(persistTimer.current);
      persistTimer.current = setTimeout(() => {
        setNodes((current) => {
          updateLayout.mutate(
            current.map((n) => ({ entityTypeId: n.id, x: n.position.x, y: n.position.y })),
            {
              onSuccess: () => setSaveStatus('saved'),
              onError: () => setSaveStatus('error'),
            },
          );
          return current;
        });
      }, 400);
    },
    [onNodesChange, setNodes, updateLayout, setSaveStatus],
  );

  const handleConnect = useCallback(
    (connection: Connection) => {
      if (!connection.source || !connection.target) return;
      setSaveStatus('saving');
      createRelationType.mutate(
        {
          label: '关系',
          sourceTypeId: connection.source,
          targetTypeId: connection.target,
          cardinality: 'one_many',
        },
        {
          onSuccess: (relation) => {
            setSaveStatus('saved');
            select({ kind: 'relationType', id: relation.id });
          },
          onError: () => setSaveStatus('error'),
        },
      );
    },
    [createRelationType, select, setSaveStatus],
  );

  return (
    <ReactFlow
      nodes={nodes}
      edges={edges}
      nodeTypes={nodeTypes}
      edgeTypes={edgeTypes}
      onNodesChange={handleNodesChange}
      onConnect={handleConnect}
      onNodeClick={(_, node: Node) => select({ kind: 'entityType', id: node.id })}
      onEdgeClick={(_, edge) => select({ kind: 'relationType', id: edge.id })}
      onPaneClick={() => select({ kind: 'ontology' })}
      fitView
      fitViewOptions={{ padding: 0.3, maxZoom: 1 }}
      proOptions={{ hideAttribution: true }}
      className="bg-zinc-950"
    >
      <Background color="#27272a" gap={20} />
      <Controls className="!border-zinc-700 !bg-zinc-900 [&_button]:!border-zinc-700 [&_button]:!bg-zinc-900 [&_button]:!fill-zinc-300" />
    </ReactFlow>
  );
}

export function SchemaCanvas({ schema }: { schema: OntologySchema }) {
  return (
    <ReactFlowProvider>
      <Canvas schema={schema} />
    </ReactFlowProvider>
  );
}
