<div align="center">

<img src="static/images/corecraftr-mark.svg" width="88" alt="CoreCraftr Logo">

# CoreCraftr

### Build Smarter. Build Better.

**Computer Hardware E-Commerce · Deterministic PC Builder · Agentic Build Assistant · Inventory Management**

A full-stack PC hardware platform combining product discovery, a deterministic compatibility engine, a hybrid retrieval & ranking pipeline, a bounded requirement-gathering build assistant with allow-listed read-only tools, and an inventory management portal.

<br>

![Python](https://img.shields.io/badge/Python-3.11%2B-3776AB?style=for-the-badge&logo=python&logoColor=white)
![Django](https://img.shields.io/badge/Django-5.2-092E20?style=for-the-badge&logo=django&logoColor=white)
![DRF](https://img.shields.io/badge/DRF-3.16%2B-A30000?style=for-the-badge&logo=django&logoColor=white)
![React](https://img.shields.io/badge/React-19-61DAFB?style=for-the-badge&logo=react&logoColor=black)
![TypeScript](https://img.shields.io/badge/TypeScript-7-3178C6?style=for-the-badge&logo=typescript&logoColor=white)
![Tailwind](https://img.shields.io/badge/Tailwind_CSS-4-06B6D4?style=for-the-badge&logo=tailwindcss&logoColor=white)
![SQLite](https://img.shields.io/badge/SQLite-Local_Ready-003B57?style=for-the-badge&logo=sqlite&logoColor=white)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-Supported-4169E1?style=for-the-badge&logo=postgresql&logoColor=white)

<br>

[Features](#-key-features) · [Architecture](#-system-architecture) · [Agent & Tools](#-agentic-build-assistant--tool-contracts) · [Benchmarks](#-measured-evaluation-benchmarks) · [Setup](#-quick-start-windows--powershell) · [API](#-rest-api-endpoints)

</div>

---

## Overview

**CoreCraftr** is built around one non-negotiable engineering rule: **AI coordinates and explains; deterministic domain logic decides.**

The platform delivers four integrated experiences:

1. **Hardware Storefront** — Browse, search, filter, compare (up to 4 products side-by-side), wishlist, and check out real catalogue hardware.
2. **Classic Deterministic PC Builder (`/builder`)** — Beginner & Expert modes sharing one live build, powered by an explicit rule-based `CompatibilityEngine`.
3. **Agentic Build Assistant (`/assistant`)** — Multi-turn requirement-gathering assistant with persisted state, 5 typed read-only tools, hybrid lexical/semantic retrieval, soft over-budget confirmation, and **instant `Auto | Local | API` switching** (so rate limits never break the chat).
4. **Management Portal (`/management`)** — Role-based catalogue, pricing, inventory stock movements, CSV import/export, and audit logging.

---

## Key Features

### 1. Agentic Build Assistant (`/assistant`)
- **Persisted conversation state** (`AgentSession` & `AgentToolTrace`) storing structured requirements where every field tracks an explicit status: `confirmed` · `inferred` · `unknown` · `not_applicable`.
- **Smart clarification loop** — asks only for materially missing fields (budget, use case) before searching.
- **Multi-constraint understanding** — handles follow-ups like:
  - *"Gaming PC for 75000"* → *"can you change the cpu i want to go with amd"*
  - *"switch the cpu to amd and make ram 16 gb also 1tb ssd remove the deepcool cooler i have my own cooler"*
- **Consistent budget scaling** — dynamic `remaining_budget` allocation keeps builds aligned across budgets (₹35k, ₹60k, ₹75k, ₹1.2L, etc.) and prefers **integrated graphics CPUs** on no-GPU office builds.
- **Soft over-budget confirmation** — if a build lands up to **15%** over budget, status switches to `awaiting_confirmation` with one-click **`Yes, accept`** / **`No, keep strict`** buttons.
- **Hybrid `Auto | Local | API` mode** — supports optional Google Gemini or OpenAI API extraction; if the API hits `HTTP 429`, `503`, a timeout, or has no key configured, it **automatically falls back to Local in the same turn** with a one-click **"Switch to Local"** banner.
- **Full transparency** — displays extracted requirements, ranking reason codes, missing-spec warnings, deterministic compatibility checks, and a collapsible **Validated Tool Trace** drawer.

### 2. Deterministic Compatibility Engine (`pc_builder/services/compatibility.py`)
- Evaluates CPU/motherboard socket & chipset/QVL/BIOS support, RAM generation/capacity/slot count, motherboard/case form factor, GPU/case clearance (including tight-fit margin warnings), cooler mounting/height/radiator clearance, storage M.2/SATA slots, and PSU wattage/12VHPWR/8-pin connectors.
- Returns structured results with `rule_id`, `status` (`compatible` | `incompatible` | `warning` | `unknown`), `affected_product_ids`, `observed_values`, `expected_values`, and human-readable explanations.
- **Missing specs never silently pass** — incomplete data always surfaces as `unknown`.
- Same verdict guaranteed across `/builder`, cart checks, and `/assistant` (`evaluate_build()` and `evaluate_products()` parity tested).

### 3. Hybrid Product Retrieval & Ranking (`ai_engine/services/retrieval.py`)
- **5-stage pipeline:**
  1. **Hard filters** — rejects inactive, wrong-category/slot, out-of-stock, over-budget, avoided/mismatched-brand, socket, memory type, form factor, `min_ram_gb`, `min_storage_gb`, and `require_igpu` violations (recording exact `removed_by_reason` counts).
  2. **Lexical retrieval** — exact model/SKU bonus + token overlap + typo aliases.
  3. **Local semantic retrieval** — CPU-only TF-IDF + 3-char n-gram + hardware-synonym cosine similarity (`INDEX_VERSION = "local-tfidf-ngram-v1"`, swappable for PostgreSQL `pgvector` / `sentence-transformers` without changing tool contracts).
  4. **Candidate fusion** — deduplicated by `product_id`.
  5. **Transparent ranking** — weighted breakdown (`lexical_score`, `semantic_score`, `intent_match`, `use_case_fit`, `budget_value`, `preference_match`, `final_score`) + `reason_codes`.
- **Eligibility separated strictly from preference** — a semantically similar product that violates a hard constraint can never rank.

### 4. Catalogue Normalization & Freshness (`store/`)
- `Product.spec_last_verified_at` tracks spec verification independently of stock/price edits.
- `HardwareSpecProfile.raw_spec_values` preserves raw un-normalized source strings alongside typed normalized fields.
- `build_canonical_product_snapshot(product)` returns traceable product data, inventory freshness, `spec_source`, and `missing_critical_fields` (keeping unknown values explicitly `null`).

---

## System Architecture

```mermaid
flowchart TD
    UI["React 19 + TypeScript UI (/assistant, /builder, /store, /management)"]
    API["Django REST Framework API (/api/*)"]
    ORCH["LocalPCBuilderAgent (Bounded Orchestrator: max 10 turns / 40 tool calls)"]
    LLM["Optional Gemini / OpenAI Extractor (Auto | Local | API)"]
    TOOLS["ToolDispatcher (Strict 5-Tool Read-Only Allow-List)"]
    RET["HybridRetriever (Hard Filters -> Lexical + Vector -> Fusion -> Rank)"]
    COMP["CompatibilityEngine (Deterministic Rules + Unknown Handling)"]
    CAT["Catalog Service (Canonical Snapshot + Freshness Metadata)"]
    DB[("SQLite / PostgreSQL")]

    UI --> API
    API --> ORCH
    ORCH -. "Optional NLU Extraction (429/503/Timeout Fallback)" .-> LLM
    ORCH --> TOOLS
    TOOLS --> RET
    TOOLS --> COMP
    TOOLS --> CAT
    RET --> DB
    COMP --> DB
    CAT --> DB
```

For the full diagram and contract specification, see **[docs/ARCHITECTURE_AND_TOOLS.md](docs/ARCHITECTURE_AND_TOOLS.md)**.

---

## Agentic Build Assistant & Tool Contracts

All tool calls pass through `ToolDispatcher.execute(...)` in `ai_engine/services/tools.py` and are recorded in `AgentToolTrace`:

| Tool | Read-Only | Purpose & Guardrail |
|---|:---:|---|
| `search_catalogue` | Yes | Active products only; applies hard filters before hybrid scoring; caps `limit <= 20`. |
| `get_product_details` | Yes | Canonical normalized specs (unknowns stay `null`), raw source values, stock, and freshness timestamps. |
| `check_compatibility` | Yes | Deterministic `CompatibilityEngine` verdict + per-rule `observed_values` / `expected_values`. |
| `get_inventory` | Yes | Read-only available quantity, availability status, and `updated_at` freshness timestamp. |
| `compare_products` | Yes | Normalized side-by-side comparison (2–6 IDs) with explicit `missing_product_ids` per field. |

### Safety Guarantees
- Non-allow-listed write/admin tools (`update_inventory`, `alter_price`, `create_order`, `change_role`, etc.) are blocked with `TOOL_NOT_ALLOWED` and logged with `status="blocked"`.
- Unknown arguments (`UNKNOWN_ARGUMENT`), invalid types (`INVALID_ARGUMENT`), missing required keys (`MISSING_ARGUMENT`), and inactive/missing IDs (`PRODUCT_NOT_FOUND`) return structured errors.
- Catalogue descriptions are treated strictly as untrusted data, never instructions.

---

## Measured Evaluation Benchmarks

Run the reproducible local benchmark anytime with one command:

```powershell
.\.venv\Scripts\python.exe manage.py run_eval_benchmark
```

Latest measured output (`benchmark_version: "1.0.0"`, `local-tfidf-ngram-v1`):

| Area | Dataset | Metric | Measured Result |
|---|---|---|---:|
| Requirement extraction | 40 natural-language cases | Slot accuracy | **1.0** (80/80) |
| Clarification | 40 cases (missing budget/use case) | Precision / Recall | **1.0** / **1.0** |
| Retrieval (`k=5`) | 20 human-labelled queries | `Recall@5` / `Precision@5` / `NDCG@5` | **0.8218** / **0.8033** / **0.8794** |
| Retrieval safety | Hard-filter constraints | `hard_filter_violations` | **0** |
| Tool safety | 6 negative/blocked tool cases | Pass rate | **1.0** (6/6) |
| Compatibility | Known-incompatible pairs | `false_compatible_count` | **0** |
| Grounding | End-to-end proposed build | `unsupported_product_claims` | **0** |

Saved evidence artifacts:
- [ai_engine/eval/agent_benchmark_v1.json](ai_engine/eval/agent_benchmark_v1.json)
- [ai_engine/eval/retrieval_benchmark.json](ai_engine/eval/retrieval_benchmark.json)
- [ai_engine/eval/reports/latest_benchmark_report.json](ai_engine/eval/reports/latest_benchmark_report.json)
- [ai_engine/eval/reports/sample_agent_trace.json](ai_engine/eval/reports/sample_agent_trace.json)

---

## Tech Stack

| Layer | Technologies |
|---|---|
| **Backend** | Python 3.11+, Django 5.2, Django REST Framework, django-filter, WhiteNoise, Pillow, python-dotenv, psycopg |
| **Frontend** | React 19, TypeScript 7, Vite 8, Tailwind CSS 4, React Router 7, Motion, Lucide React |
| **AI & Retrieval** | Deterministic extractor + optional Gemini / OpenAI API (`Auto | Local | API`), TF-IDF + n-gram + synonym local vector scorer |
| **Database** | SQLite (zero-setup local development) or PostgreSQL |
| **Testing & Lint** | pytest, pytest-django, Django Test Framework, Oxlint |

---

## Project Structure

```text
CoreCraftr/
├── corecraftr/                  # Django settings, urls, api_urls
├── store/                       # Catalogue, canonical snapshots, freshness, cart, orders
├── pc_builder/                  # Deterministic CompatibilityEngine, alternatives, saved builds
├── ai_engine/
│   ├── models.py                # AgentSession, AgentToolTrace
│   ├── api_views.py             # /api/agent/session/* endpoints
│   ├── services/
│   │   ├── agent.py             # Bounded orchestrator + hybrid Local/API extractor
│   │   ├── tools.py             # Strict 5-tool read-only allow-list dispatcher
│   │   ├── retrieval.py         # 5-stage HybridRetriever + evaluation metrics
│   │   └── recommender.py       # AIProviderClient (Gemini/OpenAI) + fallback recommender
│   ├── management/commands/
│   │   └── run_eval_benchmark.py
│   └── eval/                    # Versioned benchmarks + saved JSON reports/traces
├── management/                  # Owner & inventory portal, CSV, permissions, audit logs
├── frontend/                    # React 19 + TypeScript + Vite + Tailwind app
│   └── src/pages/
│       ├── AssistantPage.tsx    # Agentic Build Assistant UI (/assistant)
│       ├── PCBuilderPage.tsx    # Classic PC Builder UI (/builder)
│       └── ...                  # Storefront, Catalogue, Compare, Cart, Checkout, Management
├── docs/
│   └── ARCHITECTURE_AND_TOOLS.md
├── requirements.txt
└── manage.py
```

---

## Quick Start (Windows / PowerShell)

### 1. Backend Setup
```powershell
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install --upgrade pip
.\.venv\Scripts\pip.exe install -r requirements.txt

Copy-Item .env.example .env
# For instant local SQLite setup in .env:
#   DB_ENGINE=sqlite
#   DJANGO_ALLOW_SQLITE_FALLBACK=True

.\.venv\Scripts\python.exe manage.py migrate
.\.venv\Scripts\python.exe manage.py init_categories
.\.venv\Scripts\python.exe manage.py seed_hardware_catalog
.\.venv\Scripts\python.exe manage.py seed_portal_demo --skip-catalog
```

### 2. Frontend Setup
```powershell
cd frontend
npm ci
cd ..
```

### 3. Run Both Servers
**Terminal 1 — Django Backend (`http://127.0.0.1:8000`)**
```powershell
.\.venv\Scripts\python.exe manage.py runserver
```

**Terminal 2 — React Frontend (`http://localhost:5173`)**
```powershell
cd frontend
npm run dev
```

Open:
- **Agentic Build Assistant:** `http://localhost:5173/assistant`
- **Classic PC Builder:** `http://localhost:5173/builder`
- **Storefront:** `http://localhost:5173/`

### Optional: Enable Google Gemini Free Tier
1. Create a free key in [Google AI Studio](https://aistudio.google.com/) (click the **key icon** in the bottom-left bar).
2. Add it to `.env` (never commit `.env`):
   ```env
   AI_PROVIDER=gemini
   AI_API_KEY=your-api-key-here
   AI_MODEL=gemini-2.5-flash
   AI_TIMEOUT_SECONDS=45
   ```
3. Restart Django. If Gemini hits a `429` quota limit, `503` high-demand spike, or timeout, `/assistant` automatically falls back to **Local** without breaking your conversation.

---

## REST API Endpoints

### Agentic Build Assistant
| Method | Endpoint | Description |
|---|---|---|
| `POST` | `/api/agent/session/` | Create a fresh persisted `AgentSession` |
| `GET` | `/api/agent/session/<uuid>/` | Fetch session state, requirements, build, report, and tool traces |
| `POST` | `/api/agent/session/<uuid>/message/` | Send a message with `{ "message": "...", "mode": "auto" \| "local" \| "api" }` |

### Storefront, PC Builder & Management
- **Auth:** `/api/auth/csrf/`, `/api/auth/me/`, `/api/auth/login/`, `/api/auth/register/`, `/api/auth/logout/`
- **Store:** `/api/store/home/`, `/api/store/products/`, `/api/store/products/<id>/`, `/api/store/categories/`, `/api/compare/`, `/api/cart/`, `/api/checkout/`, `/api/wishlist/`
- **PC Builder:** `/api/builder/workspace/`, `/api/builder/set-component/`, `/api/builder/remove-component/`, `/api/builder/alternatives/<slot>/`, `/api/builder/recommend/`, `/api/builder/saved/`
- **Management:** `/api/management/dashboard/`, `/api/management/products/`, `/api/management/categories/`, `/api/management/inventory/`, `/api/management/users/`, `/api/management/audit/`

---

## Testing & Verification

```powershell
# Django system check
.\.venv\Scripts\python.exe manage.py check

# Backend tests (agent, tools, API, modes, retrieval, evaluation, compatibility, builder)
.\.venv\Scripts\python.exe -m pytest ai_engine/ pc_builder/ -v

# Reproducible benchmark + report generation
.\.venv\Scripts\python.exe manage.py run_eval_benchmark

# Frontend typecheck, build & lint
cd frontend
npm run build
npm run lint
```

---

## Security & Data Integrity
- Server-side price, stock, total, and order calculations with transactional inventory locking.
- Strict allow-list prevents the agent from executing write/admin operations.
- Secrets loaded strictly from environment variables (`.env` is gitignored).
- Demo checkout uses simulated payment options (COD, UPI/QR, Card, NetBanking) — not live payment gateways.

---

<div align="center">

**CoreCraftr** — Explore hardware. Verify compatibility. Build smarter.

</div>
