// Domain model for the ontology development module.
// Mirrors the planned FastAPI / PostgreSQL backend so the local data layer
// can later be swapped for the real REST API without touching the UI.

export type AttributeDatatype =
  | 'string'
  | 'text'
  | 'number'
  | 'boolean'
  | 'date'
  | 'enum';

export const ATTRIBUTE_DATATYPES: { value: AttributeDatatype; label: string }[] = [
  { value: 'string', label: '短文本 (string)' },
  { value: 'text', label: '长文本 (text)' },
  { value: 'number', label: '数字 (number)' },
  { value: 'boolean', label: '布尔 (boolean)' },
  { value: 'date', label: '日期 (date)' },
  { value: 'enum', label: '枚举 (enum)' },
];

export type RelationCardinality = 'one_one' | 'one_many' | 'many_many';

export const RELATION_CARDINALITIES: { value: RelationCardinality; label: string }[] = [
  { value: 'one_one', label: '一对一 (1:1)' },
  { value: 'one_many', label: '一对多 (1:N)' },
  { value: 'many_many', label: '多对多 (N:N)' },
];

export interface AttributeDef {
  id: string;
  key: string;
  label: string;
  datatype: AttributeDatatype;
  required: boolean;
  /** Allowed values when datatype === 'enum'. */
  options: string[];
  order: number;
}

export interface EntityType {
  id: string;
  ontologyId: string;
  key: string;
  label: string;
  description: string;
  color: string;
  x: number;
  y: number;
  attributes: AttributeDef[];
}

export interface RelationType {
  id: string;
  ontologyId: string;
  key: string;
  label: string;
  sourceTypeId: string;
  targetTypeId: string;
  cardinality: RelationCardinality;
}

export interface Ontology {
  id: string;
  name: string;
  slug: string;
  description: string;
  status: 'draft' | 'published';
  createdAt: string;
  updatedAt: string;
}

/** Full schema payload returned by GET /ontologies/{id}/schema. */
export interface OntologySchema {
  ontology: Ontology;
  entityTypes: EntityType[];
  relationTypes: RelationType[];
}

// ----- Instance layer (ABox) -----

export interface EntityInstance {
  id: string;
  ontologyId: string;
  entityTypeId: string;
  /** Attribute values keyed by AttributeDef.key. */
  attributes: Record<string, unknown>;
  createdAt: string;
  updatedAt: string;
}

export interface RelationInstance {
  id: string;
  ontologyId: string;
  relationTypeId: string;
  sourceEntityId: string;
  targetEntityId: string;
  attributes: Record<string, unknown>;
  createdAt: string;
  updatedAt: string;
}

export const ENTITY_TYPE_COLORS = [
  '#6366f1',
  '#06b6d4',
  '#10b981',
  '#f59e0b',
  '#ef4444',
  '#ec4899',
  '#8b5cf6',
  '#14b8a6',
];

// ----- Database layer -----
// The ontology is the conceptual model of the real world; the database is the
// physical layer generated from it (entity types -> tables, attributes ->
// columns, semantic relations -> foreign keys / join tables).

export type SqlDialect = 'postgresql';

export interface ColumnDef {
  name: string;
  type: string;
  nullable: boolean;
  primaryKey: boolean;
  comment?: string;
}

export interface ForeignKeyDef {
  column: string;
  referencesTable: string;
  referencesColumn: string;
  /** Human-readable predicate this FK represents, e.g. "拥有". */
  predicate?: string;
}

export interface TableDef {
  name: string;
  comment?: string;
  /** Entity type this table was generated from (absent for join tables). */
  entityTypeId?: string;
  columns: ColumnDef[];
  foreignKeys: ForeignKeyDef[];
}

export interface DatabaseSchema {
  ontologyId: string;
  dialect: SqlDialect;
  tables: TableDef[];
  sql: string;
  status: 'draft' | 'submitted';
  generatedAt: string;
  updatedAt: string;
}

