# nocst-api — 本体服务后端

FastAPI + SQLAlchemy + PostgreSQL。提供本体（知识图谱）建模、实例数据管理，以及由本体自动生成底层数据库 Schema 的接口。JSON 字段统一使用 **camelCase**，与前端 `nocst-web` 的 `OntologyApi` 契约完全一致。

## 快速开始

```bash
cd nocst-api
uv venv && source .venv/bin/activate     # 或 python -m venv .venv
uv pip install -e ".[dev]"               # 或 pip install -e ".[dev]"
cp .env.example .env                     # 默认用 SQLite，零依赖即可启动
uvicorn nocst_api.main:app --reload --port 8000
```

- 交互式文档（Swagger UI）：http://localhost:8000/docs
- ReDoc：http://localhost:8000/redoc
- OpenAPI 规范：http://localhost:8000/openapi.json

### 切换到 PostgreSQL（生产）

```bash
docker compose up -d db
# .env 中设置：
# DATABASE_URL=postgresql+psycopg://nocst:nocst@localhost:5432/nocst
```

开发期通过 `Base.metadata.create_all` 自动建表；生产用 Alembic 迁移（`alembic/`）。

## API 一览

> Base URL: `http://localhost:8000`，所有响应/请求体均为 camelCase JSON。

### Meta
| 方法 | 路径 | 说明 |
| --- | --- | --- |
| GET | `/health` | 健康检查 |
| GET | `/docs` `/redoc` `/openapi.json` | 自动生成的 API 文档 |

### 本体 Ontology
| 方法 | 路径 | 说明 |
| --- | --- | --- |
| GET | `/ontologies` | 本体列表 |
| POST | `/ontologies` | 创建本体 `{name, description?}` |
| GET | `/ontologies/{id}` | 本体详情 |
| PATCH | `/ontologies/{id}` | 更新 `{name?, description?, status?}` |
| DELETE | `/ontologies/{id}` | 删除本体（级联实体/关系/实例/DB Schema） |
| GET | `/ontologies/{id}/schema` | 一次性返回 `{ontology, entityTypes, relationTypes}`（编辑器加载） |

### 实体类型 EntityType（TBox）
| 方法 | 路径 | 说明 |
| --- | --- | --- |
| POST | `/ontologies/{id}/entity-types` | 创建实体类型 `{label, key?, description?, color?, x?, y?}` |
| PATCH | `/ontologies/{id}/entity-types/{etid}` | 更新（含 `attributes` 属性数组） |
| DELETE | `/ontologies/{id}/entity-types/{etid}` | 删除（级联其关系类型与实例） |
| PATCH | `/ontologies/{id}/layout` | 批量保存画布坐标 `[{entityTypeId, x, y}]` |

> 属性（AttributeDef）内嵌在实体类型的 `attributes` 字段：`{id, key, label, datatype(string|text|number|boolean|date|enum), required, options[], order}`。

### 关系类型 RelationType（语义谓词）
| 方法 | 路径 | 说明 |
| --- | --- | --- |
| POST | `/ontologies/{id}/relation-types` | 创建 `{label, key?, sourceTypeId, targetTypeId, cardinality?}` |
| PATCH | `/ontologies/{id}/relation-types/{rid}` | 更新 |
| DELETE | `/ontologies/{id}/relation-types/{rid}` | 删除（级联关系实例） |

> `cardinality`：`one_one` \| `one_many` \| `many_many`，仅用于生成数据库结构；关系本身表示客观世界语义（如「人 拥有 钱」）。

### 实体实例 EntityInstance（ABox）
| 方法 | 路径 | 说明 |
| --- | --- | --- |
| GET | `/ontologies/{id}/entities?entityTypeId=` | 实例列表（可按类型过滤） |
| POST | `/ontologies/{id}/entities` | 创建 `{entityTypeId, attributes}`（按属性定义校验） |
| PATCH | `/ontologies/{id}/entities/{eid}` | 更新 `{attributes}` |
| DELETE | `/ontologies/{id}/entities/{eid}` | 删除（级联其关系实例） |

### 关系实例 RelationInstance
| 方法 | 路径 | 说明 |
| --- | --- | --- |
| GET | `/ontologies/{id}/relations` | 关系实例列表 |
| POST | `/ontologies/{id}/relations` | 创建 `{relationTypeId, sourceEntityId, targetEntityId, attributes?}` |
| DELETE | `/ontologies/{id}/relations/{rid}` | 删除 |

### 数据库层 Database Schema（AI 生成）
| 方法 | 路径 | 说明 |
| --- | --- | --- |
| GET | `/ontologies/{id}/database` | 获取已生成的 DB Schema（无则返回 `null`） |
| POST | `/ontologies/{id}/database/generate` | 由本体推导表/字段/外键 + PostgreSQL DDL，状态 `draft` |
| PATCH | `/ontologies/{id}/database` | 保存编辑后的 `{sql?, tables?}`，状态回到 `draft` |
| POST | `/ontologies/{id}/database/submit` | 提交，状态置为 `submitted` |

> 生成规则：实体类型→表（`id` UUID 主键 + 属性列 + 时间戳），关系→外键：`one_one` 源表唯一 FK、`one_many` 多端 FK、`many_many` 关联表。

## 与前端对接

前端 `lib/api/types.ts` 的 `OntologyApi` 接口与上表一一对应。把 `nocst-web` 里的 `LocalOntologyApi` 换成调用本服务的 `HttpOntologyApi`（base URL 指向本服务）即可，无需改动 UI。

## 后续（已规划，未实现）
认证 / 多租户（org+user+JWT/OIDC）、发布为 MCP 端点（FastMCP，`/mcp/{token}`）、SKILL.md 生成下载、Alembic 正式迁移、系统设置。
