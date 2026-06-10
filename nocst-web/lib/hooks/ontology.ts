'use client';

import {
  useMutation,
  useQuery,
  useQueryClient,
  type UseMutationOptions,
} from '@tanstack/react-query';
import { api, queryKeys } from '@/lib/api';
import type {
  CreateEntityInput,
  CreateEntityTypeInput,
  CreateOntologyInput,
  CreateRelationInput,
  CreateRelationTypeInput,
  LayoutPosition,
  SaveDatabaseSchemaInput,
  UpdateEntityInput,
  UpdateEntityTypeInput,
  UpdateOntologyInput,
  UpdateRelationTypeInput,
} from '@/lib/api';

// ---- Ontologies ----
export function useOntologies() {
  return useQuery({ queryKey: queryKeys.ontologies, queryFn: () => api.listOntologies() });
}

export function useCreateOntology(options?: UseMutationOptions<unknown, Error, CreateOntologyInput>) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: CreateOntologyInput) => api.createOntology(input),
    ...options,
    onSuccess: (...args) => {
      qc.invalidateQueries({ queryKey: queryKeys.ontologies });
      options?.onSuccess?.(...args);
    },
  });
}

export function useUpdateOntology(id: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: UpdateOntologyInput) => api.updateOntology(id, input),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: queryKeys.ontologies });
      qc.invalidateQueries({ queryKey: queryKeys.schema(id) });
    },
  });
}

export function useDeleteOntology() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => api.deleteOntology(id),
    onSuccess: () => qc.invalidateQueries({ queryKey: queryKeys.ontologies }),
  });
}

// ---- Schema ----
export function useSchema(ontologyId: string) {
  return useQuery({
    queryKey: queryKeys.schema(ontologyId),
    queryFn: () => api.getSchema(ontologyId),
    enabled: Boolean(ontologyId),
  });
}

function useSchemaInvalidator(ontologyId: string) {
  const qc = useQueryClient();
  return () => {
    qc.invalidateQueries({ queryKey: queryKeys.schema(ontologyId) });
    qc.invalidateQueries({ queryKey: queryKeys.ontologies });
  };
}

// ---- Entity types ----
export function useCreateEntityType(ontologyId: string) {
  const invalidate = useSchemaInvalidator(ontologyId);
  return useMutation({
    mutationFn: (input: CreateEntityTypeInput) => api.createEntityType(ontologyId, input),
    onSuccess: invalidate,
  });
}

export function useUpdateEntityType(ontologyId: string) {
  const invalidate = useSchemaInvalidator(ontologyId);
  return useMutation({
    mutationFn: ({ id, input }: { id: string; input: UpdateEntityTypeInput }) =>
      api.updateEntityType(ontologyId, id, input),
    onSuccess: invalidate,
  });
}

export function useDeleteEntityType(ontologyId: string) {
  const invalidate = useSchemaInvalidator(ontologyId);
  return useMutation({
    mutationFn: (id: string) => api.deleteEntityType(ontologyId, id),
    onSuccess: invalidate,
  });
}

export function useUpdateLayout(ontologyId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (positions: LayoutPosition[]) => api.updateLayout(ontologyId, positions),
    onSuccess: () => qc.invalidateQueries({ queryKey: queryKeys.schema(ontologyId) }),
  });
}

// ---- Relation types ----
export function useCreateRelationType(ontologyId: string) {
  const invalidate = useSchemaInvalidator(ontologyId);
  return useMutation({
    mutationFn: (input: CreateRelationTypeInput) => api.createRelationType(ontologyId, input),
    onSuccess: invalidate,
  });
}

export function useUpdateRelationType(ontologyId: string) {
  const invalidate = useSchemaInvalidator(ontologyId);
  return useMutation({
    mutationFn: ({ id, input }: { id: string; input: UpdateRelationTypeInput }) =>
      api.updateRelationType(ontologyId, id, input),
    onSuccess: invalidate,
  });
}

export function useDeleteRelationType(ontologyId: string) {
  const invalidate = useSchemaInvalidator(ontologyId);
  return useMutation({
    mutationFn: (id: string) => api.deleteRelationType(ontologyId, id),
    onSuccess: invalidate,
  });
}

// ---- Entity instances ----
export function useEntities(ontologyId: string, entityTypeId?: string) {
  return useQuery({
    queryKey: queryKeys.entities(ontologyId, entityTypeId),
    queryFn: () => api.listEntities(ontologyId, entityTypeId),
    enabled: Boolean(ontologyId),
  });
}

function useEntityInvalidator(ontologyId: string) {
  const qc = useQueryClient();
  return () => qc.invalidateQueries({ queryKey: ['ontologies', ontologyId, 'entities'] });
}

export function useCreateEntity(ontologyId: string) {
  const invalidate = useEntityInvalidator(ontologyId);
  return useMutation({
    mutationFn: (input: CreateEntityInput) => api.createEntity(ontologyId, input),
    onSuccess: invalidate,
  });
}

export function useUpdateEntity(ontologyId: string) {
  const invalidate = useEntityInvalidator(ontologyId);
  return useMutation({
    mutationFn: ({ id, input }: { id: string; input: UpdateEntityInput }) =>
      api.updateEntity(ontologyId, id, input),
    onSuccess: invalidate,
  });
}

export function useDeleteEntity(ontologyId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => api.deleteEntity(ontologyId, id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['ontologies', ontologyId, 'entities'] });
      qc.invalidateQueries({ queryKey: queryKeys.relations(ontologyId) });
    },
  });
}

// ---- Relation instances ----
export function useRelations(ontologyId: string) {
  return useQuery({
    queryKey: queryKeys.relations(ontologyId),
    queryFn: () => api.listRelations(ontologyId),
    enabled: Boolean(ontologyId),
  });
}

export function useCreateRelation(ontologyId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: CreateRelationInput) => api.createRelation(ontologyId, input),
    onSuccess: () => qc.invalidateQueries({ queryKey: queryKeys.relations(ontologyId) }),
  });
}

export function useDeleteRelation(ontologyId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => api.deleteRelation(ontologyId, id),
    onSuccess: () => qc.invalidateQueries({ queryKey: queryKeys.relations(ontologyId) }),
  });
}

// ---- Database schema ----
export function useDatabaseSchema(ontologyId: string) {
  return useQuery({
    queryKey: queryKeys.database(ontologyId),
    queryFn: () => api.getDatabaseSchema(ontologyId),
    enabled: Boolean(ontologyId),
  });
}

export function useGenerateDatabaseSchema(ontologyId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () => api.generateDatabaseSchema(ontologyId),
    onSuccess: (data) => qc.setQueryData(queryKeys.database(ontologyId), data),
  });
}

export function useSaveDatabaseSchema(ontologyId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: SaveDatabaseSchemaInput) => api.saveDatabaseSchema(ontologyId, input),
    onSuccess: (data) => qc.setQueryData(queryKeys.database(ontologyId), data),
  });
}

export function useSubmitDatabaseSchema(ontologyId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () => api.submitDatabaseSchema(ontologyId),
    onSuccess: (data) => qc.setQueryData(queryKeys.database(ontologyId), data),
  });
}
