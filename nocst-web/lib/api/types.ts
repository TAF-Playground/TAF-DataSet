import type {
  DatabaseSchema,
  EntityInstance,
  EntityType,
  Ontology,
  OntologySchema,
  RelationInstance,
  RelationType,
} from '@/lib/types/ontology';

// ---- DTOs ----
export interface CreateOntologyInput {
  name: string;
  description?: string;
}
export type UpdateOntologyInput = Partial<Pick<Ontology, 'name' | 'description' | 'status'>>;

export interface CreateEntityTypeInput {
  label: string;
  key?: string;
  description?: string;
  color?: string;
  x?: number;
  y?: number;
}
export type UpdateEntityTypeInput = Partial<
  Pick<EntityType, 'label' | 'key' | 'description' | 'color' | 'x' | 'y' | 'attributes'>
>;

export interface CreateRelationTypeInput {
  label: string;
  key?: string;
  sourceTypeId: string;
  targetTypeId: string;
  cardinality?: RelationType['cardinality'];
}
export type UpdateRelationTypeInput = Partial<
  Pick<RelationType, 'label' | 'key' | 'sourceTypeId' | 'targetTypeId' | 'cardinality'>
>;

export interface LayoutPosition {
  entityTypeId: string;
  x: number;
  y: number;
}

export interface CreateEntityInput {
  entityTypeId: string;
  attributes?: Record<string, unknown>;
}
export type UpdateEntityInput = Partial<Pick<EntityInstance, 'attributes'>>;

export interface CreateRelationInput {
  relationTypeId: string;
  sourceEntityId: string;
  targetEntityId: string;
  attributes?: Record<string, unknown>;
}

export interface OntologyApi {
  listOntologies(): Promise<Ontology[]>;
  getOntology(id: string): Promise<Ontology>;
  createOntology(input: CreateOntologyInput): Promise<Ontology>;
  updateOntology(id: string, input: UpdateOntologyInput): Promise<Ontology>;
  deleteOntology(id: string): Promise<void>;

  getSchema(ontologyId: string): Promise<OntologySchema>;

  createEntityType(ontologyId: string, input: CreateEntityTypeInput): Promise<EntityType>;
  updateEntityType(
    ontologyId: string,
    entityTypeId: string,
    input: UpdateEntityTypeInput,
  ): Promise<EntityType>;
  deleteEntityType(ontologyId: string, entityTypeId: string): Promise<void>;
  updateLayout(ontologyId: string, positions: LayoutPosition[]): Promise<void>;

  createRelationType(ontologyId: string, input: CreateRelationTypeInput): Promise<RelationType>;
  updateRelationType(
    ontologyId: string,
    relationTypeId: string,
    input: UpdateRelationTypeInput,
  ): Promise<RelationType>;
  deleteRelationType(ontologyId: string, relationTypeId: string): Promise<void>;

  listEntities(ontologyId: string, entityTypeId?: string): Promise<EntityInstance[]>;
  createEntity(ontologyId: string, input: CreateEntityInput): Promise<EntityInstance>;
  updateEntity(
    ontologyId: string,
    entityId: string,
    input: UpdateEntityInput,
  ): Promise<EntityInstance>;
  deleteEntity(ontologyId: string, entityId: string): Promise<void>;

  listRelations(ontologyId: string): Promise<RelationInstance[]>;
  createRelation(ontologyId: string, input: CreateRelationInput): Promise<RelationInstance>;
  deleteRelation(ontologyId: string, relationId: string): Promise<void>;

  // ---- Database layer ----
  getDatabaseSchema(ontologyId: string): Promise<DatabaseSchema | null>;
  /** Generate (or regenerate) the DB schema from the current ontology. */
  generateDatabaseSchema(ontologyId: string): Promise<DatabaseSchema>;
  saveDatabaseSchema(
    ontologyId: string,
    input: SaveDatabaseSchemaInput,
  ): Promise<DatabaseSchema>;
  submitDatabaseSchema(ontologyId: string): Promise<DatabaseSchema>;
}

export interface SaveDatabaseSchemaInput {
  sql?: string;
  tables?: DatabaseSchema['tables'];
}
