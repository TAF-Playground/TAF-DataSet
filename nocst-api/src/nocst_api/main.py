from __future__ import annotations

from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from nocst_api import models  # noqa: F401  (register tables on Base.metadata)
from nocst_api.api import router
from nocst_api.config import settings
from nocst_api.db import Base, engine


@asynccontextmanager
async def lifespan(_: FastAPI):
    # Dev convenience: auto-create tables. Use Alembic migrations in production.
    Base.metadata.create_all(bind=engine)
    yield


app = FastAPI(
    title="nocst 本体服务 API",
    version="0.1.0",
    description=(
        "本体（知识图谱）建模、实例数据与 AI 数据库 Schema 生成的后端服务。"
        "交互式文档见 /docs，OpenAPI 规范见 /openapi.json。"
    ),
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origin_list,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/health", tags=["meta"])
def health() -> dict[str, str]:
    return {"status": "ok", "app": settings.app_name}


app.include_router(router, tags=["ontology"])
