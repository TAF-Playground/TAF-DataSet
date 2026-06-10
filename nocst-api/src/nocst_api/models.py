from __future__ import annotations

from datetime import datetime

from sqlalchemy import JSON, Float, ForeignKey, String, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from nocst_api.db import Base
from nocst_api.ids import gen_id, now


class Ontology(Base):
    __tablename__ = "ontologies"

    id: Mapped[str] = mapped_column(String(32), primary_key=True, default=gen_id)
    name: Mapped[str] = mapped_column(String(255))
    slug: Mapped[str] = mapped_column(String(255))
    description: Mapped[str] = mapped_column(Text, default="")
    status: Mapped[str] = mapped_column(String(16), default="draft")  # draft | published
    created_at: Mapped[datetime] = mapped_column(default=now)
    updated_at: Mapped[datetime] = mapped_column(default=now, onupdate=now)

    entity_types: Mapped[list[EntityType]] = relationship(
        back_populates="ontology", cascade="all, delete-orphan"
    )
    relation_types: Mapped[list[RelationType]] = relationship(
        back_populates="ontology", cascade="all, delete-orphan"
    )


class EntityType(Base):
    __tablename__ = "entity_types"

    id: Mapped[str] = mapped_column(String(32), primary_key=True, default=gen_id)
    ontology_id: Mapped[str] = mapped_column(ForeignKey("ontologies.id", ondelete="CASCADE"))
    key: Mapped[str] = mapped_column(String(128))
    label: Mapped[str] = mapped_column(String(255))
    description: Mapped[str] = mapped_column(Text, default="")
    color: Mapped[str] = mapped_column(String(16), default="#6366f1")
    x: Mapped[float] = mapped_column(Float, default=0.0)
    y: Mapped[float] = mapped_column(Float, default=0.0)
    # List[AttributeDef] stored inline (mirrors the frontend EntityType payload).
    attributes: Mapped[list] = mapped_column(JSON, default=list)

    ontology: Mapped[Ontology] = relationship(back_populates="entity_types")


class RelationType(Base):
    __tablename__ = "relation_types"

    id: Mapped[str] = mapped_column(String(32), primary_key=True, default=gen_id)
    ontology_id: Mapped[str] = mapped_column(ForeignKey("ontologies.id", ondelete="CASCADE"))
    key: Mapped[str] = mapped_column(String(128))
    label: Mapped[str] = mapped_column(String(255))
    source_type_id: Mapped[str] = mapped_column(String(32))
    target_type_id: Mapped[str] = mapped_column(String(32))
    cardinality: Mapped[str] = mapped_column(String(16), default="one_many")

    ontology: Mapped[Ontology] = relationship(back_populates="relation_types")


class EntityInstance(Base):
    __tablename__ = "entities"

    id: Mapped[str] = mapped_column(String(32), primary_key=True, default=gen_id)
    ontology_id: Mapped[str] = mapped_column(ForeignKey("ontologies.id", ondelete="CASCADE"))
    entity_type_id: Mapped[str] = mapped_column(String(32))
    attributes: Mapped[dict] = mapped_column(JSON, default=dict)
    created_at: Mapped[datetime] = mapped_column(default=now)
    updated_at: Mapped[datetime] = mapped_column(default=now, onupdate=now)


class RelationInstance(Base):
    __tablename__ = "relations"

    id: Mapped[str] = mapped_column(String(32), primary_key=True, default=gen_id)
    ontology_id: Mapped[str] = mapped_column(ForeignKey("ontologies.id", ondelete="CASCADE"))
    relation_type_id: Mapped[str] = mapped_column(String(32))
    source_entity_id: Mapped[str] = mapped_column(String(32))
    target_entity_id: Mapped[str] = mapped_column(String(32))
    attributes: Mapped[dict] = mapped_column(JSON, default=dict)
    created_at: Mapped[datetime] = mapped_column(default=now)
    updated_at: Mapped[datetime] = mapped_column(default=now, onupdate=now)


class DatabaseSchema(Base):
    __tablename__ = "database_schemas"

    ontology_id: Mapped[str] = mapped_column(
        ForeignKey("ontologies.id", ondelete="CASCADE"), primary_key=True
    )
    dialect: Mapped[str] = mapped_column(String(32), default="postgresql")
    tables: Mapped[list] = mapped_column(JSON, default=list)
    sql: Mapped[str] = mapped_column(Text, default="")
    status: Mapped[str] = mapped_column(String(16), default="draft")  # draft | submitted
    generated_at: Mapped[datetime] = mapped_column(default=now)
    updated_at: Mapped[datetime] = mapped_column(default=now, onupdate=now)
