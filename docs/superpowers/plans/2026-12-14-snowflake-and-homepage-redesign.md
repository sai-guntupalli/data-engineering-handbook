# Snowflake & Homepage Redesign Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Implement Phase 1 (Homepage redesign, 4-Pillar navigation, `###` concept indexing, zero-search tool Concept Maps, `/interview/` Arena, Contextual Technology Sidebar, collapsed setup/fixture cells, `CellMap > 75` guard) and Phase 2 (complete Snowflake `00`–`08` rewrite + verified `tests/fixtures/challenge-checks/snowflake-08-interview-lab.json` + retired redirects).

**Architecture:** Build-time markdown/notebook parsing (`site/lib/notebook-parse.ts`, `site/lib/notebooks.ts`) emits `##` sections (for reading progress) plus nested `###` `children` (`conceptCount`) and `search-index.json` entries (with tool filtering). `site/` renders an intent-driven Homepage, `By Module | A–Z Concept Index` Tool Hub, Contextual Tech Sidebar, and `/interview/` Arena, while `notebooks/topics/snowflake/` is rebuilt into 9 official-docs-ordered notebooks (`00`–`08`) with DuckDB/Python simulations and zero `notebook_standards.py` warnings.

**Tech Stack:** Next.js 15 static export (`output: "export"`, TypeScript, Vitest), Python 3.12+ / DuckDB 2.x / Pytest / `scripts/notebook_standards.py` / `scripts/verify_challenge_answers.py`.

**Spec:** [`docs/superpowers/specs/2026-12-14-handbook-snowflake-pyspark-redesign-design.md`](../specs/2026-12-14-handbook-snowflake-pyspark-redesign-design.md)

## Global Constraints

- Static GitHub Pages export (`site/next.config.ts`: `output: "export"`, `trailingSlash: true`, `NEXT_PUBLIC_BASE_PATH`).
- Reading progress (`ReaderToc`, `site/lib/progress.ts`) continues tracking `##` (`sectionCount`); `###` headings drive `Section.children`, `conceptCount`, TOC jump links, tool concept chips, A–Z index, and `⌘K` search.
- All 13 `TOOL_CATEGORIES` and the 5 `legacy` tools in `site/lib/tools.ts` remain intact for `tools.test.ts`; the 4 Pillars + Legacy Archive map over them in UI helpers.
- All Snowflake notebooks use 2-line `# Setup:` cells (`!pip install -q duckdb~=2.0`), zero `localhost`/credentials, zero learner-facing `assert`s, and pass `make check` with 0 baseline warnings.
- Every retired Snowflake slug (`snowflake-reference-01..05`, `snowflake-practice-01..02`) redirects in `site/lib/retired.ts` (`retired.test.ts` must pass with no chained redirects).

## Review Focus

- `###` heading anchor collisions with `##` headings or duplicate `###` titles across different `##` sections in the same notebook (must share one `createIdAllocator()` per notebook in `parseNotebook` and `createHeadingIds` in `renderMarkdown`).
- `search-index.json` payload size staying compact once ~2,000 `###` entries are added (omit redundant `colabHref` on `h2`/`h3` entries or derive it from `repoPath`, and cap `h2`/`h3` snippets to 90 chars).
- Long setup/sample-data code cells vs small teaching cells: collapsing heuristic must only match `# Fixture:` / `tags: ["fixture"]` or setup/sample-data boilerplate cells (`import duckdb` / `SparkSession.builder` table creation), never short runnable teaching examples.
- `scripts/verify_challenge_answers.py` matching `snowflake-08-interview-lab.ipynb` solution cell IDs, SHA-256 fingerprints, and `**Expected output**` markdown tables.
- Mobile (`375px`) responsiveness of the 4-Pillar Homepage tabs, `By Module | A–Z` Tool Hub, and Contextual Tech Sidebar.

---

### Task 1: Upgrade `notebook-parse.ts` and `render.ts` for `###` Concepts and `fixture` Cells

**Files:**
- Modify: `site/lib/notebook-parse.ts`
- Modify: `site/lib/render.ts`
- Test: `site/tests/notebook-parse.test.ts`

**Interfaces:**
- Produces: `Subsection = { id: string; title: string; snippet: string }`, `Section` with `children: Subsection[]`, `ParsedNotebook.conceptCount: number`, `CellKind` adding `"fixture"`.

- [ ] **Step 1:** Write unit tests in `site/tests/notebook-parse.test.ts` verifying `outlineOf` captures `depth === 2` and `depth === 3`, `parseNotebook` populates `Section.children`, `sectionCount` counts only `##`, `conceptCount` counts `##` + `###`, and `cellKindOf` classifies `# Fixture:` / `tags: ["fixture"]` as `"fixture"` (and `attachOutputs` preserves outputs on `"fixture"`).
- [ ] **Step 2:** Run `npm --prefix site test -- tests/notebook-parse.test.ts` to confirm new tests fail.
- [ ] **Step 3:** Implement `Subsection`, `Section.children`, `conceptCount`, `"fixture"` cell kind, and `renderMarkdown` `h3` ID allocation matching `parseNotebook` order in `site/lib/notebook-parse.ts` and `site/lib/render.ts`.
- [ ] **Step 4:** Run `npm --prefix site test` and confirm all tests pass.
- [ ] **Step 5:** Commit `feat(site): index H3 concepts and add fixture cell kind`.

### Task 2: Upgrade `search.ts`, `search-index.json`, `palette.tsx`, and `SearchView.tsx`

**Files:**
- Modify: `site/lib/search.ts`
- Modify: `site/lib/notebooks.ts`
- Modify: `site/components/palette.tsx`
- Modify: `site/components/SearchView.tsx`
- Test: `site/tests/search.test.ts`

**Interfaces:**
- Consumes: `Section.children` from Task 1.
- Produces: `SearchEntry` with `kind: "notebook" | "section" | "concept"` and `toolFolder: string`; `searchEntries(entries, query, limits, { toolFolder?, kind? })`.

- [ ] **Step 1:** Add failing tests in `site/tests/search.test.ts` for `concept` (`###`) entries, `toolFolder` filtering, and compact snippet/payload shape.
- [ ] **Step 2:** Run `npm --prefix site test -- tests/search.test.ts` to verify failure.
- [ ] **Step 3:** Emit `concept` entries from `Section.children` in `getSearchEntries()` (`site/lib/notebooks.ts`, keeping snippets `<= 90` chars on sections/concepts), add tool & kind filtering to `searchEntries()` (`site/lib/search.ts`), and add Tool + Kind filter pills in `CommandPalette` (`site/components/palette.tsx`) and `SearchView.tsx`.
- [ ] **Step 4:** Run `npm --prefix site test` and verify pass.
- [ ] **Step 5:** Commit `feat(site): add H3 concept search and tool-scoped filtering`.

### Task 3: Add 4-Pillar Mapping, Contextual Tech Sidebar, Nested `ReaderToc`, and `CellMap > 75` Guard

**Files:**
- Modify: `site/lib/tools.ts` (add `PILLARS` presentation helper mapping 13 `TOOL_CATEGORIES` → 4 Pillars + `Legacy Archive`)
- Modify: `site/lib/notebooks.ts` (expose `getPillarViews()`, `getToolModules()`, and `conceptCount`)
- Modify: `site/components/AppShell.tsx` & `site/components/SidebarTools.tsx` (Global 4-Pillar sidebar vs Contextual Technology Module+Concept Tree when `tool` prop is set)
- Modify: `site/components/ReaderToc.tsx` (render nested `###` children under `##`, keep progress on `##`)
- Modify: `site/app/notebooks/[slug]/page.tsx` (collapse `fixture` & large setup cells, guard `CellMap` when `cells.length > 75`)
- Modify: `site/app/globals.css`
- Test: `site/tests/tools.test.ts`, `site/tests/sidebar.test.ts`

- [ ] **Step 1:** Write unit tests for `getPillars()` covering all 48 tools (43 active across 4 Pillars + 5 `legacy` in Legacy Archive) without mutating `TOOL_CATEGORIES`.
- [ ] **Step 2:** Run `npm --prefix site test` to verify failure.
- [ ] **Step 3:** Implement `PILLARS` mapping, Contextual Technology Sidebar in `SidebarTools.tsx` / `AppShell.tsx`, nested `###` links in `ReaderToc.tsx`, collapsed `fixture`/boilerplate setup in `notebooks/[slug]/page.tsx`, and `CellMap > 75` section-bar guard.
- [ ] **Step 4:** Run `npm --prefix site test` and `npm --prefix site run lint` and verify pass.
- [ ] **Step 5:** Commit `feat(site): contextual tech sidebar, nested H3 TOC, and compact reader`.

### Task 4: Redesign Homepage (`/`), Technology Hub (`/tools/[tool]/`), and Add `/interview/` Arena

**Files:**
- Modify: `site/app/page.tsx`, `site/components/HomeHero.tsx`, `site/components/LearningMap.tsx`, `site/components/ToolGrid.tsx`
- Modify: `site/app/tools/[tool]/page.tsx` (add `By Module` with clickable concept chips + `A–Z Concept Index` toggle)
- Create: `site/app/interview/page.tsx` (cross-tool Interview Arena aggregating SQL, PySpark, Python DE/DSA, Snowflake, and Interview Question Bank)
- Modify: `site/app/globals.css`

- [ ] **Step 1:** Implement the Intent-Driven Hero (`Quick Concept Jump` | `Guided Skill Tracks` | `Interview Practice`) + 4-Pillar filterable `ToolGrid` (with direct concept chips and `Show Legacy (5)` toggle) on `/`.
- [ ] **Step 2:** Upgrade `/tools/[tool]/` with `By Module` (showing paired lessons/references/practice + clickable `###` concept chips) and `A–Z Concept Index` tab.
- [ ] **Step 3:** Build `/interview/` (`site/app/interview/page.tsx`) aggregating verified interview drills and question banks across technologies.
- [ ] **Step 4:** Run `npm --prefix site test && npm --prefix site run lint && npm --prefix site run build` and verify clean static build.
- [ ] **Step 5:** Commit `feat(site): intent-driven homepage, zero-search tool hub, and interview arena`.

### Task 5: Rewrite Snowflake Core Modules `00`–`04` (Docs Order + Runnable Simulations)

**Files:**
- Create: `notebooks/topics/snowflake/snowflake-01-architecture-and-warehouses.ipynb`
- Create: `notebooks/topics/snowflake/snowflake-02-tables-storage-and-views.ipynb`
- Create: `notebooks/topics/snowflake/snowflake-03-loading-and-lakehouse.ipynb`
- Create: `notebooks/topics/snowflake/snowflake-04-sql-and-semi-structured.ipynb`
- Modify: `notebooks/topics/snowflake/snowflake-00-start-here.ipynb`

- [ ] **Step 1:** Rewrite `snowflake-00-start-here.ipynb` (30-second mental model, feature decision matrix, DuckDB-vs-Snowflake syntax map, key numbers, 01–08 roadmap).
- [ ] **Step 2:** Author `snowflake-01-architecture-and-warehouses.ipynb` (3-layer architecture, object hierarchy, editions, sizing `XS–6XL`, Gen2, multi-cluster vs scale-up, auto-suspend 60s min, QAS, runnable warehouse billing & queue simulator, 3 *Check yourself* drills).
- [ ] **Step 3:** Author `snowflake-02-tables-storage-and-views.ipynb` (Permanent/Transient/Temp, Hybrid tables, `PK/FK`/`NOT NULL`/`RELY` & Sequences, Standard Views, Secure Views, Materialized Views, Micro-partitions & runnable pruning simulator, Clustering keys & depth, Search Optimization, 3 *Check yourself* drills).
- [ ] **Step 4:** Author `snowflake-03-loading-and-lakehouse.ipynb` (Stages, Storage Integrations/External Volumes, File Formats & 100–250 MB sizing, `COPY INTO`, load metadata/validation/`ON_ERROR`, `COPY INTO @stage`, Snowpipe, Snowpipe Streaming, Schema Evolution, External Tables, Iceberg Tables, Horizon/Polaris, runnable manifest dedupe & `COPY_HISTORY` triage, 3 *Check yourself* drills).
- [ ] **Step 5:** Author `snowflake-04-sql-and-semi-structured.ipynb` (`NTZ`/`LTZ`/`TZ` timestamps, `QUALIFY`, `MERGE`, `PIVOT`/`UNPIVOT`/`GROUP BY ALL`/date spines, `VARIANT`/`OBJECT`/`ARRAY`, colon/dot paths & `TRY_CAST`, `LATERAL FLATTEN`, `OBJECT_CONSTRUCT`/`ARRAY_AGG`, live DuckDB examples + Snowflake syntax side-by-side, 4 *Check yourself* drills).
- [ ] **Step 6:** Run `make format && make check` and `make outputs` on `00`–`04` and verify **0** warnings and clean execution.
- [ ] **Step 7:** Commit `feat(snowflake): rewrite modules 00-04 in docs order with runnable labs`.

### Task 6: Rewrite Snowflake Modules `05`–`08`, Migrate Challenge Fixtures & Retire Old Slugs

**Files:**
- Create: `notebooks/topics/snowflake/snowflake-05-pipelines-and-cortex-ai.ipynb`
- Create: `notebooks/topics/snowflake/snowflake-06-performance-and-cost.ipynb`
- Create: `notebooks/topics/snowflake/snowflake-07-governance-and-sharing.ipynb`
- Create: `notebooks/topics/snowflake/snowflake-08-interview-lab.ipynb`
- Delete: `snowflake-reference-01..05` and `snowflake-practice-01..02`
- Create: `tests/fixtures/challenge-checks/snowflake-08-interview-lab.json` (migrating all 26 verified drills from `snowflake-practice-01` & `02`)
- Delete: `tests/fixtures/challenge-checks/snowflake-practice-01-sql-patterns.json`, `snowflake-practice-02-cost-and-performance.json`
- Modify: `site/lib/retired.ts`, `site/lib/learning-map.ts`, `scripts/ci_notebook_seconds.json`, `scripts/standards_baseline.json`

- [ ] **Step 1:** Author `snowflake-05-pipelines-and-cortex-ai.ipynb` (Streams, Tasks, Dynamic Tables, decision matrix, Transactions/Isolation, Snowpark, UDFs/Stored Procs, Cortex AI SQL & `VECTOR` search with runnable CDC->SCD2 & Cortex dedupe cost labs, 3 *Check yourself* drills).
- [ ] **Step 2:** Author `snowflake-06-performance-and-cost.ipynb` (3 Caching layers, Query Profile, Local/Remote spill triage, SQL anti-patterns, billing model & 10% cloud services, Resource Monitors & Budgets, `QUERY_TAG` & `ACCOUNT_USAGE` diagnostics, live DuckDB timing & FinOps labs, 3 *Check yourself* drills).
- [ ] **Step 3:** Author `snowflake-07-governance-and-sharing.ipynb` (RBAC & system roles, Access/Functional roles/Future grants/Managed access, Dynamic Masking & Row Access Policies, Tags/Classification/`ACCESS_HISTORY`, Network policies/Key-pair auth, Time Travel, Fail-safe, Zero-Copy Cloning + copy-on-write simulator, Replication/Failover, Direct Data Sharing/Listings/Clean Rooms, 3 *Check yourself* drills).
- [ ] **Step 4:** Author `snowflake-08-interview-lab.ipynb` migrating all 26 coding drills (Part A: SQL & `VARIANT`; Part B: `ACCOUNT_USAGE` FinOps) + Part C searchable `###` Production Troubleshooting & Architecture Q&As, and build `tests/fixtures/challenge-checks/snowflake-08-interview-lab.json`.
- [ ] **Step 5:** Delete old `snowflake-reference-01..05` & `snowflake-practice-01..02` + old fixtures, update `site/lib/retired.ts` (including updating `snowflake` entry to `snowflake-00-start-here`), add `snowflake` to `site/lib/learning-map.ts`, and update `scripts/ci_notebook_seconds.json`.
- [ ] **Step 6:** Run full `make validate` (`format`, `check`, `verify-challenges`, `pytest`, `site` tests + `site` build) and inspect rendered `/`, `/tools/snowflake/`, `/interview/`, and `/notebooks/snowflake-02-tables-storage-and-views/` in a local browser.
- [ ] **Step 7:** Commit `feat(snowflake): complete modules 05-08, migrate challenge checks, and retire old slugs`.
