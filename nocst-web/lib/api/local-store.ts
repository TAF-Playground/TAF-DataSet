import { nanoid } from 'nanoid';
import { slugifyKey } from '@/lib/utils';
import { buildDatabaseSchema } from '@/lib/db/generate';
import {
  ENTITY_TYPE_COLORS,
  type DatabaseSchema,
  type EntityInstance,
  type EntityType,
  type Ontology,
  type OntologySchema,
  type RelationInstance,
  type RelationType,
} from '@/lib/types/ontology';
import type {
  CreateEntityInput,
  CreateEntityTypeInput,
  CreateOntologyInput,
  CreateRelationInput,
  CreateRelationTypeInput,
  LayoutPosition,
  OntologyApi,
  SaveDatabaseSchemaInput,
  UpdateEntityInput,
  UpdateEntityTypeInput,
  UpdateOntologyInput,
  UpdateRelationTypeInput,
} from './types';

interface DB {
  ontologies: Ontology[];
  entityTypes: EntityType[];
  relationTypes: RelationType[];
  entities: EntityInstance[];
  relations: RelationInstance[];
  databaseSchemas: DatabaseSchema[];
}

const STORAGE_KEY = 'nocst.ontology.db.v1';

function emptyDB(): DB {
  return {
    ontologies: [],
    entityTypes: [],
    relationTypes: [],
    entities: [],
    relations: [],
    databaseSchemas: [],
  };
}

function now(): string {
  return new Date().toISOString();
}

// Simulate network latency so loading / optimistic states are exercised.
function tick<T>(value: T): Promise<T> {
  return new Promise((resolve) => setTimeout(() => resolve(value), 60));
}

/**
 * Browser localStorage-backed implementation of {@link OntologyApi}.
 * Designed to be swapped for a REST client against the FastAPI backend later —
 * the method signatures match the planned endpoints.
 */
export class LocalOntologyApi implements OntologyApi {
  private read(): DB {
    if (typeof window === 'undefined') return emptyDB();
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (!raw) return emptyDB();
      return { ...emptyDB(), ...(JSON.parse(raw) as DB) };
    } catch {
      return emptyDB();
    }
  }

  private write(db: DB): void {
    if (typeof window === 'undefined') return;
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(db));
  }

  private requireOntology(db: DB, id: string): Ontology {
    const ontology = db.ontologies.find((o) => o.id === id);
    if (!ontology) throw new Error('本体不存在');
    return ontology;
  }

  // ---- Ontologies ----
  async listOntologies(): Promise<Ontology[]> {
    const db = this.read();
    return tick([...db.ontologies].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)));
  }

  async getOntology(id: string): Promise<Ontology> {
    const db = this.read();
    return tick(this.requireOntology(db, id));
  }

  async createOntology(input: CreateOntologyInput): Promise<Ontology> {
    const db = this.read();
    const name = input.name.trim();
    if (!name) throw new Error('请填写本体名称');
    const ontology: Ontology = {
      id: nanoid(),
      name,
      slug: slugifyKey(name) || nanoid(8),
      description: input.description?.trim() ?? '',
      status: 'draft',
      createdAt: now(),
      updatedAt: now(),
    };
    db.ontologies.push(ontology);
    this.write(db);
    return tick(ontology);
  }

  async updateOntology(id: string, input: UpdateOntologyInput): Promise<Ontology> {
    const db = this.read();
    const ontology = this.requireOntology(db, id);
    if (input.name !== undefined) {
      ontology.name = input.name.trim();
      ontology.slug = slugifyKey(ontology.name) || ontology.slug;
    }
    if (input.description !== undefined) ontology.description = input.description.trim();
    if (input.status !== undefined) ontology.status = input.status;
    ontology.updatedAt = now();
    this.write(db);
    return tick(ontology);
  }

  async deleteOntology(id: string): Promise<void> {
    const db = this.read();
    db.ontologies = db.ontologies.filter((o) => o.id !== id);
    db.entityTypes = db.entityTypes.filter((e) => e.ontologyId !== id);
    db.relationTypes = db.relationTypes.filter((r) => r.ontologyId !== id);
    db.entities = db.entities.filter((e) => e.ontologyId !== id);
    db.relations = db.relations.filter((r) => r.ontologyId !== id);
    db.databaseSchemas = db.databaseSchemas.filter((d) => d.ontologyId !== id);
    this.write(db);
    return tick(undefined);
  }

  // ---- Schema ----
  async getSchema(ontologyId: string): Promise<OntologySchema> {
    const db = this.read();
    const ontology = this.requireOntology(db, ontologyId);
    return tick({
      ontology,
      entityTypes: db.entityTypes.filter((e) => e.ontologyId === ontologyId),
      relationTypes: db.relationTypes.filter((r) => r.ontologyId === ontologyId),
    });
  }

  private touchOntology(db: DB, ontologyId: string): void {
    const ontology = db.ontologies.find((o) => o.id === ontologyId);
    if (ontology) ontology.updatedAt = now();
  }

  // ---- Entity types ----
  async createEntityType(
    ontologyId: string,
    input: CreateEntityTypeInput,
  ): Promise<EntityType> {
    const db = this.read();
    this.requireOntology(db, ontologyId);
    const siblings = db.entityTypes.filter((e) => e.ontologyId === ontologyId);
    const label = input.label.trim() || `实体${siblings.length + 1}`;
    const key = slugifyKey(input.key ?? label) || `entity_${siblings.length + 1}`;
    if (siblings.some((e) => e.key === key)) throw new Error(`实体类型 key "${key}" 已存在`);
    const entityType: EntityType = {
      id: nanoid(),
      ontologyId,
      key,
      label,
      description: input.description?.trim() ?? '',
      color: input.color ?? ENTITY_TYPE_COLORS[siblings.length % ENTITY_TYPE_COLORS.length],
      x: input.x ?? 80 + siblings.length * 40,
      y: input.y ?? 80 + siblings.length * 40,
      attributes: [],
    };
    db.entityTypes.push(entityType);
    this.touchOntology(db, ontologyId);
    this.write(db);
    return tick(entityType);
  }

  async updateEntityType(
    ontologyId: string,
    entityTypeId: string,
    input: UpdateEntityTypeInput,
  ): Promise<EntityType> {
    const db = this.read();
    const entityType = db.entityTypes.find(
      (e) => e.id === entityTypeId && e.ontologyId === ontologyId,
    );
    if (!entityType) throw new Error('实体类型不存在');

    if (input.key !== undefined) {
      const key = slugifyKey(input.key);
      if (!key) throw new Error('实体类型 key 不能为空');
      const clash = db.entityTypes.some(
        (e) => e.ontologyId === ontologyId && e.id !== entityTypeId && e.key === key,
      );
      if (clash) throw new Error(`实体类型 key "${key}" 已存在`);
      entityType.key = key;
    }
    if (input.label !== undefined) entityType.label = input.label.trim();
    if (input.description !== undefined) entityType.description = input.description.trim();
    if (input.color !== undefined) entityType.color = input.color;
    if (input.x !== undefined) entityType.x = input.x;
    if (input.y !== undefined) entityType.y = input.y;
    if (input.attributes !== undefined) {
      const keys = new Set<string>();
      input.attributes.forEach((attr, index) => {
        const attrKey = slugifyKey(attr.key);
        if (!attrKey) throw new Error('属性 key 不能为空');
        if (keys.has(attrKey)) throw new Error(`属性 key "${attrKey}" 重复`);
        keys.add(attrKey);
        attr.key = attrKey;
        attr.order = index;
        if (attr.datatype === 'enum' && attr.options.filter(Boolean).length === 0) {
          throw new Error(`枚举属性 "${attr.label || attrKey}" 至少需要一个选项`);
        }
      });
      entityType.attributes = input.attributes;
    }
    this.touchOntology(db, ontologyId);
    this.write(db);
    return tick(entityType);
  }

  async deleteEntityType(ontologyId: string, entityTypeId: string): Promise<void> {
    const db = this.read();
    db.entityTypes = db.entityTypes.filter(
      (e) => !(e.id === entityTypeId && e.ontologyId === ontologyId),
    );
    // Cascade: drop relation types and instances referencing this entity type.
    const removedRelationTypeIds = db.relationTypes
      .filter((r) => r.sourceTypeId === entityTypeId || r.targetTypeId === entityTypeId)
      .map((r) => r.id);
    db.relationTypes = db.relationTypes.filter(
      (r) => !removedRelationTypeIds.includes(r.id),
    );
    const removedEntityIds = db.entities
      .filter((e) => e.entityTypeId === entityTypeId)
      .map((e) => e.id);
    db.entities = db.entities.filter((e) => e.entityTypeId !== entityTypeId);
    db.relations = db.relations.filter(
      (r) =>
        !removedRelationTypeIds.includes(r.relationTypeId) &&
        !removedEntityIds.includes(r.sourceEntityId) &&
        !removedEntityIds.includes(r.targetEntityId),
    );
    this.touchOntology(db, ontologyId);
    this.write(db);
    return tick(undefined);
  }

  async updateLayout(ontologyId: string, positions: LayoutPosition[]): Promise<void> {
    const db = this.read();
    const byId = new Map(positions.map((p) => [p.entityTypeId, p]));
    db.entityTypes.forEach((e) => {
      const pos = byId.get(e.id);
      if (pos && e.ontologyId === ontologyId) {
        e.x = pos.x;
        e.y = pos.y;
      }
    });
    this.write(db);
    return tick(undefined);
  }

  // ---- Relation types ----
  async createRelationType(
    ontologyId: string,
    input: CreateRelationTypeInput,
  ): Promise<RelationType> {
    const db = this.read();
    this.requireOntology(db, ontologyId);
    const types = db.entityTypes.filter((e) => e.ontologyId === ontologyId);
    if (!types.some((e) => e.id === input.sourceTypeId))
      throw new Error('关系的源实体类型无效');
    if (!types.some((e) => e.id === input.targetTypeId))
      throw new Error('关系的目标实体类型无效');
    const siblings = db.relationTypes.filter((r) => r.ontologyId === ontologyId);
    const label = input.label.trim() || `关系${siblings.length + 1}`;
    const key = slugifyKey(input.key ?? label) || `relation_${siblings.length + 1}`;
    if (siblings.some((r) => r.key === key)) throw new Error(`关系类型 key "${key}" 已存在`);
    const relationType: RelationType = {
      id: nanoid(),
      ontologyId,
      key,
      label,
      sourceTypeId: input.sourceTypeId,
      targetTypeId: input.targetTypeId,
      cardinality: input.cardinality ?? 'one_many',
    };
    db.relationTypes.push(relationType);
    this.touchOntology(db, ontologyId);
    this.write(db);
    return tick(relationType);
  }

  async updateRelationType(
    ontologyId: string,
    relationTypeId: string,
    input: UpdateRelationTypeInput,
  ): Promise<RelationType> {
    const db = this.read();
    const relationType = db.relationTypes.find(
      (r) => r.id === relationTypeId && r.ontologyId === ontologyId,
    );
    if (!relationType) throw new Error('关系类型不存在');
    const types = db.entityTypes.filter((e) => e.ontologyId === ontologyId);
    if (input.key !== undefined) {
      const key = slugifyKey(input.key);
      if (!key) throw new Error('关系类型 key 不能为空');
      const clash = db.relationTypes.some(
        (r) => r.ontologyId === ontologyId && r.id !== relationTypeId && r.key === key,
      );
      if (clash) throw new Error(`关系类型 key "${key}" 已存在`);
      relationType.key = key;
    }
    if (input.sourceTypeId !== undefined) {
      if (!types.some((e) => e.id === input.sourceTypeId)) throw new Error('关系的源实体类型无效');
      relationType.sourceTypeId = input.sourceTypeId;
    }
    if (input.targetTypeId !== undefined) {
      if (!types.some((e) => e.id === input.targetTypeId)) throw new Error('关系的目标实体类型无效');
      relationType.targetTypeId = input.targetTypeId;
    }
    if (input.label !== undefined) relationType.label = input.label.trim();
    if (input.cardinality !== undefined) relationType.cardinality = input.cardinality;
    this.touchOntology(db, ontologyId);
    this.write(db);
    return tick(relationType);
  }

  async deleteRelationType(ontologyId: string, relationTypeId: string): Promise<void> {
    const db = this.read();
    db.relationTypes = db.relationTypes.filter(
      (r) => !(r.id === relationTypeId && r.ontologyId === ontologyId),
    );
    db.relations = db.relations.filter((r) => r.relationTypeId !== relationTypeId);
    this.touchOntology(db, ontologyId);
    this.write(db);
    return tick(undefined);
  }

  // ---- Entity instances ----
  private validateAttributes(
    entityType: EntityType,
    attributes: Record<string, unknown>,
  ): Record<string, unknown> {
    const clean: Record<string, unknown> = {};
    for (const def of entityType.attributes) {
      const value = attributes[def.key];
      if (value === undefined || value === null || value === '') {
        if (def.required) throw new Error(`属性 "${def.label}" 为必填`);
        continue;
      }
      if (def.datatype === 'number' && Number.isNaN(Number(value))) {
        throw new Error(`属性 "${def.label}" 必须是数字`);
      }
      if (def.datatype === 'enum' && !def.options.includes(String(value))) {
        throw new Error(`属性 "${def.label}" 的值不在枚举范围内`);
      }
      clean[def.key] = def.datatype === 'number' ? Number(value) : value;
    }
    return clean;
  }

  async listEntities(ontologyId: string, entityTypeId?: string): Promise<EntityInstance[]> {
    const db = this.read();
    return tick(
      db.entities.filter(
        (e) =>
          e.ontologyId === ontologyId &&
          (entityTypeId ? e.entityTypeId === entityTypeId : true),
      ),
    );
  }

  async createEntity(ontologyId: string, input: CreateEntityInput): Promise<EntityInstance> {
    const db = this.read();
    this.requireOntology(db, ontologyId);
    const entityType = db.entityTypes.find(
      (e) => e.id === input.entityTypeId && e.ontologyId === ontologyId,
    );
    if (!entityType) throw new Error('实体类型不存在');
    const entity: EntityInstance = {
      id: nanoid(),
      ontologyId,
      entityTypeId: input.entityTypeId,
      attributes: this.validateAttributes(entityType, input.attributes ?? {}),
      createdAt: now(),
      updatedAt: now(),
    };
    db.entities.push(entity);
    this.touchOntology(db, ontologyId);
    this.write(db);
    return tick(entity);
  }

  async updateEntity(
    ontologyId: string,
    entityId: string,
    input: UpdateEntityInput,
  ): Promise<EntityInstance> {
    const db = this.read();
    const entity = db.entities.find((e) => e.id === entityId && e.ontologyId === ontologyId);
    if (!entity) throw new Error('实体不存在');
    if (input.attributes !== undefined) {
      const entityType = db.entityTypes.find((e) => e.id === entity.entityTypeId);
      if (!entityType) throw new Error('实体类型不存在');
      entity.attributes = this.validateAttributes(entityType, input.attributes);
    }
    entity.updatedAt = now();
    this.touchOntology(db, ontologyId);
    this.write(db);
    return tick(entity);
  }

  async deleteEntity(ontologyId: string, entityId: string): Promise<void> {
    const db = this.read();
    db.entities = db.entities.filter((e) => !(e.id === entityId && e.ontologyId === ontologyId));
    db.relations = db.relations.filter(
      (r) => r.sourceEntityId !== entityId && r.targetEntityId !== entityId,
    );
    this.touchOntology(db, ontologyId);
    this.write(db);
    return tick(undefined);
  }

  // ---- Relation instances ----
  async listRelations(ontologyId: string): Promise<RelationInstance[]> {
    const db = this.read();
    return tick(db.relations.filter((r) => r.ontologyId === ontologyId));
  }

  async createRelation(ontologyId: string, input: CreateRelationInput): Promise<RelationInstance> {
    const db = this.read();
    this.requireOntology(db, ontologyId);
    const relationType = db.relationTypes.find(
      (r) => r.id === input.relationTypeId && r.ontologyId === ontologyId,
    );
    if (!relationType) throw new Error('关系类型不存在');
    const source = db.entities.find((e) => e.id === input.sourceEntityId);
    const target = db.entities.find((e) => e.id === input.targetEntityId);
    if (!source || source.entityTypeId !== relationType.sourceTypeId)
      throw new Error('源实体与关系定义不匹配');
    if (!target || target.entityTypeId !== relationType.targetTypeId)
      throw new Error('目标实体与关系定义不匹配');
    const relation: RelationInstance = {
      id: nanoid(),
      ontologyId,
      relationTypeId: input.relationTypeId,
      sourceEntityId: input.sourceEntityId,
      targetEntityId: input.targetEntityId,
      attributes: input.attributes ?? {},
      createdAt: now(),
      updatedAt: now(),
    };
    db.relations.push(relation);
    this.touchOntology(db, ontologyId);
    this.write(db);
    return tick(relation);
  }

  async deleteRelation(ontologyId: string, relationId: string): Promise<void> {
    const db = this.read();
    db.relations = db.relations.filter(
      (r) => !(r.id === relationId && r.ontologyId === ontologyId),
    );
    this.touchOntology(db, ontologyId);
    this.write(db);
    return tick(undefined);
  }

  // ---- Database layer ----
  async getDatabaseSchema(ontologyId: string): Promise<DatabaseSchema | null> {
    const db = this.read();
    return tick(db.databaseSchemas.find((d) => d.ontologyId === ontologyId) ?? null);
  }

  async generateDatabaseSchema(ontologyId: string): Promise<DatabaseSchema> {
    const db = this.read();
    const ontology = this.requireOntology(db, ontologyId);
    const schema: OntologySchema = {
      ontology,
      entityTypes: db.entityTypes.filter((e) => e.ontologyId === ontologyId),
      relationTypes: db.relationTypes.filter((r) => r.ontologyId === ontologyId),
    };
    if (schema.entityTypes.length === 0) {
      throw new Error('请先创建至少一个实体类型，再生成数据库 Schema');
    }
    const { tables, sql } = buildDatabaseSchema(schema);
    const existing = db.databaseSchemas.find((d) => d.ontologyId === ontologyId);
    const next: DatabaseSchema = {
      ontologyId,
      dialect: 'postgresql',
      tables,
      sql,
      status: 'draft',
      generatedAt: now(),
      updatedAt: now(),
    };
    if (existing) {
      Object.assign(existing, next);
    } else {
      db.databaseSchemas.push(next);
    }
    this.write(db);
    return tick(next);
  }

  async saveDatabaseSchema(
    ontologyId: string,
    input: SaveDatabaseSchemaInput,
  ): Promise<DatabaseSchema> {
    const db = this.read();
    const existing = db.databaseSchemas.find((d) => d.ontologyId === ontologyId);
    if (!existing) throw new Error('请先生成数据库 Schema');
    if (input.sql !== undefined) existing.sql = input.sql;
    if (input.tables !== undefined) existing.tables = input.tables;
    existing.status = 'draft';
    existing.updatedAt = now();
    this.write(db);
    return tick(existing);
  }

  async submitDatabaseSchema(ontologyId: string): Promise<DatabaseSchema> {
    const db = this.read();
    const existing = db.databaseSchemas.find((d) => d.ontologyId === ontologyId);
    if (!existing) throw new Error('请先生成数据库 Schema');
    existing.status = 'submitted';
    existing.updatedAt = now();
    this.write(db);
    return tick(existing);
  }
}
