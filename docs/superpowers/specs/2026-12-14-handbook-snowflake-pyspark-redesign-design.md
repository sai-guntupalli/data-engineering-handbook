# Handbook Redesign Spec: Homepage Navigation, Unified Standard, Snowflake (00–08) & PySpark (00–09)

**Date:** 2026-12-14
**Status:** Draft (pending user approval of spec)
**Scope:** Site navigation & information architecture (`site/`), universal technology/notebook standard (`docs/notebook-guide.md`, `scripts/notebook_standards.py`), complete Snowflake rewrite (`notebooks/topics/snowflake/`), and complete PySpark rewrite (`notebooks/topics/pyspark/`).

---

## 1. Intent & Why

Data engineers use the Data Engineering Handbook for three jobs:
1. **Quick brush-up:** Look up a specific concept in a specific technology (for example, *Materialized Views* or *Zero-Copy Cloning* in Snowflake, or *Skew Salting* in PySpark) in seconds—without guessing which notebook holds it or relying purely on search.
2. **Guided learning:** Learn a technology in the logical progression its own official documentation teaches (build mental model → core operations → advanced internals → production operations), by running real examples rather than reading walls of text.
3. **Interview preparation:** Practice verified SQL, SparkSQL, PySpark, Python, and cloud-warehouse coding challenges and production troubleshooting scenarios.

### What Is Broken Today (Verified Audit Findings)
- **Invisible concepts:** `site/lib/notebook-parse.ts` (`outlineOf`) only indexes `##` (`depth === 2`) headings, hiding **2,007 `###` concepts** from both `ReaderToc` and `search-index.json`. Tool pages list only notebook titles (`Reference 1..5`, `Practice 1..2`), forcing users to guess or search to find concepts like *Materialized Views* or *Zero-Copy Cloning*.
- **Homepage & sidebar clutter:** `site/app/page.tsx` stacks a 7-stage `LearningMap` (177 notebooks) above a 13-category, 48-tool `ToolGrid`, while `SidebarTools` exposes all 48 tools (including 5 legacy Hadoop-era tools) equally.
- **Disjointed tool pages:** `compareSubtopics` in `site/lib/tools.ts` groups all `reference` files above all `practice` files, separating paired modules (e.g., `pyspark-reference-08` and `pyspark-practice-08` sit 15 rows apart).
- **Snowflake curriculum (`notebooks/topics/snowflake/`):**
  - Inverted order: opens with billing & `ACCOUNT_USAGE` queries (`reference-01`) before SQL, loading, or storage.
  - Passive textbook walls: 21,514 words across `reference-01..05` with only **14 non-setup runnable code cells**, **0 `Check yourself` sections**, **0 `Key takeaways`**, and **1 `What to notice` note**.
  - `import duckdb` 112-line boilerplate duplicated verbatim 7 times, displayed open at the top of every notebook.
  - Snowflake SQL syntax (`payload:user.id::NUMBER`, `LATERAL FLATTEN`, `AT(OFFSET => ...)`) hidden inside practice solution cells instead of taught alongside runnable DuckDB queries.
  - Important gaps: informational `PK/FK` + `RELY` join elimination, `Standard Views`, and `TIMESTAMP_NTZ/LTZ/TZ` pitfalls.
- **PySpark curriculum (`notebooks/topics/pyspark/`):**
  - Over-fragmented across **34 notebooks** (`00` + 15 references + 15 practices + `end-to-end` + `coding-challenges` + `15-interview-concepts`).
  - Inverted order: `01-execution-model` (`AQE`, `explain()`, `repartition`, stages/tasks) precedes `02-dataframe-api` and `10-reading-and-writing`.
  - API encyclopedia bloat: `reference-04` (43 `###` sections, 6,911 words) and `reference-07` (34 `###` sections) document trivial wrappers (`sqrt`, `pow`, `log10`, `regr_slope`, `bround`, `bit_xor`) at full length, burying high-value pipeline/interview concepts.
  - `pyspark-coding-challenges.ipynb` packs 40 problems into 210 cells on one page; `pyspark-15-interview-concepts.ipynb` is a 9-cell static Q&A summary without `###` anchors.

---

## 2. Goals, Non-Goals & Anti-Goals

### Goals
- **Zero-search concept discovery:** Any user landing on a technology hub or reader sees every module's concepts immediately (via clickable module concept chips, an A–Z Concept Index tab, and a contextual technology sidebar) and jumps straight to `#concept-anchor` in 1 click.
- **One universal standard across technologies:** Every major technology follows `00 Start Here & Cheat Sheet` → `01..0N Docs-Order Modules` (each with runnable labs, *What to notice*, and inline *Check yourself*) → `Interview & Coding Lab` (verified hidden solutions).
- **Official-docs ordering + day-to-day/interview focus:** Cover all important concepts in canonical documentation order; drop obscure admin flags and redundant math/API encyclopedia entries.
- **AI-readiness & consistency:** Include Snowflake Cortex AI + `VECTOR` search patterns and keep the site extensible to a top-level **AI Data Engineering** pillar.

### Non-Goals
- Rewriting non-Snowflake/non-PySpark notebooks (`sql`, `python`, `kafka`, `airflow`, `dbt`, `concepts`) in this phase—though the `site/` changes immediately expose all existing `###` concepts across all 48 tools.
- Connecting to live Snowflake accounts, Spark clusters, or paid LLM APIs (all notebooks must remain 100% runnable in Google Colab and CI without credentials).
- Removing existing URLs without redirects (`site/lib/retired.ts` must preserve every retired slug).

### Anti-Goals
- Do **not** build UI skins over broken notebook ordering or passive prose walls.
- Do **not** reintroduce learner-facing `assert` statements or scoreboards; keep automated grading in `tests/fixtures/`.
- Do **not** bloat `search-index.json` beyond a fast mobile-friendly budget (~600 KB–900 KB gzipped / minimal payload) when adding `###` entries.

---

## 3. Constraints

1. **Static export (`site/next.config.ts`):** `output: "export"`, `trailingSlash: true`, `NEXT_PUBLIC_BASE_PATH` support for GitHub Pages (`/data-engineering-handbook`). No server runtime or API routes.
2. **Colab & CI compatibility (`CONTRIBUTING.md`, `scripts/audit_notebooks.py`):**
   - Two-line setup cell (`# Setup:` + `!pip install -q ...`) matching `pyproject.toml` `[project.optional-dependencies].notebooks`.
   - Zero `localhost`, cloud credentials, or IPython magics; all code cells execute cleanly top-to-bottom under `make outputs` / `make notebooks`.
   - Platform-only syntax (Snowflake DDL like `CREATE STORAGE INTEGRATION`, `CREATE DYNAMIC TABLE`, `CREATE STREAM`) goes either in markdown ````sql` blocks alongside a runnable DuckDB/Python simulation, or clearly labeled inside a runnable Python/DuckDB lab.
3. **Teaching standards (`scripts/notebook_standards.py`):**
   - Every lesson/module notebook (`01..0N`) must pass `make check` with **zero** baseline warnings (`What to notice` ratio >= 1 per 2 code cells, `Check yourself` >= 2 exercises, `Key takeaways` >= 3 non-copied bullets, `**Next:**` link, no learner `assert`s).
   - Every challenge/drill in the Interview Lab must have `**Difficulty:**`, sample input/output tables before the exercise stub, a `solution`-tagged code cell, and regression checks in `tests/fixtures/challenge-checks/`.
4. **URL backward compatibility (`site/lib/retired.ts`):** Every removed or consolidated notebook slug from `snowflake/` and `pyspark/` must redirect to its successor module via `RETIRED_NOTEBOOKS`.

---

## 4. Approaches Considered

### Approach A (Selected): Site Navigation Redesign + Complete Snowflake & PySpark Rewrites
1. Upgrade `site/` for zero-search concept navigation (`###` indexing in `notebook-parse.ts` + `ReaderToc`, module concept chips + A–Z Concept Index on tool pages, contextual technology sidebar inside tool/reader views, 4-pillar intent-driven homepage, collapsed setup cell & large-notebook `CellMap` guard).
2. Rewrite `notebooks/topics/snowflake/` from scratch into **9 cohesive notebooks (`00`–`08`)** in official Snowflake docs order, with runnable DuckDB/Python simulations for every major mechanism.
3. Consolidate and reorder `notebooks/topics/pyspark/` from **34 fragmented files into 10 cohesive modules (`00`–`09`)** in official Spark SQL/DataFrame docs order, trimming `math`/`regr_*` encyclopedia bloat and splitting the 40-problem challenge dump into structured topic sets inside the Interview Lab.

**Why Approach A:** Fixing the site UI alone leaves inverted curricula, passive Snowflake prose, and PySpark's 34-file sprawl intact. Fixing both together establishes the exact reference template that all remaining technologies (`sql`, `python`, `kafka`, `dbt`, `airflow`, `ai`) can converge toward.

### Approach B (Rejected): Site UI Redesign Only, Keeping Existing Notebook Files
- **Trade-off:** Faster initially, but retains `ACCOUNT_USAGE` billing before SQL in Snowflake, keeps 75% of Snowflake concepts non-runnable, and leaves PySpark's 43-section `functions-strings-and-math` and 210-cell `coding-challenges` pages unaddressed.

---

## 5. Part 1 — App Homepage, Global Navigation & Zero-Search Concept Discovery (`site/`)

### 5.1 Parsing & Concept Indexing (`site/lib/notebook-parse.ts`)
- **Index both `##` (`depth === 2`) and `###` (`depth === 3`):**
  - Extend `Section` type:
    ```ts
    export type Subsection = { id: string; title: string; snippet: string };
    export type Section = { id: string; title: string; snippet: string; children: Subsection[] };
    ```
  - Allocate unique anchor IDs via existing `githubSlug` / `createHeadingIds` rules so `##` and `###` links match Jupyter/GitHub anchors (`#materialized-views`, `#zero-copy-cloning`).
  - Keep `sectionCount` counting `##` sections for `ReaderToc` scroll completion and `localStorage` progress (`{ read, total }`) so existing user progress and `MAX_SCROLL_STEP = 2` remain intact; expose `###` headings via `Section.children` and a separate `conceptCount` for display, nested TOC jump links, tool-page concept chips, A–Z Concept Index, and `⌘K` search. *(Builder decision resolved: progress tracks `##`, navigation exposes `##` + `###`.)*
- **Collapse boilerplate setup & fixture cells in the reader (`site/app/notebooks/[slug]/page.tsx`):**
  - Any code cell whose source matches the session/sample-data boilerplate heuristic (or explicitly tagged `setup` / `init-data` in cell metadata, plus the existing `!pip install` `# Setup:` cell) renders collapsed inside `<details class="setup-cell">` with a 1-line summary (e.g., `Setup & sample data (DuckDB / Spark session) — click to expand`).
  - Add a dedicated `fixture` cell kind (`tags: ["fixture"]` or `# Fixture:` prefix) in `notebook-parse.ts` that also renders collapsed inside `<details class="setup-cell">` while **preserving** executed outputs in `attachOutputs`.
- **Guard `CellMap` on long notebooks:**
  - When `cells.length > 75` (e.g. Interview Lab or legacy large notebooks), render a compact **Section Progress Bar** (one tick per `##` section) instead of 200+ tiny unlabeled cell ticks.

### 5.2 Search Payload & Scoped Filtering (`site/lib/search.ts`, `site/components/palette.tsx`, `site/components/SearchView.tsx`)
- **Search entries:** Emit entries for `notebook`, `h2`, and `h3` (`kind: "notebook" | "section" | "concept"`).
- **Payload budget:** To keep `search-index.json` fast despite adding ~2,000 `###` entries:
  - Trim `snippet` for `h2`/`h3` entries to `<= 90` chars (or omit redundant `colabHref` per section and derive it from `repoPath` on the client).
  - Add optional `keywords?: string` on headings/frontmatter or alias normalization in `search.ts` (e.g., `"zero clone"` / `"zero-copy"` matching `"Zero-Copy Cloning"`).
- **UI filters:** Add a **Technology pill filter** (`All`, `Snowflake`, `PySpark`, `SQL`, `Python`, etc.) and **Type filter** (`All`, `Concepts`, `Notebooks`, `Drills`) inside `CommandPalette` (`⌘K`) and `/search/`.

### 5.3 Contextual Left Sidebar (`site/components/AppShell.tsx`, `site/components/SidebarTools.tsx`)
Replace the single static 13-group sidebar with **two modes**:
1. **Global Mode (Homepage, `/search/`, `/starred/`, `/interview/`):**
   - Primary links: `Home`, `Interview Arena` (new `site/app/interview/page.tsx` hub aggregating cross-tool interview labs and `interview-question-bank`), `Concept Search (⌘K)`, `Starred`.
   - **4 Domain Pillars** (mapped in UI over the existing 13 `TOOL_CATEGORIES` in `site/lib/tools.ts`, keeping `TOOL_CATEGORIES` intact for pager fallbacks and `tools.test.ts`):
     1. `Languages & Engines` (`python`, `sql`, `pyspark`, `duckdb`, `dataframes`, `scala`)
     2. `Warehouses & Storage` (`snowflake`, `bigquery`, `redshift`, `clickhouse`, `trino`, `hive`, `delta`, `iceberg`, `hudi`, `parquet`, `avro`, `postgres`, `dynamodb`, `mongodb`, `cassandra`, `bigtable`, `redis`, `elasticsearch`)
     3. `Pipelines, Modeling & BI` (`data-modeling`, `dbt`, `airflow`, `kafka`, `flink`, `ingestion`, `nifi`, `concepts`, `interview-questions`, `looker`, `superset`, `tableau`)
     4. `AI & Cloud Platforms` (`llm`, `aws`, `gcp`, `azure`, `databricks`, `docker`, `kubernetes`)
   - **Collapsed `Legacy Archive` group** at the bottom containing the **5** tools already marked `legacy` in `site/lib/tools.ts` (`flume`, `greenplum`, `hadoop`, `hbase`, `impala` — `hive` remains active in `Warehouses & Storage`). *(Builder decision resolved: preserves `tools.test.ts` legacy assertions and 13 `TOOL_CATEGORIES`.)*
2. **Contextual Technology Mode (on `/tools/<tool>/` and `/notebooks/<slug>/`):**
   - Top back-link: `← All Technologies`.
   - Displays the current technology's **ordered modules (`00` → `0N`)** as expandable `<details>` accordions listing every `##` / `###` concept inside each module, with the active module & section highlighted.
   - Enables 1-click navigation between concepts across modules (e.g., Snowflake Mod 02 `#materialized-views` → Mod 07 `#zero-copy-cloning`) without leaving the page or using search.

### 5.4 Homepage Redesign (`site/app/page.tsx`, `site/components/HomeHero.tsx`, `site/components/LearningMap.tsx`, `site/components/ToolGrid.tsx`)
- **Goal-First Hero with 3 Mode Tabs (replaces the 177-notebook linear map + 48-card wall):**
  1. **Quick Concept Jump (Default):** Top popular/recently-visited concept pills across technologies + instant 1-click resume card + "Unified Standard (`00` Cheat Sheet → `01..0N` Modules → `Interview Lab`)" explainer.
  2. **Guided Skill Tracks:** Shows **4 selectable tracks** (curated homepage views layered above `LEARNING_PATH` in `site/lib/learning-map.ts`, which continues to drive the global `Previous`/`Next on the learning path` pager after updating its PySpark/Snowflake slugs):
     - *Core DE Pipeline* (`Python` → `SQL` → `PySpark` → `Data Modeling`)
     - *Cloud Warehouses & Analytics* (`Snowflake` → `BigQuery` → `Redshift` → `dbt`)
     - *Streaming & Lakehouse* (`Kafka` → `Flink` → `Airflow` → `Iceberg` / `Delta`)
     - *AI Data Engineering* (links to existing `llm-reference-01` + new `snowflake-05-pipelines-and-cortex-ai` in this phase; full AI track rewrite deferred to a follow-up spec)
  3. **Interview Practice:** Direct launch cards to verified drill hubs (`SQL & SparkSQL`, `PySpark`, `Python DE & DSA`, `Snowflake Lab`, `Interview Question Bank`) powered by `/interview/`.
- **Curated Core Technology Grid:**
  - Filterable by the 4 Pillars + `Show Legacy (5)` toggle.
  - Each technology card displays **3–5 direct concept chips** (e.g., Snowflake card shows `Materialized Views`, `Zero-Copy Cloning`, `Micro-Partitions`, `QUALIFY`, `Dynamic Tables`) linking directly to `#concept-anchor`.

### 5.5 Technology Hub Redesign (`site/app/tools/[tool]/page.tsx`)
- Replace the flat `CatalogTable` sorted by category (`reference` before `practice`) with **two views (`By Module` | `A–Z Concept Index`)**:
  - **By Module (Default):** Renders one card per module (`00` → `0N`), displaying title, estimated time, paired practice link (for tools with separate practice files like `sql` and `python`), and **all `###` concepts as clickable chips** inside the card.
  - **A–Z Concept Index:** Alphabetical multi-column list of every `##`/`###` concept in that technology with its module badge (`Mod 02`, `Mod 07`), linking straight to `#anchor`. Zero typing required.

---

## 6. Part 2 — Unified Technology & Notebook Standard

Every core technology in the handbook converges on one structure:
1. **`<tool>-00-start-here.ipynb` (Cheat Sheet & Decision Matrix):**
   - 30-second mental model diagram, "which feature for which job" decision table, runtime/simulation notes, and key numbers to remember.
2. **`<tool>-01..0N-<module>.ipynb` (Docs-Order Modules):**
   - Lightweight setup cell (collapsed in reader; loads only tables used by that module).
   - `##` major groups → `###` individual concepts (never lump two distinct concepts like `Secure Views` and `Materialized Views` under one `###` heading).
   - **Per-concept rhythm:**
     1. Plain explanation (what it does, how it works internally, when to choose it).
     2. **Where it matters** + **Watch out for** (real production win + interview trap).
     3. **Runnable example / simulation** (prints input + output + platform SQL where relevant; zero learner `assert`s).
     4. **What to notice** (points to exact output values).
   - **End of every module:** `## Check yourself` (2–4 inline exercises with sample I/O + hidden `solution` cells, or a direct 1:1 link to the paired practice module for languages like SQL/Python with 10+ drills per chapter) → `## Key takeaways` (3–5 bullets) → `**Next:**` link.
3. **`<tool>-<NN>-interview-lab.ipynb` (Interview & Coding Lab):**
   - Divided into topical `##` parts with **`###` headings per question/challenge** so every problem and scenario Q&A is searchable and deep-linkable.
   - Every coding challenge has `**Difficulty:**`, sample input/expected output tables, exercise stub, `solution`-tagged cell, and `tests/fixtures/challenge-checks/` regression verification.

---

## 7. Part 3 — Snowflake Redesign Spec (`notebooks/topics/snowflake/`, `00` → `08`)

Follows **Snowflake Official Documentation progression**, retaining every important concept for day-to-day DE work and interviews while replacing passive prose walls with runnable DuckDB/Python simulations and adding 3 missing high-frequency topics (*Constraints & RELY*, *Standard Views*, *Timestamps `NTZ`/`LTZ`/`TZ`*).

### Curriculum Map (`00` → `08`)

| File Slug | Title | `##` Groups & Explicit `###` Concepts | Runnable Labs & Inline Drills |
|---|---|---|---|
| `snowflake-00-start-here` | **Snowflake 0: Start Here & Cheat Sheet** | `### How Snowflake Works (30-Second Mental Model)` · `### Feature Decision Matrix` · `### Snowflake vs DuckDB Syntax Map` · `### Key Numbers to Remember` | — (Orientation + quick reference) |
| `snowflake-01-architecture-and-warehouses` | **Snowflake 1: Architecture, Editions & Virtual Warehouses** | **Architecture:** `### Three-Layer Architecture (Storage, Compute, Cloud Services)` · `### Object Hierarchy (Org, Account, Database, Schema)` · `### Snowflake Editions & What They Unlock`<br>**Virtual Warehouses:** `### Virtual Warehouses & T-Shirt Sizing (XS–6XL)` · `### Gen2 Standard Warehouses` · `### Scaling Up vs Scaling Out (Multi-Cluster)` · `### Auto-Suspend, Auto-Resume & 60-Second Minimum` · `### Query Acceleration Service (QAS)` | Python **Warehouse Billing & Queue Simulator** (demonstrates 60s min waste + multi-cluster queueing vs scale-up) + 3 *Check yourself* drills |
| `snowflake-02-tables-storage-and-views` | **Snowflake 2: Tables, Views, Micro-Partitions & Clustering** | **Tables & Constraints:** `### Table Types (Permanent, Transient, Temporary)` · `### Hybrid Tables (Unistore OLTP)` · `### Constraints (PK/FK, NOT NULL & RELY) & Sequences`<br>**Views:** `### Standard Views` · `### Secure Views` · `### Materialized Views`<br>**Storage Internals:** `### Micro-Partitions & Automatic Pruning` · `### Clustering Keys & Clustering Depth` · `### Search Optimization Service` | Python **Micro-Partition Pruning Simulator** (sorted vs random load vs `YEAR()` anti-pattern) + DuckDB Fail-safe/Time Travel storage math + 3 *Check yourself* drills |
| `snowflake-03-loading-and-lakehouse` | **Snowflake 3: Stages, Bulk COPY, Snowpipe & Open Lakehouse** | **Bulk Loading & Unloading:** `### Stages (User, Table, Named Internal & External)` · `### Storage Integrations & External Volumes` · `### File Formats & Optimal File Sizing (100–250 MB)` · `### Bulk Loading with COPY INTO` · `### COPY INTO Load Metadata, Validation & Error Handling` · `### Unloading Data with COPY INTO @stage`<br>**Continuous & Schema Evolution:** `### Snowpipe (Event-Driven Micro-Batch)` · `### Snowpipe Streaming (Low-Latency Ingestion)` · `### Schema Detection & Schema Evolution`<br>**Open Lakehouse:** `### External Tables` · `### Apache Iceberg Tables` · `### Horizon Catalog, Open Catalog & Apache Polaris` | Python **Stage Load-Manifest Dedupe Simulator** (`FORCE=FALSE` 64-day metadata) + DuckDB `COPY_HISTORY` error triage + 3 *Check yourself* drills |
| `snowflake-04-sql-and-semi-structured` | **Snowflake 4: Querying, Data Types, SQL Idioms & Semi-Structured (`VARIANT`)** | **Types & Snowflake SQL Idioms:** `### Snowflake Data Types & Timestamps (NTZ, LTZ, TZ)` · `### QUALIFY (Filtering Window Functions)` · `### MERGE & Idempotent Upserts` · `### PIVOT, UNPIVOT, GROUP BY ALL & Date Spines (GENERATOR)`<br>**Semi-Structured Data:** `### Semi-Structured Types (VARIANT, OBJECT, ARRAY)` · `### Path Syntax, Colon/Dot Notation & TRY_CAST` · `### LATERAL FLATTEN (Including Empty/Null Arrays)` · `### Constructing JSON (OBJECT_CONSTRUCT & ARRAY_AGG)` | **Every idiom runs live in DuckDB** with exact Snowflake SQL shown in parallel + 4 *Check yourself* drills (`QUALIFY`, `MERGE`, JSON extraction, `FLATTEN` outer) |
| `snowflake-05-pipelines-and-cortex-ai` | **Snowflake 5: Streams, Tasks, Dynamic Tables, Snowpark & Cortex AI** | **Continuous Pipelines:** `### Streams (Change Data Capture & Offsets)` · `### Tasks & Task DAGs (Serverless vs Warehouse)` · `### Dynamic Tables (TARGET_LAG & DOWNSTREAM)` · `### Streams + Tasks vs Dynamic Tables vs dbt / Airflow` · `### Transactions, Locking & Isolation`<br>**Programmability & AI:** `### Snowpark (Python/Scala DataFrames)` · `### UDFs, UDTFs & Stored Procedures (CALLER vs OWNER)` · `### Cortex AI SQL Functions & VECTOR Search` | DuckDB/Python **CDC Stream Offset → `MERGE` → SCD2 Simulation** + **Cortex AI Dedupe-Before-LLM Cost Lab** + 3 *Check yourself* drills |
| `snowflake-06-performance-and-cost` | **Snowflake 6: Caching, Query Profile Tuning & Cost Governance (FinOps)** | **Performance & Caching:** `### The Three Caching Layers (Metadata, Result Cache, Warehouse SSD)` · `### Reading the Query Profile` · `### Local & Remote Disk Spill Triage` · `### SQL Anti-Patterns That Destroy Performance`<br>**FinOps & Cost Controls:** `### How Snowflake Bills You (Compute, Serverless & 10% Cloud Services)` · `### Resource Monitors & Budgets` · `### QUERY_TAG & Cost Attribution via ACCOUNT_USAGE` | Live DuckDB **Sargable vs `YEAR()` & `UNION` vs `UNION ALL` Timing Lab** + `ACCOUNT_USAGE` SQL diagnostics + 3 *Check yourself* drills |
| `snowflake-07-governance-and-sharing` | **Snowflake 7: Security (RBAC), Governance, Time Travel & Sharing** | **Security & Governance:** `### RBAC & System Roles (ACCOUNTADMIN, SYSADMIN, SECURITYADMIN)` · `### Access vs Functional Roles, Future Grants & Managed Access` · `### Dynamic Data Masking & Row Access Policies` · `### Object Tagging, Data Classification & Access History` · `### Network Policies & Key-Pair / OAuth Auth`<br>**Recovery & Sharing:** `### Time Travel (AT, BEFORE, UNDROP)` · `### Fail-safe (Permanent Tables Only)` · `### Zero-Copy Cloning (Metadata Pointers & Copy-on-Write)` · `### Cross-Region Replication & Failover` · `### Direct Data Sharing, Reader Accounts, Listings & Clean Rooms` | Python **Copy-on-Write Clone Storage Simulator** + DuckDB **Time Travel Point-in-Time Diff** + RBAC effective-privilege resolver + 3 *Check yourself* drills |
| `snowflake-08-interview-lab` | **Snowflake 8: Interview & Coding Lab** | **Part A:** SQL & `VARIANT` Challenges (12 verified drills from former `practice-01`, each with `###` heading)<br>**Part B:** `ACCOUNT_USAGE` FinOps & Tuning Challenges (14 verified drills from former `practice-02`, each with `###` heading)<br>**Part C:** Production Troubleshooting & Architecture Q&A (15+ scenarios with `###` headings, replacing the 5 prose Q&A dumps) | All 26 coding drills verified by `tests/fixtures/challenge-checks/snowflake-08-interview-lab.json` via `make verify-challenges` |

### Retired Snowflake Slugs (`site/lib/retired.ts`)
*(Builder note: update any existing `RETIRED_NOTEBOOKS` entry—such as `snowflake` if needed—and ensure every `movedToPath` resolves on disk, as `assertRetiredNotebooksMoved` fails the build on missing targets.)*
- `snowflake-reference-01-architecture-compute-and-cost` → `snowflake-01-architecture-and-warehouses`
- `snowflake-reference-02-storage-and-performance` → `snowflake-02-tables-storage-and-views`
- `snowflake-reference-03-loading-and-semi-structured` → `snowflake-03-loading-and-lakehouse`
- `snowflake-reference-04-pipelines-and-programmability` → `snowflake-05-pipelines-and-cortex-ai`
- `snowflake-reference-05-security-governance-and-sharing` → `snowflake-07-governance-and-sharing`
- `snowflake-practice-01-sql-patterns` → `snowflake-08-interview-lab`
- `snowflake-practice-02-cost-and-performance` → `snowflake-08-interview-lab`

---

## 8. Part 4 — PySpark Redesign Spec (`notebooks/topics/pyspark/`, `00` → `11`)

See the dedicated, detailed PySpark specification in [2026-12-14-pyspark-redesign-design.md](./2026-12-14-pyspark-redesign-design.md), which consolidates the 34 current files into **20 cohesive notebooks**:
- `pyspark-00-start-here` (Cheat sheet + compact quick-reference table for rare math/stats functions)
- `pyspark-01` through `pyspark-08` (Docs-ordered modules keeping all regular DE Date, String, Null, Conditional, Safe-Math, Hashing, Window, Join, Nested/`VARIANT`, SparkSQL/UDF, Tuning & Streaming concepts)
- `pyspark-practice-01` through `pyspark-practice-08` (Paired 1:1 with `01..08`, preserving all **217 verified exercises** and their `challenge-checks` regression fixtures)
- `pyspark-09-interview-challenges-core`, `pyspark-10-interview-challenges-advanced`, and `pyspark-11-interview-qa` (Splitting the 41 coding challenges + `###`-indexed scenario Q&As)

---

## 9. What Is Left to the Builder (Execution Contract)

1. **Test-first site updates (`site/`):**
   - Update `site/lib/notebook-parse.ts`, `site/lib/search.ts`, `site/lib/tools.ts`, `site/lib/sidebar.ts`, `site/lib/learning-map.ts`, and `site/lib/retired.ts` with unit tests covering `###` anchor uniqueness, `search-index.json` size/filtering, and zero-broken retired redirects.
   - Implement the 4-pillar Homepage, `By Module | A–Z Concept Index` Tool Hub, Contextual Technology Sidebar, and collapsed setup cells in `site/app/` and `site/components/`.
2. **Notebook authoring & verification (`notebooks/topics/snowflake/`, `notebooks/topics/pyspark/`):**
   - Author the rewritten notebooks in small batches, run `make format`, `make check`, `make outputs`, and `make verify-challenges` after each batch.
   - Migrate or write `tests/fixtures/challenge-checks/` fixtures for `snowflake-08-interview-lab` and `pyspark-09-interview-lab` (verifying every reference solution passes and deliberately wrong solutions fail).
   - Confirm `scripts/standards_baseline.json` records **0 warnings** for every new/rewritten Snowflake and PySpark notebook.
3. **Final validation:**
   - Run `make validate` and `npm --prefix site run build`, then verify in a headless or local browser at desktop (`1280px`) and mobile (`375px`) widths that every concept pill (`#materialized-views`, `#zero-copy-cloning`, etc.) lands cleanly on its exact `###` heading.
