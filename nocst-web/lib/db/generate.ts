import type {
  AttributeDatatype,
  ColumnDef,
  ForeignKeyDef,
  OntologySchema,
  TableDef,
} from '@/lib/types/ontology';

// Maps an ontology attribute datatype to a PostgreSQL column type.
function sqlType(datatype: AttributeDatatype): string {
  switch (datatype) {
    case 'string':
      return 'VARCHAR(255)';
    case 'text':
      return 'TEXT';
    case 'number':
      return 'NUMERIC';
    case 'boolean':
      return 'BOOLEAN';
    case 'date':
      return 'DATE';
    case 'enum':
      return 'VARCHAR(64)';
    default:
      return 'TEXT';
  }
}

// Ensure a string is a safe SQL identifier (lowercase, [a-z0-9_], not starting
// with a digit). CJK-only keys slugify to empty/numeric, so fall back gracefully.
function safeIdent(raw: string | undefined, fallback: string): string {
  const cleaned = (raw ?? '')
    .toLowerCase()
    .replace(/[^a-z0-9_]/g, '_')
    .replace(/^_+|_+$/g, '');
  if (!cleaned) return fallback;
  if (/^[0-9]/.test(cleaned)) return `t_${cleaned}`;
  return cleaned;
}

function baseColumns(): ColumnDef[] {
  return [
    { name: 'id', type: 'UUID', nullable: false, primaryKey: true, comment: '主键' },
  ];
}

function timestampColumns(): ColumnDef[] {
  return [
    { name: 'created_at', type: 'TIMESTAMPTZ', nullable: false, primaryKey: false },
    { name: 'updated_at', type: 'TIMESTAMPTZ', nullable: false, primaryKey: false },
  ];
}

/**
 * Derive a relational schema from an ontology. Semantic relations become
 * foreign keys (1:1, 1:N) or join tables (N:N) rather than ER associations:
 *  - 1:1  -> unique FK on the source table
 *  - 1:N  -> FK on the "many" side (the target table)
 *  - N:N  -> a dedicated join table
 */
export function buildDatabaseSchema(schema: OntologySchema): {
  tables: TableDef[];
  sql: string;
} {
  const typeById = new Map(schema.entityTypes.map((e) => [e.id, e]));
  const tableByTypeId = new Map<string, TableDef>();

  // Stable, collision-free table name per entity type.
  const tableNameByTypeId = new Map<string, string>();
  const usedNames = new Set<string>();
  schema.entityTypes.forEach((entityType, index) => {
    let name = safeIdent(entityType.key, `entity_${index + 1}`);
    let suffix = 2;
    const base = name;
    while (usedNames.has(name)) name = `${base}_${suffix++}`;
    usedNames.add(name);
    tableNameByTypeId.set(entityType.id, name);
  });
  const nameOf = (typeId: string, fallback: string) =>
    tableNameByTypeId.get(typeId) ?? fallback;

  const tables: TableDef[] = schema.entityTypes.map((entityType) => {
    const attrColumns: ColumnDef[] = entityType.attributes.map((attr, i) => ({
      name: safeIdent(attr.key, `attr_${i + 1}`),
      type: sqlType(attr.datatype),
      nullable: !attr.required,
      primaryKey: false,
      comment:
        attr.datatype === 'enum' && attr.options.length
          ? `枚举: ${attr.options.join(' | ')}`
          : attr.label,
    }));
    const table: TableDef = {
      name: nameOf(entityType.id, entityType.key),
      comment: entityType.label,
      entityTypeId: entityType.id,
      columns: [...baseColumns(), ...attrColumns, ...timestampColumns()],
      foreignKeys: [],
    };
    tableByTypeId.set(entityType.id, table);
    return table;
  });

  const joinTables: TableDef[] = [];

  for (const relation of schema.relationTypes) {
    const source = typeById.get(relation.sourceTypeId);
    const target = typeById.get(relation.targetTypeId);
    if (!source || !target) continue;

    const sourceName = nameOf(source.id, source.key);
    const targetName = nameOf(target.id, target.key);
    const relKey = safeIdent(relation.key, 'rel');

    if (relation.cardinality === 'many_many') {
      const joinName = `${sourceName}_${relKey}_${targetName}`;
      const columns: ColumnDef[] = [
        { name: `${sourceName}_id`, type: 'UUID', nullable: false, primaryKey: true },
        { name: `${targetName}_id`, type: 'UUID', nullable: false, primaryKey: true },
        ...timestampColumns(),
      ];
      const foreignKeys: ForeignKeyDef[] = [
        {
          column: `${sourceName}_id`,
          referencesTable: sourceName,
          referencesColumn: 'id',
          predicate: relation.label,
        },
        {
          column: `${targetName}_id`,
          referencesTable: targetName,
          referencesColumn: 'id',
          predicate: relation.label,
        },
      ];
      joinTables.push({
        name: joinName,
        comment: `${source.label} ${relation.label} ${target.label}（多对多）`,
        columns,
        foreignKeys,
      });
      continue;
    }

    // 1:1 -> FK on source; 1:N -> FK on the "many" side (target table).
    const ownerTable =
      relation.cardinality === 'one_one'
        ? tableByTypeId.get(source.id)
        : tableByTypeId.get(target.id);
    const referenced = relation.cardinality === 'one_one' ? target : source;
    if (!ownerTable) continue;

    const referencedName = nameOf(referenced.id, referenced.key);
    const fkColumn = `${relKey}_${referencedName}_id`;
    ownerTable.columns.splice(ownerTable.columns.length - 2, 0, {
      name: fkColumn,
      type: 'UUID',
      nullable: true,
      primaryKey: false,
      comment: `关系「${relation.label}」`,
    });
    ownerTable.foreignKeys.push({
      column: fkColumn,
      referencesTable: referencedName,
      referencesColumn: 'id',
      predicate: relation.label,
    });
  }

  const allTables = [...tables, ...joinTables];
  return { tables: allTables, sql: toSql(allTables) };
}

function toSql(tables: TableDef[]): string {
  const blocks: string[] = [];
  for (const table of tables) {
    const lines: string[] = [];
    const pkCols = table.columns.filter((c) => c.primaryKey).map((c) => c.name);
    table.columns.forEach((col) => {
      const parts = [`  ${col.name}`, col.type];
      if (!col.nullable) parts.push('NOT NULL');
      if (col.name === 'id' && col.type === 'UUID') parts.push('DEFAULT gen_random_uuid()');
      lines.push(parts.join(' ') + ',');
    });
    if (pkCols.length) lines.push(`  PRIMARY KEY (${pkCols.join(', ')}),`);
    table.foreignKeys.forEach((fk) => {
      lines.push(
        `  FOREIGN KEY (${fk.column}) REFERENCES ${fk.referencesTable}(${fk.referencesColumn}) ON DELETE CASCADE,`,
      );
    });
    // Drop trailing comma on the final constraint/column line.
    if (lines.length) lines[lines.length - 1] = lines[lines.length - 1].replace(/,\s*$/, '');

    const comment = table.comment ? `-- ${table.comment}\n` : '';
    blocks.push(`${comment}CREATE TABLE ${table.name} (\n${lines.join('\n')}\n);`);
  }
  return blocks.join('\n\n') + (blocks.length ? '\n' : '');
}
