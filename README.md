<div align="center">

<img src="static/images/corecraftr-mark.svg" width="90" alt="CoreCraftr Logo">

# CoreCraftr

### Build Smarter. Build Better.

**Computer Hardware E-Commerce · Intelligent PC Builder · Inventory Management**

A full-stack computer hardware platform that combines product discovery, intelligent PC building, deterministic hardware compatibility checking, AI-assisted recommendations and inventory management.

<br>

![Python](https://img.shields.io/badge/Python-3.11%2B-3776AB?style=for-the-badge&logo=python&logoColor=white)
![Django](https://img.shields.io/badge/Django-5.2-092E20?style=for-the-badge&logo=django&logoColor=white)
![DRF](https://img.shields.io/badge/DRF-3.16-A30000?style=for-the-badge&logo=django&logoColor=white)
![React](https://img.shields.io/badge/React-19-61DAFB?style=for-the-badge&logo=react&logoColor=black)
![TypeScript](https://img.shields.io/badge/TypeScript-7-3178C6?style=for-the-badge&logo=typescript&logoColor=white)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-Database-4169E1?style=for-the-badge&logo=postgresql&logoColor=white)
![Tailwind](https://img.shields.io/badge/Tailwind_CSS-4-06B6D4?style=for-the-badge&logo=tailwindcss&logoColor=white)

<br>

[GitHub Repository](https://github.com/rhutik123/CoreCraftr)

**Explore hardware. Plan with confidence. Build smarter.**

</div>

---

# 📖 Table of Contents

- [Overview](#-overview)
- [The Problem](#-the-problem)
- [Core Design Principles](#-core-design-principles)
- [Features](#-features)
  - [Hardware Storefront](#1--hardware-storefront)
  - [Intelligent PC Builder](#2--intelligent-pc-builder)
  - [Hardware Compatibility Engine](#3--deterministic-hardware-compatibility-engine)
  - [AI Integration](#4--ai-powered-recommendations-and-specification-research)
  - [Management Portal](#5--owner-and-inventory-management-portal)
  - [Shopping Cart and Checkout](#6--shopping-cart-and-checkout)
  - [Customer Accounts](#7--customer-accounts)
- [Technology Stack](#-technology-stack)
- [System Architecture](#-system-architecture)
- [Project Structure](#-project-structure)
- [Installation and Setup](#-installation-and-setup)
- [Backend Configuration](#-backend-configuration)
- [Running the Application](#-running-the-application)
- [Database and Data Seeding](#-database-and-data-seeding)
- [PC Builder API](#-pc-builder-api)
- [Database Design](#-database-design)
- [Security and Data Integrity](#-security-and-data-integrity)
- [Testing](#-testing)
- [Deployment](#-deployment)
- [Current Limitations](#-current-limitations)
- [Future Improvements](#-future-improvements)
- [Developer](#-developer)

---

# 🚀 Overview

**CoreCraftr** is a full-stack computer hardware e-commerce platform with an intelligent PC configuration system.

It brings together three major experiences:

1. **Hardware Storefront:** Browse, search, filter, compare and purchase computer components.
2. **Intelligent PC Builder:** Configure a complete PC through guided or manual component selection, with real-time compatibility feedback.
3. **Inventory Management:** Manage hardware products, specifications, categories, stock, pricing, staff access and operational records.

Building a PC involves more than selecting expensive components. A processor must be supported by the motherboard, memory must match the platform, the graphics card must physically fit inside the case, and the power supply must provide sufficient capacity and connectors.

CoreCraftr addresses these challenges using structured hardware specifications and a deterministic compatibility engine.

Optional AI integration adds another layer of assistance through product recommendations, compatibility explanations and product specification research.

The platform is designed to keep business-critical decisions grounded in actual catalogue data rather than relying entirely on AI-generated answers.

---

# 🎯 The Problem

Choosing computer hardware can be difficult, particularly for users who are unfamiliar with component specifications.

A typical PC configuration involves several interconnected decisions:

- Which processor should be selected?
- Which motherboard supports that processor?
- Is the selected RAM compatible with the platform?
- Will the graphics card physically fit inside the case?
- Is the power supply sufficient?
- Are there storage slot or connector limitations?
- Are there better alternatives within the available budget?

Hardware information is often distributed across different product pages and manufacturer documentation.

CoreCraftr aims to simplify this process by bringing hardware discovery, specification comparison, compatibility checking and PC configuration into one platform.

It also provides the operational tools needed to maintain the catalogue and inventory behind the storefront.

---

# 🧠 Core Design Principles

### 1. Compatibility should be explainable

Hardware compatibility is evaluated using explicit rules and structured specifications.

An AI model should not independently decide whether a CPU, motherboard, GPU or power supply combination is technically compatible.

### 2. Missing information should remain visible

When the catalogue does not contain sufficient information to establish compatibility, the engine returns an `unknown` state.

Missing specifications are not automatically treated as compatible.

### 3. Beginner and Expert modes should share one build

Users can switch between guided and manual configuration without losing their selected components.

Both modes operate on the same active PC build.

### 4. AI suggestions must be validated

AI-generated recommendations must correspond to real catalogue products and pass the application's validation rules before being applied.

### 5. Business operations need data integrity

Prices, inventory quantities, order totals and stock deductions are controlled by the backend rather than trusted to the browser.

---

# ✨ Features

## 1. 🛍️ Hardware Storefront

The storefront provides a structured catalogue for discovering and purchasing computer hardware.

### Product Catalogue

- Browse computer hardware across multiple categories.
- Search products by name and relevant attributes.
- Filter products by category and brand.
- Apply price and stock filters.
- Inspect detailed product specifications.
- View product images and galleries.
- Display product availability and pricing.
- Organize products through structured categories.

### Supported Hardware Categories

The starter catalogue includes:

| Category | Description |
|---|---|
| Processors | Desktop CPUs |
| Motherboards | Motherboards and chipsets |
| Graphics Cards | Dedicated GPUs |
| Memory | RAM modules |
| Storage | SSDs and storage devices |
| Power Supplies | PSU units |
| PC Cases | Computer chassis |
| CPU Coolers | Air and liquid cooling |
| Case Fans | Cooling fans |
| Monitors | Displays |
| Keyboards | Input devices |
| Mice | Pointing devices |
| Accessories | Additional hardware accessories |

### Product Comparison

Compare up to four products belonging to the same category.

The comparison interface provides:

- Side-by-side specifications.
- Highlighted specification differences.
- Product pricing.
- Brand and model information.
- Hardware-specific attributes.

This helps users evaluate products without manually switching between multiple product pages.

---

## 2. 🧩 Intelligent PC Builder

The PC Builder is one of the central features of CoreCraftr.

It allows users to configure a complete PC using two different approaches.

### Beginner Mode

Designed for users who are unfamiliar with individual hardware specifications.

Users can provide information such as:

- Target budget.
- Intended workload.
- Performance priorities.
- Upgrade preferences.
- Preferred brands.
- Optional peripherals.

The system uses these preferences to generate a suggested hardware configuration from the available catalogue.

Recommendations include explanations and trade-offs so users can understand why particular components were selected.

### Expert Mode

Designed for users who already understand PC hardware.

It provides:

- Direct component selection.
- Individual component-slot management.
- Technical filters.
- Compatible-only filtering.
- Component status indicators.
- Alternative product suggestions.
- Detailed compatibility feedback.

### Supported Component Slots

The builder supports the following hardware slots:

- CPU
- Motherboard
- RAM
- GPU
- Storage
- Power Supply
- PC Case
- CPU Cooler
- Case Fans
- Monitor
- Keyboard
- Mouse

### Build Management

- Add components.
- Replace selected components.
- Remove individual components.
- Review the complete build.
- View estimated system power requirements.
- Review compatibility results.
- Explore alternative products.
- Save builds for authenticated users.
- Load previously saved builds.
- Delete saved builds.
- Add a complete configuration to the shopping cart.

### Unified Builder Architecture

Beginner and Expert modes operate on the same active `PCBuild` record.

Switching modes changes the interaction experience without discarding the existing configuration.

---

## 3. 🔬 Deterministic Hardware Compatibility Engine

CoreCraftr includes a dedicated compatibility engine shared by the PC Builder and shopping cart.

The engine evaluates hardware relationships using structured product specifications and explicit compatibility rules.

### Compatibility Results

| Status | Meaning |
|---|---|
| 🟢 Compatible | Available specifications support the combination. |
| 🟡 Warning | A limitation, condition or trade-off requires attention. |
| 🔴 Incompatible | A defined compatibility rule identifies a conflict. |
| ⚪ Unknown | Insufficient verified information is available. |

### Compatibility Checks

**CPU and Motherboard**

- CPU socket matching.
- Chipset and CPU family support.
- Motherboard-specific CPU support.
- BIOS compatibility notes.

**Motherboard and RAM**

- DDR generation.
- DIMM slot availability.
- Maximum supported memory capacity.
- Memory module count.

**CPU and RAM**

- Supported DDR types.
- Maximum memory capacity.
- JEDEC speed information.
- XMP/EXPO speed advisories.

**GPU and PC Case**

- Graphics card length.
- Maximum supported GPU clearance.

**CPU Cooler**

- CPU socket support.
- Cooler height.
- Radiator clearance.
- Stock cooler availability.
- Thermal capacity information.

**Motherboard and Case**

- Motherboard form-factor compatibility.

**Storage**

- M.2 NVMe slot availability.
- M.2 SATA support.
- SATA port limitations.
- Drive-bay constraints.
- Slot-sharing notes.

**Power Supply**

- Estimated system peak power.
- Recommended wattage headroom.
- PSU dimensions.
- PCIe power connector requirements.
- Native versus adapter-based power connections.

**Additional Advisories**

- CPU without integrated graphics and no dedicated GPU selected.
- Single-stick RAM configurations.
- Incomplete specification data.

The engine does not assume that matching CPU and motherboard sockets automatically guarantees full compatibility.

---

## 4. 🤖 AI-Powered Recommendations and Specification Research

CoreCraftr includes an optional AI integration layer.

AI is used to assist users and staff, but it does not replace deterministic hardware validation.

### AI Build Recommendations

The recommendation system can use configured OpenAI or Gemini providers.

Its workflow includes:

1. Receive the user's configuration preferences.
2. Generate a proposed component selection.
3. Resolve proposed product IDs against the actual catalogue.
4. Verify that products are active and available.
5. Validate component categories.
6. Preserve locked user selections.
7. Run the deterministic compatibility engine.
8. Apply only validated recommendations.

If AI is unavailable or its output fails validation, deterministic recommendation logic provides a fallback.

### Cart Compatibility Assistance

AI can help explain detected hardware conflicts and suggest alternative catalogue products.

Suggested replacements are validated before being presented as acceptable alternatives.

### Product Specification Research

The management portal includes an AI-assisted product specification research workflow.

Capabilities include:

- Research product specifications.
- Search manufacturer references.
- Classify manufacturer and third-party sources.
- Map researched information to the application's specification schema.
- Identify conflicting values.
- Flag missing or unverified specifications.
- Generate reviewable research drafts.
- Require staff confirmation before saving researched specifications.

### Research Statuses

- Sourced
- Needs verification
- Conflicting sources
- Not found
- Manually entered

### Supported AI Providers

| Service | Purpose |
|---|---|
| OpenAI | AI recommendations and research |
| Gemini | AI recommendations and research |
| Tavily | Optional web search |
| Serper | Optional web search |
| Google Custom Search | Optional web search |

AI integration is optional. The core storefront, compatibility engine and manual workflows remain available without external AI credentials.

---

## 5. 🧰 Owner and Inventory Management Portal

CoreCraftr includes a separate staff management portal for controlling catalogue and inventory operations.

### Role-Based Access Control

| Role | Permissions |
|---|---|
| Owner | Full portal control, staff management, audit access and administration |
| Inventory Manager | Product, category, inventory, pricing, CSV and reporting operations |
| Customer | Storefront and customer account functionality; no management portal access |

### Product Management

- Create products.
- Edit product details.
- Assign brands and categories.
- Manage SKUs.
- Configure product specifications.
- Upload product images.
- Manage product galleries.
- Publish and archive products.
- Maintain draft products.

### Product Lifecycle

Products support three lifecycle states:

| Status | Behaviour |
|---|---|
| Draft | Hidden from normal customer-facing product selection |
| Published | Available for eligible storefront operations |
| Archived | Retained for historical records but excluded from normal selection |

Historical order records are preserved when products are archived.

### Inventory Management

- Add stock.
- Subtract stock.
- Set stock quantities.
- Configure low-stock thresholds.
- Track inventory changes.
- Review stock movement history.
- Maintain inventory valuation information.

### Inventory Integrity

The inventory service uses database transactions and row locking to protect stock operations.

It also supports optimistic version checks to detect stale updates.

### CSV Import and Export

The management portal supports a two-stage CSV import process:

1. Upload a CSV file.
2. Validate and preview proposed changes.
3. Review the import batch.
4. Confirm the import.

The importer supports:

- A 5 MB upload limit.
- A maximum of 2,000 rows.
- Product details.
- Brand and category assignments.
- Pricing and stock fields.
- Category-specific specification fields.

### Audit Logging

Important management operations are recorded through an append-only audit log.

Additional records include:

- Stock movements.
- Price changes.
- CSV import batches.
- Product lifecycle changes.

---

## 6. 🛒 Shopping Cart and Checkout

CoreCraftr supports both guest and authenticated customer carts.

### Cart Features

- Add products.
- Update quantities.
- Remove products.
- Maintain guest carts.
- Merge guest carts after login.
- Review cart totals.
- Check hardware compatibility.
- View replacement suggestions.

### Checkout

Checkout is handled by the backend.

The application:

- Recalculates product prices server-side.
- Recalculates shipping charges.
- Checks inventory availability.
- Performs compatibility checks again.
- Locks inventory records during order creation.
- Deducts stock transactionally.
- Stores product name and price snapshots.
- Records compatibility acknowledgement where applicable.

### Demo Payment Options

The current checkout provides simulated payment choices.

These include:

- Cash on Delivery (Demo).
- UPI/QR (Demo).
- Card (Demo).
- NetBanking (Demo).

**These are demonstration workflows, not live payment integrations.**

---

## 7. 👤 Customer Accounts

Customer account functionality includes:

- Registration.
- Login and logout.
- Password reset.
- Profile management.
- Delivery information.
- Order history.
- Order details.
- Persistent wishlist.
- Saved PC builds.

The application also handles guest session information so guest carts and PC builds can be associated with the customer after login.

---

# 🛠️ Technology Stack

## Backend

| Technology | Purpose |
|---|---|
| Python 3.11+ | Backend programming language |
| Django 5.2 | Main web framework |
| Django REST Framework | REST API endpoints |
| django-filter | API and catalogue filtering |
| Django ORM | Database abstraction |
| python-dotenv | Environment configuration |
| WhiteNoise | Static file serving |
| Pillow | Product image validation |
| psycopg | PostgreSQL database adapter |

## Frontend

| Technology | Purpose |
|---|---|
| React 19 | Component-based user interface |
| TypeScript | Type-safe frontend development |
| Vite 8 | Development server and production build |
| Tailwind CSS 4 | Utility-first styling |
| React Router 7 | Frontend routing |
| Motion | UI animation |
| Lucide React | Interface icons |
| Vanilla JavaScript | Django template interactions |

## Database

- PostgreSQL
- SQLite

## Testing

- Pytest
- pytest-django
- Django Test Framework
- Oxlint

---

# 🏛️ System Architecture

CoreCraftr follows a modular Django backend architecture with a React frontend.

The backend is organized into separate domain applications.

```text
                         USER
                           |
                           v
                    REACT FRONTEND
                    React 19 + TS
                           |
                           v
                      HTTP / JSON
                           |
                           v
                    DJANGO BACKEND
                           |
             +-------------+-------------+
             |             |             |
             v             v             v
           STORE       PC BUILDER    MANAGEMENT
             |             |             |
             v             v             v
        Store Services  Builder      Management
                        Services      Services
             |             |             |
             +-------------+-------------+
                           |
                           v
                       DJANGO ORM
                           |
                    +------+------+
                    |             |
                    v             v
                PostgreSQL     SQLite
```

### Backend Applications

| Application | Responsibility |
|---|---|
| `store` | Catalogue, products, customer accounts, cart, checkout and orders |
| `pc_builder` | PC configuration, component selection, compatibility and saved builds |
| `management` | Owner portal, inventory operations, permissions, CSV and audit logging |
| `ai_engine` | AI recommendations, research and provider integration |

### Frontend Architecture

The React frontend contains:

- Reusable UI components.
- Application context.
- Theme context.
- Page-level components.
- API communication utilities.
- Shared TypeScript types.
- Responsive layouts.

The backend also retains Django templates for server-rendered management and application workflows.

---

# 📂 Project Structure

```text
CoreCraftr/
│
├── corecraftr/
│   ├── settings.py
│   ├── urls.py
│   ├── api_urls.py
│   ├── asgi.py
│   └── wsgi.py
│
├── store/
│   ├── migrations/
│   ├── management/
│   │   └── commands/
│   │       ├── init_categories.py
│   │       └── seed_hardware_catalog.py
│   │
│   ├── services/
│   │   ├── cart_service.py
│   │   ├── cart_compatibility.py
│   │   ├── catalog_service.py
│   │   ├── comparison_service.py
│   │   └── order_service.py
│   │
│   ├── models.py
│   ├── views.py
│   ├── api_views.py
│   ├── forms.py
│   └── urls.py
│
├── pc_builder/
│   ├── migrations/
│   ├── services/
│   │   ├── alternatives.py
│   │   ├── builder_service.py
│   │   └── compatibility.py
│   │
│   ├── models.py
│   ├── views.py
│   ├── api_views.py
│   └── urls.py
│
├── ai_engine/
│   ├── services/
│   │   ├── recommender.py
│   │   └── spec_researcher.py
│   ├── models.py
│   └── tests.py
│
├── management/
│   ├── migrations/
│   ├── management/
│   │   └── commands/
│   │       └── seed_portal_demo.py
│   │
│   ├── services/
│   │   ├── ai_spec_service.py
│   │   ├── audit_service.py
│   │   ├── category_service.py
│   │   ├── csv_service.py
│   │   ├── image_service.py
│   │   ├── inventory_service.py
│   │   ├── product_service.py
│   │   └── user_service.py
│   │
│   ├── models.py
│   ├── permissions.py
│   ├── spec_schemas.py
│   ├── views.py
│   ├── api_views.py
│   └── urls.py
│
├── frontend/
│   ├── public/
│   ├── src/
│   │   ├── components/
│   │   │   ├── home/
│   │   │   ├── layout/
│   │   │   ├── reactbits/
│   │   │   └── ui/
│   │   │
│   │   ├── context/
│   │   ├── lib/
│   │   ├── pages/
│   │   ├── types/
│   │   ├── App.tsx
│   │   └── main.tsx
│   │
│   ├── package.json
│   ├── package-lock.json
│   ├── vite.config.ts
│   └── vercel.json
│
├── templates/
├── frontend_src/
├── static/
├── media/
│
├── .env.example
├── .gitignore
├── ARCHITECTURE.md
├── FRONTEND_DESIGN.md
├── requirements.txt
├── manage.py
└── README.md
```

---

# ⚙️ Installation and Setup

CoreCraftr requires two development environments:

1. Python environment for the Django backend.
2. Node.js environment for the React frontend.

Both applications communicate through HTTP API requests.

## Prerequisites

| Requirement | Recommended version |
|---|---|
| Python | 3.11 or newer |
| Node.js | Version compatible with Vite 8 |
| npm | Included with Node.js |
| Git | Latest stable version |
| PostgreSQL | Optional for local SQLite setup |

Verify your installations:

```powershell
python --version
node --version
npm --version
git --version
```

## 1. Clone the Repository

```powershell
git clone https://github.com/rhutik123/CoreCraftr.git

cd CoreCraftr
```

## 2. Create the Python Virtual Environment

```powershell
python -m venv .venv
```

Activate it:

```powershell
.\.venv\Scripts\Activate.ps1
```

If PowerShell blocks script execution:

```powershell
Set-ExecutionPolicy -Scope Process -ExecutionPolicy Bypass
```

Then activate the virtual environment again.

## 3. Install Backend Dependencies

Upgrade pip:

```powershell
python -m pip install --upgrade pip
```

Install project dependencies:

```powershell
pip install -r requirements.txt
```

The backend dependencies include:

- Django
- Django REST Framework
- django-filter
- psycopg
- Pillow
- python-dotenv
- WhiteNoise
- pytailwindcss
- pytest
- pytest-django

## 4. Configure Environment Variables

Copy the example environment file:

```powershell
Copy-Item .env.example .env
```

Open `.env` and configure the database.

### Option A: SQLite for local development

```env
DJANGO_SECRET_KEY=replace-with-a-long-random-secret-key
DJANGO_DEBUG=True
DJANGO_ALLOWED_HOSTS=127.0.0.1,localhost

DB_ENGINE=sqlite
DJANGO_ALLOW_SQLITE_FALLBACK=True
```

SQLite does not require a separate database server.

### Option B: PostgreSQL

Create a PostgreSQL database and configure:

```env
DJANGO_SECRET_KEY=replace-with-a-long-random-secret-key
DJANGO_DEBUG=True
DJANGO_ALLOWED_HOSTS=127.0.0.1,localhost

DB_ENGINE=postgresql
DB_NAME=corecraftr_db
DB_USER=postgres
DB_PASSWORD=your-database-password
DB_HOST=127.0.0.1
DB_PORT=5432

DJANGO_ALLOW_SQLITE_FALLBACK=False
```

Use your actual PostgreSQL credentials.

**Important:** Do not commit `.env` or expose database passwords.

## 5. Apply Database Migrations

From the project root:

```powershell
python manage.py migrate
```

This creates the database tables required by:

- Storefront.
- Product catalogue.
- Customer accounts.
- Shopping carts.
- Orders.
- PC Builder.
- Inventory management.
- AI research records.

## 6. Initialize the Hardware Catalogue

CoreCraftr includes management commands for initializing its hardware catalogue.

### Initialize categories

```powershell
python manage.py init_categories
```

Creates missing starter hardware categories.

### Seed hardware catalogue

```powershell
python manage.py seed_hardware_catalog
```

This command initializes sample hardware catalogue records and CPU/chipset support information.

It is designed to be idempotent for the supported seed records.

**Do not blindly run seed commands against a production database. Verify the existing data first.**

## 7. Create an Administrator Account

```powershell
python manage.py createsuperuser
```

Follow the prompts to create your Django administrator.

The Owner role has full management portal permissions.

## 8. Install React Frontend Dependencies

Open a second terminal or remain in the project root.

Navigate to the frontend directory:

```powershell
cd frontend
```

Install dependencies:

```powershell
npm ci
```

This installs the versions recorded in `package-lock.json`.

The frontend uses:

- React.
- React DOM.
- React Router.
- TypeScript.
- Vite.
- Tailwind CSS.
- Motion.
- Lucide React.

## 9. Run the Frontend Development Server

Inside the `frontend` directory:

```powershell
npm run dev
```

Vite starts the React application.

Default local address:

**http://localhost:5173**

The Vite development server proxies `/api`, `/media` and `/static` requests to the Django backend at:

`http://127.0.0.1:8000`

Therefore, the backend must also be running.

---

# ▶️ Running the Application

You need two terminals.

### Terminal 1 — Django Backend

From the project root:

```powershell
.\.venv\Scripts\Activate.ps1

python manage.py runserver
```

Backend address:

`http://127.0.0.1:8000`

### Terminal 2 — React Frontend

Navigate to the frontend:

```powershell
cd frontend

npm run dev
```

Frontend address:

`http://localhost:5173`

### Application Flow

```text
Browser
   |
   v
React Frontend
localhost:5173
   |
   | HTTP API requests
   v
Django Backend
localhost:8000
   |
   v
Database
PostgreSQL / SQLite
```

---

# 🔧 Backend Configuration

The backend reads configuration from `.env`.

| Variable | Purpose | Default / Example |
|---|---|---|
| `DJANGO_SECRET_KEY` | Django secret key | Must be configured for production |
| `DJANGO_DEBUG` | Debug mode | `True` in example |
| `DJANGO_ALLOWED_HOSTS` | Allowed hostnames | `127.0.0.1,localhost` |
| `DJANGO_CSRF_TRUSTED_ORIGINS` | Trusted CSRF origins | Local origins |
| `DB_ENGINE` | Database engine | `postgresql` |
| `DB_NAME` | Database name | `corecraftr_db` |
| `DB_USER` | Database username | `postgres` |
| `DB_PASSWORD` | Database password | User-provided |
| `DB_HOST` | Database hostname | `127.0.0.1` |
| `DB_PORT` | Database port | `5432` |
| `DJANGO_ALLOW_SQLITE_FALLBACK` | Allows SQLite fallback | `True` |
| `SQLITE_DB_PATH` | Optional SQLite file path | Project `db.sqlite3` |

## Email Configuration

The example configuration uses Django's console email backend.

This prints outgoing email content in the terminal and is useful for development.

For SMTP delivery:

```env
EMAIL_BACKEND=django.core.mail.backends.smtp.EmailBackend
EMAIL_HOST=smtp.gmail.com
EMAIL_PORT=587
EMAIL_USE_TLS=True
EMAIL_HOST_USER=your-email@example.com
EMAIL_HOST_PASSWORD=your-app-password
DEFAULT_FROM_EMAIL=noreply@example.com
```

Use an appropriate SMTP provider and keep credentials private.

## Optional AI Configuration

AI is optional.

Example:

```env
AI_PROVIDER=none
AI_API_KEY=
AI_MODEL=gpt-4o-mini
AI_TIMEOUT_SECONDS=15
```

Supported AI providers:

- `none`
- `openai`
- `gemini`

## Optional Web Search Configuration

```env
AI_SEARCH_PROVIDER=none
AI_SEARCH_API_KEY=
AI_SEARCH_ENGINE_ID=
AI_RESEARCH_RATE_LIMIT_PER_HOUR=20
```

Supported search providers:

- `none`
- `tavily`
- `serper`
- `google_cse`

## Product Image Upload Limit

```env
PRODUCT_IMAGE_MAX_BYTES=5242880
```

Default limit: 5 MB per product image.

---

# 🌐 API Endpoints

The Django backend exposes API routes under `/api/`.

## Authentication and Accounts

| Method | Endpoint | Purpose |
|---|---|---|
| GET | `/api/auth/csrf/` | Obtain CSRF token |
| GET | `/api/auth/me/` | Current authenticated user |
| POST | `/api/auth/login/` | Login |
| POST | `/api/auth/register/` | Register |
| POST | `/api/auth/logout/` | Logout |
| GET | `/api/account/profile/` | Customer profile |
| GET | `/api/account/orders/` | Order history |

## Storefront

| Method | Endpoint | Purpose |
|---|---|---|
| GET | `/api/store/home/` | Homepage data |
| GET | `/api/store/products/` | Product catalogue |
| GET | `/api/store/products/<id>/` | Product details |
| GET | `/api/store/categories/` | Product categories |

## Cart and Checkout

| Method | Endpoint | Purpose |
|---|---|---|
| GET | `/api/cart/` | Retrieve cart |
| POST | `/api/cart/update/` | Update cart |
| POST | `/api/cart/swap/` | Replace cart product |
| POST | `/api/checkout/` | Checkout |

## Wishlist and Comparison

| Method | Endpoint | Purpose |
|---|---|---|
| GET | `/api/wishlist/` | Retrieve wishlist |
| POST | `/api/wishlist/toggle/<id>/` | Toggle wishlist item |
| GET | `/api/compare/` | Retrieve comparison |
| POST | `/api/compare/toggle/<id>/` | Toggle comparison product |
| POST | `/api/compare/clear/` | Clear comparison |

## PC Builder

| Method | Endpoint | Purpose |
|---|---|---|
| GET | `/api/builder/workspace/` | Current build workspace |
| POST | `/api/builder/switch-mode/` | Switch builder mode |
| POST | `/api/builder/set-component/` | Select component |
| POST | `/api/builder/remove-component/` | Remove component |
| POST | `/api/builder/clear/` | Clear build |
| POST | `/api/builder/recommend/` | Generate and apply recommendation |
| GET | `/api/builder/slot-products/<slot>/` | Products for component slot |
| GET | `/api/builder/alternatives/<slot>/` | Alternative products |
| POST | `/api/builder/save/` | Save build |
| GET | `/api/builder/saved/` | Saved builds |
| POST | `/api/builder/load/<uuid>/` | Load saved build |
| POST | `/api/builder/delete/<uuid>/` | Delete saved build |
| POST | `/api/builder/add-to-cart/` | Add complete build to cart |

## Management Portal

| Method | Endpoint | Purpose |
|---|---|---|
| GET | `/api/management/dashboard/` | Management dashboard |
| GET | `/api/management/products/` | Product management |
| POST | `/api/management/products/<id>/status/` | Change product status |
| GET | `/api/management/categories/` | Category management |
| POST | `/api/management/categories/<id>/toggle/` | Toggle category |
| GET | `/api/management/inventory/` | Inventory overview |
| POST | `/api/management/inventory/<id>/adjust/` | Adjust stock |
| GET | `/api/management/inventory/history/` | Stock history |
| GET | `/api/management/users/` | Staff management |
| GET | `/api/management/audit/` | Audit records |

These endpoints use Django REST Framework and session-based authentication.

---

# 🗄️ Database Design

CoreCraftr uses Django ORM and supports PostgreSQL and SQLite.

### Core Relationships

```text
User
 |
 +---- Customer
         |
         +---- Cart
         |      |
         |      +---- CartItem
         |
         +---- Order
         |      |
         |      +---- OrderItem
         |      |
         |      +---- ShippingAddress
         |
         +---- PCBuild
                |
                +---- BuildComponent

Category
   |
   +---- Product ---- Brand
          |
          +---- Inventory
          |
          +---- HardwareSpecProfile
          |
          +---- ProductSpecification
```

### Important Database Entities

| Model | Responsibility |
|---|---|
| User | Authentication |
| Customer | Customer profile |
| Product | Hardware catalogue |
| Category | Product classification |
| Brand | Manufacturer/brand |
| Inventory | Stock and availability |
| HardwareSpecProfile | Structured hardware specifications |
| ProductSpecification | Additional specifications |
| Cart | Shopping cart |
| CartItem | Cart products |
| Order | Customer orders |
| OrderItem | Order line-item snapshots |
| PCBuild | PC configuration |
| BuildComponent | Selected hardware components |
| ChipsetCPUSupport | CPU/chipset support matrix |
| MotherboardCPUSupport | Motherboard-specific CPU support |

### Database Migration Strategy

The repository includes historical migrations to preserve existing data and move legacy product records into structured categories and specifications.

When modifying models:

```powershell
python manage.py makemigrations
python manage.py migrate
```

Always review generated migrations before applying them to production.

---

# 🔐 Security and Data Integrity

CoreCraftr includes application-level safeguards for authentication, inventory and checkout.

### Authentication

- Django authentication.
- Session-based authentication.
- CSRF protection.
- Guest cart session handling.
- Secure cookie configuration in production.

### Management Access

- Owner and Inventory Manager roles.
- Server-side permission checks.
- Restricted staff administration.
- Restricted audit access.
- Customer exclusion from management routes.

### Inventory Integrity

- Database transactions.
- Row-level locking using `select_for_update()`.
- Inventory quantity validation.
- Stock movement records.
- Optimistic version checks.
- Protection against invalid stock deductions.

### Checkout Integrity

- Server-side price calculations.
- Server-side shipping calculations.
- Fresh stock checks.
- Fresh compatibility checks.
- Transactional stock deductions.
- Order price and product snapshots.

### AI Safety

- Catalogue-backed product validation.
- Category validation.
- Compatibility validation.
- Manual confirmation of researched specifications.
- Fallback when AI is unavailable or produces invalid output.

### Secret Management

Never commit:

- `.env`
- Database credentials.
- AI API keys.
- SMTP passwords.
- Production secret keys.
- Private database files.

---

# 🧪 Testing

CoreCraftr includes automated tests across its main application modules.

## Run the test suite

From the project root:

```powershell
pytest -v
```

## Run Django system checks

```powershell
python manage.py check
```

## Check for missing model migrations

```powershell
python manage.py makemigrations --check --dry-run
```

## Run frontend linting

From the frontend directory:

```powershell
npm run lint
```

## Run frontend production build

```powershell
npm run build
```

The build performs:

1. TypeScript project compilation.
2. Vite production bundling.
3. Frontend asset generation.

The repository includes tests covering:

- Storefront functionality.
- Cart and checkout workflows.
- Hardware compatibility.
- PC Builder workflows.
- Inventory operations.
- CSV imports.
- Product management.
- Permissions.
- AI specification research.

For production confidence, run tests against the database engine intended for deployment, particularly PostgreSQL.

---

# 🚀 Deployment

CoreCraftr's frontend and backend can be deployed independently.

The current project deployment uses:

| Component | Hosting |
|---|---|
| React frontend | Vercel |
| Django backend | Vercel |
| Production database | Neon PostgreSQL |
| Source control | GitHub |

### Frontend Deployment

The React frontend is located in:

```text
frontend/
```

Build command:

```bash
npm run build
```

Output directory:

```text
dist/
```

The Vercel rewrite configuration proxies API, media and static requests to the Django backend.

### Backend Deployment

The Django backend is deployed separately.

It requires production environment variables, including:

```env
DJANGO_DEBUG=False
DJANGO_SECRET_KEY=<secure-secret>
DJANGO_ALLOWED_HOSTS=<backend-and-frontend-hosts>
DJANGO_CSRF_TRUSTED_ORIGINS=<trusted-https-origins>

DB_ENGINE=postgresql
DB_NAME=<database-name>
DB_USER=<database-user>
DB_PASSWORD=<database-password>
DB_HOST=<database-host>
DB_PORT=5432
DJANGO_ALLOW_SQLITE_FALLBACK=False
```

The database credentials should be configured directly in the hosting provider's environment settings.

### Production Considerations

- Use PostgreSQL rather than local SQLite.
- Keep production secrets outside Git.
- Configure allowed hosts and trusted CSRF origins.
- Verify the frontend-to-backend API proxy.
- Verify authentication and CSRF behaviour.
- Configure persistent media storage for uploaded files.
- Review serverless execution and database connection limits.
- Test all checkout and inventory operations after deployment.

**Important:** Vercel's serverless filesystem is not a substitute for persistent user-uploaded media storage. A production deployment should use an appropriate persistent object-storage solution for product images and other uploads.

---

# ⚠️ Current Limitations

- **Demo payments:** Payment options are simulated; no live payment provider is integrated.
- **Optional AI:** External AI functionality requires provider credentials.
- **Specification accuracy:** Compatibility results depend on the completeness and accuracy of catalogue specifications.
- **Media persistence:** Production deployments require persistent media storage.
- **External services:** AI recommendations and web research depend on third-party provider availability.
- **Database operations:** Production database migrations and seed commands require controlled execution.

---

# 🗺️ Future Improvements

Potential future enhancements include:

- Real payment gateway integration.
- Automated order notifications.
- Order fulfilment and shipment tracking.
- Advanced sales and inventory analytics.
- Product specification verification workflows.
- Background processing for long-running AI research.
- Automated PostgreSQL integration testing.
- End-to-end browser testing.
- Persistent object storage integration.
- Advanced customer recommendation systems.

These are potential improvements, not claims about currently implemented functionality.

---

# 👨‍💻 Developer

<div align="center">

## Rhutik Bhoir

Full-Stack Developer

Interested in Python, backend engineering, system design, automation and building practical software products.

<br>

[![GitHub](https://img.shields.io/badge/GitHub-rhutik123-181717?style=for-the-badge&logo=github)](https://github.com/rhutik123)

</div>

---

<div align="center">

### CoreCraftr

**Build Smarter. Build Better.**

<sub>Built with Python, Django, React and PostgreSQL.</sub>

</div>
