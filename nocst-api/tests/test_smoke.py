from __future__ import annotations

import os
import tempfile

from fastapi.testclient import TestClient

# Use an isolated temp SQLite DB before importing the app/config.
_tmp = tempfile.NamedTemporaryFile(suffix=".db", delete=False)
os.environ["DATABASE_URL"] = f"sqlite:///{_tmp.name}"

from nocst_api.db import Base, engine  # noqa: E402
from nocst_api.main import app  # noqa: E402

Base.metadata.create_all(bind=engine)
client = TestClient(app)


def test_health():
    r = client.get("/health")
    assert r.status_code == 200
    assert r.json()["status"] == "ok"


def test_full_flow_to_database_schema():
    # Create ontology
    r = client.post("/ontologies", json={"name": "客户关系图谱"})
    assert r.status_code == 201
    oid = r.json()["id"]

    # Two entity types
    a = client.post(f"/ontologies/{oid}/entity-types", json={"label": "人"}).json()
    b = client.post(f"/ontologies/{oid}/entity-types", json={"label": "钱"}).json()

    # Attribute on 人
    client.patch(
        f"/ontologies/{oid}/entity-types/{a['id']}",
        json={
            "attributes": [
                {
                    "id": "att1",
                    "key": "name",
                    "label": "姓名",
                    "datatype": "string",
                    "required": True,
                    "options": [],
                    "order": 0,
                }
            ]
        },
    )

    # Semantic relation 人 拥有 钱
    client.post(
        f"/ontologies/{oid}/relation-types",
        json={
            "label": "拥有",
            "sourceTypeId": a["id"],
            "targetTypeId": b["id"],
            "cardinality": "one_many",
        },
    )

    # Schema payload
    schema = client.get(f"/ontologies/{oid}/schema").json()
    assert len(schema["entityTypes"]) == 2
    assert len(schema["relationTypes"]) == 1

    # Instance with required attribute validation
    bad = client.post(
        f"/ontologies/{oid}/entities", json={"entityTypeId": a["id"], "attributes": {}}
    )
    assert bad.status_code == 422
    good = client.post(
        f"/ontologies/{oid}/entities",
        json={"entityTypeId": a["id"], "attributes": {"name": "张三"}},
    )
    assert good.status_code == 201

    # Generate database schema
    db = client.post(f"/ontologies/{oid}/database/generate").json()
    assert db["status"] == "draft"
    assert db["dialect"] == "postgresql"
    table_names = [t["name"] for t in db["tables"]]
    # 钱 table carries the FK for the 1:N relation
    assert any("CREATE TABLE" in db["sql"] for _ in [0])
    assert len(table_names) == 2

    # Submit
    submitted = client.post(f"/ontologies/{oid}/database/submit").json()
    assert submitted["status"] == "submitted"


def test_generate_requires_entity_types():
    oid = client.post("/ontologies", json={"name": "空本体"}).json()["id"]
    r = client.post(f"/ontologies/{oid}/database/generate")
    assert r.status_code == 422
