"""Derive a relational schema from an ontology.

Ported from the frontend `lib/db/generate.ts`. Semantic relations become
foreign keys (1:1, 1:N) or join tables (N:N) rather than ER associations:
  - 1:1  -> unique FK on the source table
  - 1:N  -> FK on the "many" side (the target table)
  - N:N  -> a dedicated join table
"""

from __future__ import annotations

import re

from nocst_api.models import EntityType, RelationType

_SQL_TYPES = {
    "string": "VARCHAR(255)",
    "text": "TEXT",
    "number": "NUMERIC",
    "boolean": "BOOLEAN",
    "date": "DATE",
    "enum": "VARCHAR(64)",
}


def _sql_type(datatype: str) -> str:
    return _SQL_TYPES.get(datatype, "TEXT")


def _safe_ident(raw: str | None, fallback: str) -> str:
    """Valid SQL identifier (lowercase [a-z0-9_], not starting with a digit)."""
    cleaned = re.sub(r"[^a-z0-9_]", "_", (raw or "").lower()).strip("_")
    if not cleaned:
        return fallback
    if cleaned[0].isdigit():
        return f"t_{cleaned}"
    return cleaned


def _base_columns() -> list[dict]:
    return [
        {
            "name": "id",
            "type": "UUID",
            "nullable": False,
            "primaryKey": True,
            "comment": "主键",
        }
    ]


def _timestamp_columns() -> list[dict]:
    return [
        {"name": "created_at", "type": "TIMESTAMPTZ", "nullable": False, "primaryKey": False},
        {"name": "updated_at", "type": "TIMESTAMPTZ", "nullable": False, "primaryKey": False},
    ]


def build_database_schema(
    entity_types: list[EntityType], relation_types: list[RelationType]
) -> tuple[list[dict], str]:
    type_by_id = {e.id: e for e in entity_types}
    table_by_type_id: dict[str, dict] = {}

    # Stable, collision-free table name per entity type.
    table_name_by_type_id: dict[str, str] = {}
    used: set[str] = set()
    for index, et in enumerate(entity_types):
        name = _safe_ident(et.key, f"entity_{index + 1}")
        base = name
        suffix = 2
        while name in used:
            name = f"{base}_{suffix}"
            suffix += 1
        used.add(name)
        table_name_by_type_id[et.id] = name

    def name_of(type_id: str, fallback: str) -> str:
        return table_name_by_type_id.get(type_id, fallback)

    tables: list[dict] = []
    for et in entity_types:
        attr_columns = []
        for i, attr in enumerate(et.attributes or []):
            datatype = attr.get("datatype", "string")
            options = attr.get("options") or []
            comment = (
                f"枚举: {' | '.join(options)}"
                if datatype == "enum" and options
                else attr.get("label")
            )
            attr_columns.append(
                {
                    "name": _safe_ident(attr.get("key"), f"attr_{i + 1}"),
                    "type": _sql_type(datatype),
                    "nullable": not attr.get("required", False),
                    "primaryKey": False,
                    "comment": comment,
                }
            )
        table = {
            "name": name_of(et.id, et.key),
            "comment": et.label,
            "entityTypeId": et.id,
            "columns": [*_base_columns(), *attr_columns, *_timestamp_columns()],
            "foreignKeys": [],
        }
        table_by_type_id[et.id] = table
        tables.append(table)

    join_tables: list[dict] = []
    for rel in relation_types:
        source = type_by_id.get(rel.source_type_id)
        target = type_by_id.get(rel.target_type_id)
        if not source or not target:
            continue

        source_name = name_of(source.id, source.key)
        target_name = name_of(target.id, target.key)
        rel_key = _safe_ident(rel.key, "rel")

        if rel.cardinality == "many_many":
            columns = [
                {
                    "name": f"{source_name}_id",
                    "type": "UUID",
                    "nullable": False,
                    "primaryKey": True,
                },
                {
                    "name": f"{target_name}_id",
                    "type": "UUID",
                    "nullable": False,
                    "primaryKey": True,
                },
                *_timestamp_columns(),
            ]
            foreign_keys = [
                {
                    "column": f"{source_name}_id",
                    "referencesTable": source_name,
                    "referencesColumn": "id",
                    "predicate": rel.label,
                },
                {
                    "column": f"{target_name}_id",
                    "referencesTable": target_name,
                    "referencesColumn": "id",
                    "predicate": rel.label,
                },
            ]
            join_tables.append(
                {
                    "name": f"{source_name}_{rel_key}_{target_name}",
                    "comment": f"{source.label} {rel.label} {target.label}（多对多）",
                    "columns": columns,
                    "foreignKeys": foreign_keys,
                }
            )
            continue

        # 1:1 -> FK on source; 1:N -> FK on the "many" side (target table).
        if rel.cardinality == "one_one":
            owner = table_by_type_id.get(source.id)
            referenced = target
        else:
            owner = table_by_type_id.get(target.id)
            referenced = source
        if owner is None:
            continue

        referenced_name = name_of(referenced.id, referenced.key)
        fk_column = f"{rel_key}_{referenced_name}_id"
        owner["columns"].insert(
            len(owner["columns"]) - 2,
            {
                "name": fk_column,
                "type": "UUID",
                "nullable": True,
                "primaryKey": False,
                "comment": f"关系「{rel.label}」",
            },
        )
        owner["foreignKeys"].append(
            {
                "column": fk_column,
                "referencesTable": referenced_name,
                "referencesColumn": "id",
                "predicate": rel.label,
            }
        )

    all_tables = [*tables, *join_tables]
    return all_tables, _to_sql(all_tables)


def _to_sql(tables: list[dict]) -> str:
    blocks: list[str] = []
    for table in tables:
        lines: list[str] = []
        pk_cols = [c["name"] for c in table["columns"] if c["primaryKey"]]
        for col in table["columns"]:
            parts = [f"  {col['name']}", col["type"]]
            if not col["nullable"]:
                parts.append("NOT NULL")
            if col["name"] == "id" and col["type"] == "UUID":
                parts.append("DEFAULT gen_random_uuid()")
            lines.append(" ".join(parts) + ",")
        if pk_cols:
            lines.append(f"  PRIMARY KEY ({', '.join(pk_cols)}),")
        for fk in table["foreignKeys"]:
            lines.append(
                f"  FOREIGN KEY ({fk['column']}) REFERENCES "
                f"{fk['referencesTable']}({fk['referencesColumn']}) ON DELETE CASCADE,"
            )
        if lines:
            lines[-1] = re.sub(r",\s*$", "", lines[-1])
        comment = f"-- {table['comment']}\n" if table.get("comment") else ""
        blocks.append(f"{comment}CREATE TABLE {table['name']} (\n" + "\n".join(lines) + "\n);")
    return "\n\n".join(blocks) + ("\n" if blocks else "")
