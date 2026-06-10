import { LocalOntologyApi } from './local-store';
import type { OntologyApi } from './types';

// Active API implementation. Swap `LocalOntologyApi` for a REST client
// (against the FastAPI backend) without touching the UI layer.
export const api: OntologyApi = new LocalOntologyApi();

export const queryKeys = {
  ontologies: ['ontologies'] as const,
  ontology: (id: string) => ['ontologies', id] as const,
  schema: (id: string) => ['ontologies', id, 'schema'] as const,
  entities: (id: string, entityTypeId?: string) =>
    ['ontologies', id, 'entities', entityTypeId ?? 'all'] as const,
  relations: (id: string) => ['ontologies', id, 'relations'] as const,
  database: (id: string) => ['ontologies', id, 'database'] as const,
};

export * from './types';
