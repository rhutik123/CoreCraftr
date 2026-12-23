# CoreCraftr Agentic PC Builder — Architecture & Tool Contracts

This document summarizes the implemented agentic PC-building architecture, typed tool layer, safety boundaries, and reproducible evaluation commands.

## Architecture Diagram

```mermaid
flowchart TD
    UI["React / TypeScript UI (/assistant & /builder)"]
    API["Django REST API (/api/agent/session/*)"]
    ORCH["LocalPCBuilderAgent (Single Bounded Orchestrator)"]
    LLM["Optional Gemini / OpenAI Extractor (Auto | Local | API)"]
    TOOLS["ToolDispatcher (Strict 5-Tool Read-Only Allow-List)"]
    RET["HybridRetriever (Hard Filters -> Lexical + Local Vector -> Fusion)"]
    COMP["CompatibilityEngine (Deterministic Rules + Unknown Handling)"]
    CAT["Catalog Service (Canonical Snapshot + Freshness Metadata)"]
    DB[("SQLite / PostgreSQL (Products, Specs, Inventory, AgentSession, AgentToolTrace)")]

    UI --> API
    API --> ORCH
    ORCH -. "Optional NLU Extraction (429/503/Timeout Safe Fallback)" .-> LLM
    ORCH --> TOOLS
    TOOLS --> RET
    TOOLS --> COMP
    TOOLS --> CAT
    RET --> DB
    COMP --> DB
    CAT --> DB
```

### Core Design Rules
- **Single bounded orchestrator:** No multi-agent complexity. `MAX_TURNS = 10`, `MAX_TOTAL_TOOL_CALLS = 40`.
- **LLM never decides compatibility or invents products:** In `auto`/`api` mode, Gemini/OpenAI is used strictly once per turn for structured requirement extraction. On `429`, `503`, timeout, or unconfigured keys, the agent seamlessly falls back to local extraction without breaking the session.
- **Unknown values stay explicit:** Missing specifications remain `null`/`None` and produce `unknown` compatibility checks rather than silent passes.
- **Classic builder preserved:** `/builder` works independently of `/assistant`.

---

## Allow-Listed Read-Only Tool Contracts

All tool calls pass through `ToolDispatcher.execute(...)` in `ai_engine/services/tools.py` and are logged to `AgentToolTrace`.

| Tool | Required Args | Optional Args | Output & Guardrail |
|---|---|---|---|
| `search_catalogue` | — | `query`, `category_slot`, `category_slug`, `hard_filters`, `min_price`, `max_price`, `in_stock_only`, `use_case`, `preferred_brands`, `limit` (max 20) | Active catalogue results only; records `removed_by_reason` counts; hard filters (`socket`, `memory_type`, `form_factor`, `required_brands`, `avoid_brands`, `min_ram_gb`, `min_storage_gb`, `require_igpu`) cannot be bypassed by semantic similarity. |
| `get_product_details` | `product_id` | — | Canonical normalized specs (unknowns `null`), `raw_specs`, price, stock, `spec_source`, `spec_last_verified_at`, and `missing_critical_fields`. |
| `check_compatibility` | `slot_product_ids` | — | Deterministic `CompatibilityEngine` report with `overall_status` and per-rule `rule_id`, `status`, `affected_product_ids`, `observed_values`, `expected_values`, and `message`. |
| `get_inventory` | — (`product_ids` or `category_slot`) | `product_ids` (max 30), `category_slot` | Read-only available quantity, availability status, and `updated_at` freshness timestamp. |
| `compare_products` | `product_ids` (2–6) | `fields` | Normalized side-by-side canonical fields and explicit `missing_product_ids` per row. |

### Negative Error Codes
- `TOOL_NOT_ALLOWED`: Blocks any write/admin tool (`update_inventory`, `alter_price`, `create_order`, `change_role`, etc.) and records `status="blocked"`.
- `UNKNOWN_ARGUMENT`: Rejects unexpected keys (guards against injection/hallucinated args).
- `INVALID_ARGUMENT`: Rejects invalid types, negative prices, or unsupported slots/fields.
- `MISSING_ARGUMENT`: Rejects missing required keys.
- `PRODUCT_NOT_FOUND`: Returns structured error for inactive or nonexistent product IDs.

---

## Hybrid Retrieval Index
- Current scorer: `local-tfidf-ngram-v1` (pure-Python TF-IDF + 3-char n-gram + hardware synonym expansion + cosine similarity).
- Swappable design: Isolated in `ai_engine/services/retrieval.py` behind `INDEX_VERSION`, ready to swap for PostgreSQL `pgvector` or `sentence-transformers` dense embeddings without changing tool or API contracts.

---

## Reproducible Verification & Evaluation Commands

```powershell
# Run automated backend tests (compatibility, retrieval, agent, tools, API, modes)
.\.venv\Scripts\python.exe -m pytest ai_engine/ pc_builder/ -v

# Run versioned evaluation benchmark (emits JSON report + sanitized agent trace)
.\.venv\Scripts\python.exe manage.py run_eval_benchmark

# Build and typecheck React frontend
cd frontend
npm run build
```

Generated evidence artifacts:
- `ai_engine/eval/agent_benchmark_v1.json` (40 natural-language cases + 6 negative tool-safety cases)
- `ai_engine/eval/retrieval_benchmark.json` (20 labelled retrieval cases)
- `ai_engine/eval/reports/latest_benchmark_report.json` (latest measured report)
- `ai_engine/eval/reports/sample_agent_trace.json` (sanitized end-to-end tool trace)
