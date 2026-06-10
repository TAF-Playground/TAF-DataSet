from __future__ import annotations

from typing import Any

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy import select
from sqlalchemy.orm import Session

from nocst_api import models, schemas
from nocst_api.db import get_db
from nocst_api.ids import gen_id, now, slugify, slugify_key
from nocst_api.services.db_generate import build_database_schema

router = APIRouter()


# ----------------------------- helpers -----------------------------
def _get_ontology(db: Session, ontology_id: str) -> models.Ontology:
    obj = db.get(models.Ontology, ontology_id)
    if obj is None:
        raise HTTPException(status_code=404, detail="本体不存在")
    return obj


def _get_entity_type(db: Session, ontology_id: str, etid: str) -> models.EntityType:
    obj = db.get(models.EntityType, etid)
    if obj is None or obj.ontology_id != ontology_id:
        raise HTTPException(status_code=404, detail="实体类型不存在")
    return obj


def _get_relation_type(db: Session, ontology_id: str, rid: str) -> models.RelationType:
    obj = db.get(models.RelationType, rid)
    if obj is None or obj.ontology_id != ontology_id:
        raise HTTPException(status_code=404, detail="关系类型不存在")
    return obj


def _entity_types(db: Session, ontology_id: str) -> list[models.EntityType]:
    return list(
        db.scalars(
            select(models.EntityType).where(models.EntityType.ontology_id == ontology_id)
        )
    )


def _validate_attributes(
    entity_type: models.EntityType, attributes: dict[str, Any]
) -> dict[str, Any]:
    defs = {a["key"]: a for a in (entity_type.attributes or [])}
    for key, attr in defs.items():
        if attr.get("required") and (key not in attributes or attributes[key] in (None, "")):
            raise HTTPException(status_code=422, detail=f"缺少必填属性「{attr.get('label', key)}」")
        if (
            attr.get("datatype") == "enum"
            and key in attributes
            and attributes[key] is not None
            and attributes[key] not in (attr.get("options") or [])
        ):
            raise HTTPException(
                status_code=422,
                detail=f"属性「{attr.get('label', key)}」枚举值非法",
            )
    # Drop unknown keys not declared on the entity type.
    return {k: v for k, v in attributes.items() if k in defs}


# ----------------------------- ontologies -----------------------------
@router.get("/ontologies", response_model=list[schemas.OntologyOut])
def list_ontologies(db: Session = Depends(get_db)):
    return list(
        db.scalars(select(models.Ontology).order_by(models.Ontology.updated_at.desc()))
    )


@router.post("/ontologies", response_model=schemas.OntologyOut, status_code=201)
def create_ontology(body: schemas.CreateOntologyInput, db: Session = Depends(get_db)):
    obj = models.Ontology(
        id=gen_id(),
        name=body.name,
        slug=slugify(body.name),
        description=body.description or "",
        status="draft",
    )
    db.add(obj)
    db.commit()
    db.refresh(obj)
    return obj


@router.get("/ontologies/{ontology_id}", response_model=schemas.OntologyOut)
def get_ontology(ontology_id: str, db: Session = Depends(get_db)):
    return _get_ontology(db, ontology_id)


@router.patch("/ontologies/{ontology_id}", response_model=schemas.OntologyOut)
def update_ontology(
    ontology_id: str, body: schemas.UpdateOntologyInput, db: Session = Depends(get_db)
):
    obj = _get_ontology(db, ontology_id)
    data = body.model_dump(exclude_unset=True)
    for field, value in data.items():
        setattr(obj, field, value)
    if "name" in data:
        obj.slug = slugify(obj.name)
    db.commit()
    db.refresh(obj)
    return obj


@router.delete("/ontologies/{ontology_id}", status_code=204)
def delete_ontology(ontology_id: str, db: Session = Depends(get_db)):
    obj = _get_ontology(db, ontology_id)
    # Cascade child rows (instances + generated schema are not ORM-related).
    db.query(models.EntityInstance).filter_by(ontology_id=ontology_id).delete()
    db.query(models.RelationInstance).filter_by(ontology_id=ontology_id).delete()
    db.query(models.DatabaseSchema).filter_by(ontology_id=ontology_id).delete()
    db.delete(obj)
    db.commit()


# ----------------------------- schema payload -----------------------------
@router.get("/ontologies/{ontology_id}/schema", response_model=schemas.OntologySchemaOut)
def get_schema(ontology_id: str, db: Session = Depends(get_db)):
    ontology = _get_ontology(db, ontology_id)
    return {
        "ontology": ontology,
        "entity_types": _entity_types(db, ontology_id),
        "relation_types": list(
            db.scalars(
                select(models.RelationType).where(
                    models.RelationType.ontology_id == ontology_id
                )
            )
        ),
    }


# ----------------------------- entity types -----------------------------
@router.post(
    "/ontologies/{ontology_id}/entity-types",
    response_model=schemas.EntityTypeOut,
    status_code=201,
)
def create_entity_type(
    ontology_id: str, body: schemas.CreateEntityTypeInput, db: Session = Depends(get_db)
):
    _get_ontology(db, ontology_id)
    existing = _entity_types(db, ontology_id)
    key = body.key or slugify_key(body.label, f"entity_{len(existing) + 1}")
    if any(e.key == key for e in existing):
        raise HTTPException(status_code=409, detail=f"实体类型 key「{key}」已存在")
    color = body.color or "#6366f1"
    obj = models.EntityType(
        id=gen_id(),
        ontology_id=ontology_id,
        key=key,
        label=body.label,
        description=body.description or "",
        color=color,
        x=body.x if body.x is not None else 0.0,
        y=body.y if body.y is not None else 0.0,
        attributes=[],
    )
    db.add(obj)
    db.commit()
    db.refresh(obj)
    return obj


@router.patch(
    "/ontologies/{ontology_id}/entity-types/{etid}", response_model=schemas.EntityTypeOut
)
def update_entity_type(
    ontology_id: str,
    etid: str,
    body: schemas.UpdateEntityTypeInput,
    db: Session = Depends(get_db),
):
    obj = _get_entity_type(db, ontology_id, etid)
    data = body.model_dump(exclude_unset=True)
    if "key" in data and data["key"]:
        if any(
            e.key == data["key"] and e.id != etid for e in _entity_types(db, ontology_id)
        ):
            raise HTTPException(status_code=409, detail=f"实体类型 key「{data['key']}」已存在")
    if "attributes" in data and data["attributes"] is not None:
        # Pydantic models -> plain dicts for JSON storage.
        data["attributes"] = [
            a.model_dump() if hasattr(a, "model_dump") else a for a in body.attributes
        ]
    for field, value in data.items():
        setattr(obj, field, value)
    db.commit()
    db.refresh(obj)
    return obj


@router.delete("/ontologies/{ontology_id}/entity-types/{etid}", status_code=204)
def delete_entity_type(ontology_id: str, etid: str, db: Session = Depends(get_db)):
    obj = _get_entity_type(db, ontology_id, etid)
    # Remove relation types referencing this entity type, plus its instances.
    db.query(models.RelationType).filter(
        (models.RelationType.source_type_id == etid)
        | (models.RelationType.target_type_id == etid)
    ).delete(synchronize_session=False)
    db.query(models.EntityInstance).filter_by(entity_type_id=etid).delete()
    db.delete(obj)
    db.commit()


@router.patch("/ontologies/{ontology_id}/layout", status_code=204)
def update_layout(
    ontology_id: str,
    positions: list[schemas.LayoutPosition],
    db: Session = Depends(get_db),
):
    _get_ontology(db, ontology_id)
    by_id = {e.id: e for e in _entity_types(db, ontology_id)}
    for pos in positions:
        et = by_id.get(pos.entity_type_id)
        if et is not None:
            et.x = pos.x
            et.y = pos.y
    db.commit()


# ----------------------------- relation types -----------------------------
@router.post(
    "/ontologies/{ontology_id}/relation-types",
    response_model=schemas.RelationTypeOut,
    status_code=201,
)
def create_relation_type(
    ontology_id: str, body: schemas.CreateRelationTypeInput, db: Session = Depends(get_db)
):
    _get_ontology(db, ontology_id)
    types = {e.id for e in _entity_types(db, ontology_id)}
    if body.source_type_id not in types or body.target_type_id not in types:
        raise HTTPException(status_code=422, detail="源/目标实体类型无效")
    existing = list(
        db.scalars(
            select(models.RelationType).where(models.RelationType.ontology_id == ontology_id)
        )
    )
    key = body.key or slugify_key(body.label, f"relation_{len(existing) + 1}")
    obj = models.RelationType(
        id=gen_id(),
        ontology_id=ontology_id,
        key=key,
        label=body.label,
        source_type_id=body.source_type_id,
        target_type_id=body.target_type_id,
        cardinality=body.cardinality,
    )
    db.add(obj)
    db.commit()
    db.refresh(obj)
    return obj


@router.patch(
    "/ontologies/{ontology_id}/relation-types/{rid}", response_model=schemas.RelationTypeOut
)
def update_relation_type(
    ontology_id: str,
    rid: str,
    body: schemas.UpdateRelationTypeInput,
    db: Session = Depends(get_db),
):
    obj = _get_relation_type(db, ontology_id, rid)
    for field, value in body.model_dump(exclude_unset=True).items():
        setattr(obj, field, value)
    db.commit()
    db.refresh(obj)
    return obj


@router.delete("/ontologies/{ontology_id}/relation-types/{rid}", status_code=204)
def delete_relation_type(ontology_id: str, rid: str, db: Session = Depends(get_db)):
    obj = _get_relation_type(db, ontology_id, rid)
    db.query(models.RelationInstance).filter_by(relation_type_id=rid).delete()
    db.delete(obj)
    db.commit()


# ----------------------------- entity instances -----------------------------
@router.get(
    "/ontologies/{ontology_id}/entities", response_model=list[schemas.EntityInstanceOut]
)
def list_entities(
    ontology_id: str,
    entity_type_id: str | None = Query(default=None, alias="entityTypeId"),
    db: Session = Depends(get_db),
):
    _get_ontology(db, ontology_id)
    stmt = select(models.EntityInstance).where(
        models.EntityInstance.ontology_id == ontology_id
    )
    if entity_type_id:
        stmt = stmt.where(models.EntityInstance.entity_type_id == entity_type_id)
    return list(db.scalars(stmt.order_by(models.EntityInstance.created_at)))


@router.post(
    "/ontologies/{ontology_id}/entities",
    response_model=schemas.EntityInstanceOut,
    status_code=201,
)
def create_entity(
    ontology_id: str, body: schemas.CreateEntityInput, db: Session = Depends(get_db)
):
    _get_ontology(db, ontology_id)
    entity_type = _get_entity_type(db, ontology_id, body.entity_type_id)
    attributes = _validate_attributes(entity_type, body.attributes or {})
    obj = models.EntityInstance(
        id=gen_id(),
        ontology_id=ontology_id,
        entity_type_id=body.entity_type_id,
        attributes=attributes,
    )
    db.add(obj)
    db.commit()
    db.refresh(obj)
    return obj


@router.patch(
    "/ontologies/{ontology_id}/entities/{eid}", response_model=schemas.EntityInstanceOut
)
def update_entity(
    ontology_id: str,
    eid: str,
    body: schemas.UpdateEntityInput,
    db: Session = Depends(get_db),
):
    obj = db.get(models.EntityInstance, eid)
    if obj is None or obj.ontology_id != ontology_id:
        raise HTTPException(status_code=404, detail="实体实例不存在")
    if body.attributes is not None:
        entity_type = _get_entity_type(db, ontology_id, obj.entity_type_id)
        obj.attributes = _validate_attributes(entity_type, body.attributes)
        obj.updated_at = now()
    db.commit()
    db.refresh(obj)
    return obj


@router.delete("/ontologies/{ontology_id}/entities/{eid}", status_code=204)
def delete_entity(ontology_id: str, eid: str, db: Session = Depends(get_db)):
    obj = db.get(models.EntityInstance, eid)
    if obj is None or obj.ontology_id != ontology_id:
        raise HTTPException(status_code=404, detail="实体实例不存在")
    db.query(models.RelationInstance).filter(
        (models.RelationInstance.source_entity_id == eid)
        | (models.RelationInstance.target_entity_id == eid)
    ).delete(synchronize_session=False)
    db.delete(obj)
    db.commit()


# ----------------------------- relation instances -----------------------------
@router.get(
    "/ontologies/{ontology_id}/relations", response_model=list[schemas.RelationInstanceOut]
)
def list_relations(ontology_id: str, db: Session = Depends(get_db)):
    _get_ontology(db, ontology_id)
    return list(
        db.scalars(
            select(models.RelationInstance)
            .where(models.RelationInstance.ontology_id == ontology_id)
            .order_by(models.RelationInstance.created_at)
        )
    )


@router.post(
    "/ontologies/{ontology_id}/relations",
    response_model=schemas.RelationInstanceOut,
    status_code=201,
)
def create_relation(
    ontology_id: str, body: schemas.CreateRelationInput, db: Session = Depends(get_db)
):
    _get_ontology(db, ontology_id)
    _get_relation_type(db, ontology_id, body.relation_type_id)
    obj = models.RelationInstance(
        id=gen_id(),
        ontology_id=ontology_id,
        relation_type_id=body.relation_type_id,
        source_entity_id=body.source_entity_id,
        target_entity_id=body.target_entity_id,
        attributes=body.attributes or {},
    )
    db.add(obj)
    db.commit()
    db.refresh(obj)
    return obj


@router.delete("/ontologies/{ontology_id}/relations/{rid}", status_code=204)
def delete_relation(ontology_id: str, rid: str, db: Session = Depends(get_db)):
    obj = db.get(models.RelationInstance, rid)
    if obj is None or obj.ontology_id != ontology_id:
        raise HTTPException(status_code=404, detail="关系实例不存在")
    db.delete(obj)
    db.commit()


# ----------------------------- database layer -----------------------------
@router.get(
    "/ontologies/{ontology_id}/database",
    response_model=schemas.DatabaseSchemaOut | None,
)
def get_database_schema(ontology_id: str, db: Session = Depends(get_db)):
    _get_ontology(db, ontology_id)
    return db.get(models.DatabaseSchema, ontology_id)


@router.post(
    "/ontologies/{ontology_id}/database/generate",
    response_model=schemas.DatabaseSchemaOut,
)
def generate_database_schema(ontology_id: str, db: Session = Depends(get_db)):
    _get_ontology(db, ontology_id)
    entity_types = _entity_types(db, ontology_id)
    if not entity_types:
        raise HTTPException(status_code=422, detail="请先创建至少一个实体类型，再生成数据库 Schema")
    relation_types = list(
        db.scalars(
            select(models.RelationType).where(models.RelationType.ontology_id == ontology_id)
        )
    )
    tables, sql = build_database_schema(entity_types, relation_types)
    obj = db.get(models.DatabaseSchema, ontology_id)
    if obj is None:
        obj = models.DatabaseSchema(ontology_id=ontology_id)
        db.add(obj)
    obj.dialect = "postgresql"
    obj.tables = tables
    obj.sql = sql
    obj.status = "draft"
    obj.generated_at = now()
    obj.updated_at = now()
    db.commit()
    db.refresh(obj)
    return obj


@router.patch(
    "/ontologies/{ontology_id}/database", response_model=schemas.DatabaseSchemaOut
)
def save_database_schema(
    ontology_id: str,
    body: schemas.SaveDatabaseSchemaInput,
    db: Session = Depends(get_db),
):
    _get_ontology(db, ontology_id)
    obj = db.get(models.DatabaseSchema, ontology_id)
    if obj is None:
        raise HTTPException(status_code=422, detail="请先生成数据库 Schema")
    if body.sql is not None:
        obj.sql = body.sql
    if body.tables is not None:
        obj.tables = [t.model_dump(by_alias=True) for t in body.tables]
    obj.status = "draft"
    obj.updated_at = now()
    db.commit()
    db.refresh(obj)
    return obj


@router.post(
    "/ontologies/{ontology_id}/database/submit", response_model=schemas.DatabaseSchemaOut
)
def submit_database_schema(ontology_id: str, db: Session = Depends(get_db)):
    _get_ontology(db, ontology_id)
    obj = db.get(models.DatabaseSchema, ontology_id)
    if obj is None:
        raise HTTPException(status_code=422, detail="请先生成数据库 Schema")
    obj.status = "submitted"
    obj.updated_at = now()
    db.commit()
    db.refresh(obj)
    return obj
