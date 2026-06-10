from __future__ import annotations

from datetime import datetime
from typing import Any, Literal

from pydantic import BaseModel, ConfigDict
from pydantic.alias_generators import to_camel

AttributeDatatype = Literal["string", "text", "number", "boolean", "date", "enum"]
RelationCardinality = Literal["one_one", "one_many", "many_many"]
OntologyStatus = Literal["draft", "published"]


class CamelModel(BaseModel):
    """Serialize/parse using camelCase keys to match the Next.js frontend types."""

    model_config = ConfigDict(
        alias_generator=to_camel,
        populate_by_name=True,
        from_attributes=True,
    )


# ---------- Ontology ----------
class OntologyOut(CamelModel):
    id: str
    name: str
    slug: str
    description: str
    status: OntologyStatus
    created_at: datetime
    updated_at: datetime


class CreateOntologyInput(CamelModel):
    name: str
    description: str = ""


class UpdateOntologyInput(CamelModel):
    name: str | None = None
    description: str | None = None
    status: OntologyStatus | None = None


# ---------- Attribute / EntityType ----------
class AttributeDef(CamelModel):
    id: str
    key: str
    label: str
    datatype: AttributeDatatype
    required: bool = False
    options: list[str] = []
    order: int = 0


class EntityTypeOut(CamelModel):
    id: str
    ontology_id: str
    key: str
    label: str
    description: str
    color: str
    x: float
    y: float
    attributes: list[AttributeDef] = []


class CreateEntityTypeInput(CamelModel):
    label: str
    key: str | None = None
    description: str | None = None
    color: str | None = None
    x: float | None = None
    y: float | None = None


class UpdateEntityTypeInput(CamelModel):
    label: str | None = None
    key: str | None = None
    description: str | None = None
    color: str | None = None
    x: float | None = None
    y: float | None = None
    attributes: list[AttributeDef] | None = None


class LayoutPosition(CamelModel):
    entity_type_id: str
    x: float
    y: float


# ---------- RelationType ----------
class RelationTypeOut(CamelModel):
    id: str
    ontology_id: str
    key: str
    label: str
    source_type_id: str
    target_type_id: str
    cardinality: RelationCardinality


class CreateRelationTypeInput(CamelModel):
    label: str
    key: str | None = None
    source_type_id: str
    target_type_id: str
    cardinality: RelationCardinality = "one_many"


class UpdateRelationTypeInput(CamelModel):
    label: str | None = None
    key: str | None = None
    source_type_id: str | None = None
    target_type_id: str | None = None
    cardinality: RelationCardinality | None = None


# ---------- Schema payload ----------
class OntologySchemaOut(CamelModel):
    ontology: OntologyOut
    entity_types: list[EntityTypeOut]
    relation_types: list[RelationTypeOut]


# ---------- Instances ----------
class EntityInstanceOut(CamelModel):
    id: str
    ontology_id: str
    entity_type_id: str
    attributes: dict[str, Any]
    created_at: datetime
    updated_at: datetime


class CreateEntityInput(CamelModel):
    entity_type_id: str
    attributes: dict[str, Any] = {}


class UpdateEntityInput(CamelModel):
    attributes: dict[str, Any] | None = None


class RelationInstanceOut(CamelModel):
    id: str
    ontology_id: str
    relation_type_id: str
    source_entity_id: str
    target_entity_id: str
    attributes: dict[str, Any]
    created_at: datetime
    updated_at: datetime


class CreateRelationInput(CamelModel):
    relation_type_id: str
    source_entity_id: str
    target_entity_id: str
    attributes: dict[str, Any] = {}


# ---------- Database layer ----------
class ColumnDef(CamelModel):
    name: str
    type: str
    nullable: bool
    primary_key: bool
    comment: str | None = None


class ForeignKeyDef(CamelModel):
    column: str
    references_table: str
    references_column: str
    predicate: str | None = None


class TableDef(CamelModel):
    name: str
    comment: str | None = None
    entity_type_id: str | None = None
    columns: list[ColumnDef]
    foreign_keys: list[ForeignKeyDef]


class DatabaseSchemaOut(CamelModel):
    ontology_id: str
    dialect: Literal["postgresql"]
    tables: list[TableDef]
    sql: str
    status: Literal["draft", "submitted"]
    generated_at: datetime
    updated_at: datetime


class SaveDatabaseSchemaInput(CamelModel):
    sql: str | None = None
    tables: list[TableDef] | None = None
