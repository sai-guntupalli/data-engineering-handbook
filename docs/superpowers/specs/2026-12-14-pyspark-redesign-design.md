# PySpark Redesign Spec (00–11 Curriculum, Paired Practice & Coding Exercise UX)

**Date:** 2026-12-14
**Status:** Ready for Planning (companion to [2026-12-14-handbook-snowflake-pyspark-redesign-design.md](./2026-12-14-handbook-snowflake-pyspark-redesign-design.md))
**Scope:** Complete restructuring of `notebooks/topics/pyspark/` (from 34 files to 20 cohesive notebooks), `tests/fixtures/challenge-checks/pyspark-*`, `site/lib/retired.ts`, `site/lib/learning-map.ts`, and PySpark's Coding Exercise presentation (depending on the Phase 1 `site/` infrastructure defined in the companion spec).

---

## 1. Intent & Why

PySpark is currently the largest single topic in the handbook (**34 notebooks, ~107k words, 1,264 code cells, 258 verified practice/challenge solutions**), and its technical examples are strong. However, it fails the fast brush-up and interview-prep user experience for five reasons:

1. **Fragmented 34-file sprawl:** 15 reference files + 15 practice files + `00-start-here` + `concepts-end-to-end` + `coding-challenges` + `15-interview-concepts`, displayed in `/tools/pyspark/` as one flat 34-row table where all 15 references sit above all 15 practices.
2. **Inverted learning order:** `pyspark-reference-01-execution-model` teaches `SparkSession`, Catalyst plans, `explain()`, stages/tasks, AQE, `repartition`/`coalesce`, and caching *before* the reader has ever created a DataFrame (`02`) or read a file (`10`).
3. **Encyclopedia bloat burying everyday APIs:** `reference-04` (43 `###` sections, 6,911 words) and `reference-07` (34 `###` sections) give full standalone sections to `sqrt`, `pow`, `exp`, `log10`, `bround`, `regr_slope`, `regr_r2`, `kurtosis`, `bit_xor`, and `hll_sketch_agg`, drowning out the daily DE and interview workhorses.
4. **210-cell monolithic challenge dump:** `pyspark-coding-challenges.ipynb` packs 41 problems (10,593 words, 210 cells) into one browser page, producing 210 unlabeled `CellMap` ticks and mixing Easy cleaning drills with Hard skew-salting challenges.
5. **Static interview summary:** `pyspark-15-interview-concepts.ipynb` is 9 markdown cells with bold `**Q.**` lines—no `###` headings (so individual questions are invisible to TOC and search) and zero runnable verification.

---

## 2. Goals, Non-Goals & Constraints

### Goals
- **Apache Spark Official Docs progression:** Start with DataFrames, Schemas & File I/O (`01`), then Types, Nulls, Strings & Dates (`02`), Aggregations & Windows (`03`), Joins & Skew (`04`), Complex Types & `VARIANT` (`05`), Spark SQL & UDFs (`06`), Execution Internals & Tuning (`07`), and Structured Streaming & Medallion Production (`08`).
- **Keep all regular everyday functions:** Explicitly preserve every commonly used PySpark DataFrame, String, Conditional, Safe Math, Hashing, and Date/Timezone function (`current_date`, `to_date`, `to_timestamp`, `date_format`, `date_trunc`, `date_add`/`sub`, `datediff`, `months_between`, `last_day`, `next_day`, `sequence`, `from_utc_timestamp`, `convert_timezone`, `unix_timestamp`, `trim`, `concat_ws`, `split`, `regexp_extract`/`replace`, `when`/`otherwise`, `coalesce`, `greatest`/`least`, `round`, `xxhash64`, etc.), organized into logical `###` groups instead of 68 micro-sections.
- **Zero lost drills:** Migrate and preserve all **217 verified exercises** from `pyspark-practice-01..15` into **8 paired practice notebooks (`pyspark-practice-01..08`)** matching `pyspark-01..08` 1:1, plus **2 focused challenge notebooks (`09`, `10`)** holding the 41 coding challenges, plus **`11-interview-qa`**. Total: **20 notebooks** (down from 34).
- **Upgraded Coding Exercise UX:** Clean requirements & sample I/O tables before code, collapsed fixture setup, 3 progressive hints (`<details>`), dual **PySpark DataFrame / SparkSQL** framing where applicable, and verified solutions with `explain()` / partition-balance output.

### Non-Goals
- Dropping verified exercises or relaxing `tests/fixtures/challenge-checks/` coverage.
- Introducing live cluster dependencies (all code runs on Spark 4.0 local mode `local[2]`, Colab-ready).

### Constraints
- Every module (`01..08`) must pass `scripts/audit_notebooks.py` and `scripts/notebook_standards.py` with **0 baseline warnings** (two-line `# Setup:` cell, `What to notice` per 2 code cells, `Check yourself`, `Key takeaways`, `**Next:**`, no learner `assert`s).
- Every practice (`practice-01..08`) and challenge (`09`, `10`) notebook must pass `make verify-challenges` against updated `tests/fixtures/challenge-checks/`.
- Every retired slug from the old 34-file layout must redirect in `site/lib/retired.ts`.

---

## 3. Complete PySpark Curriculum (`00` → `11`, 20 Notebooks)

### 3.1 Core Modules (`pyspark-00` through `pyspark-08`)

| Slug | Title | `##` Sections & `###` Concepts | Source Consolidation & Cuts |
|---|---|---|---|
| `pyspark-00-start-here` | **PySpark 0: Start Here & Cheat Sheet** | `### Spark Architecture in 30 Seconds` · `### API Decision Matrix (DataFrame vs SparkSQL vs Pandas UDF)` · `### Spark 4.0 Key Defaults & Configs` · `### Rare Functions Quick Reference Table` | Consolidates `pyspark-00`; moves trivial math/stats (`sqrt`, `pow`, `exp`, `log*`, `bround`, `pmod`, `regr_*`, `skewness`, `kurtosis`, `bit_*`, `hll_*`, `dayname`) into a single 1-page lookup table |
| `pyspark-01-dataframes-schemas-and-io` | **PySpark 1: DataFrames, Schemas & Reading/Writing** | **Sessions & DataFrames:** `### SparkSession.builder & Local/Prod Configs` · `### Creating DataFrames & StructType / DDL Schemas` · `### select, selectExpr & withColumns` · `### Renaming & Dropping Columns` · `### filter / where, distinct & dropDuplicates` · `### Sorting & Limiting (asc_nulls_last)` · `### union vs unionByName` · `### Sampling, Splitting & Moving Data to Driver`<br>**Reading & Writing:** `### DataFrameReader (CSV, JSON, Parquet, ORC)` · `### Malformed Records (_corrupt_record) & _metadata` · `### File Selection (pathGlobFilter, recursiveFileLookup, modifiedAfter)` · `### JDBC Sources` · `### DataFrameWriter, partitionBy & Dynamic Partition Overwrite` · `### Delta Lake Essentials (MERGE, Time Travel, Optimize)` | Merges old Ref 02 + Ref 10 into Spark Docs Chapter 1 order; paired with `pyspark-practice-01` |
| `pyspark-02-types-nulls-and-core-functions` | **PySpark 2: Types, Nulls, Strings, Dates & Core Functions** | **Types & Nulls:** `### Spark SQL Data Types & Decimal Precision` · `### timestamp vs timestamp_ntz` · `### cast vs try_cast & ANSI Mode` · `### Three-Valued Logic, eqNullSafe (<=>) & coalesce` · `### DataFrame Null Methods (na.drop, na.fill, na.replace)`<br>**Core Expressions & Strings:** `### Column Basics (col, lit, expr) & Conditional Logic (when/otherwise, greatest, least)` · `### Predicates (isin, between, like, ilike, rlike, contains/startswith/endswith)` · `### String Cleaning & Formatting (trim, lower/upper/initcap, concat_ws, substring, lpad/rpad)` · `### String Splitting & Regex (split, split_part, regexp_extract, regexp_replace)` · `### Safe Math & Rounding (round, ceil/floor, abs, try_divide)` · `### Hashing & IDs (xxhash64, sha2, md5, uuid, monotonically_increasing_id)`<br>**Dates & Timezones:** `### Date Parsing & Formatting (current_date, current_timestamp, to_date, to_timestamp, try_to_timestamp, date_format, make_date)` · `### Date Extraction & Truncation (year, quarter, month, dayofmonth, dayofweek, weekofyear, hour/minute/second, date_trunc, trunc)` · `### Date Arithmetic & Calendars (date_add, date_sub, add_months, datediff, months_between, timestamp_diff, last_day, next_day, sequence, make_interval)` · `### Timezones & Unix Epochs (from_utc_timestamp, to_utc_timestamp, convert_timezone, unix_timestamp, from_unixtime)` | Merges old Ref 03 + Ref 04 + Ref 05; retains **all** regular DE string/date/null/safe-math functions in logical `###` groups; paired with `pyspark-practice-02` |
| `pyspark-03-aggregations-and-windows` | **PySpark 3: Aggregations & Window Functions** | **Aggregations:** `### groupBy, Null Keys & HAVING` · `### Conditional Aggregates (count_if, sum(when(...)), FILTER)` · `### Core & Approximate Metrics (sum, avg, max_by, min_by, approx_count_distinct, percentile_approx)` · `### Collecting Values (collect_list, collect_set, listagg)` · `### Pivot & Unpivot (melt / stack)` · `### Rollup, Cube & GROUPING SETS`<br>**Window Functions:** `### Window & WindowSpec (How Spark Shuffles Windows)` · `### Ranking (row_number, rank, dense_rank, ntile, percent_rank)` · `### Offsets & Value Functions (lag, lead, first/last ignorenulls, nth_value)` · `### ROWS vs RANGE Frames & Running Totals` · `### Top-N Per Group, Deduplication & Gaps/Islands` | Merges old Ref 07 + Ref 08; paired with `pyspark-practice-03` |
| `pyspark-04-joins-and-skew` | **PySpark 4: Joins, Correctness Traps & Skew Handling** | **Join Semantics:** `### Join Types (Inner, Left, Right, Full, Cross)` · `### Left Semi & Left Anti Joins` · `### Multi-Key, Non-Equi & Null-Safe Join Conditions` · `### Column Name Collisions & Self-Joins`<br>**Correctness & Execution:** `### Correctness Traps (1:N Fan-out & NOT IN Nulls)` · `### Broadcast Hash Join vs Sort Merge Join vs Shuffle Hash` · `### Skewed Joins & Selective Salting` · `### AQE Skew Join Optimization` | Preserves full rigor of old Ref 09; paired with `pyspark-practice-04` |
| `pyspark-05-complex-types-and-variant` | **PySpark 5: Arrays, Structs, Maps, JSON & VARIANT** | **Nested Data:** `### struct, array & create_map` · `### explode, explode_outer, posexplode & inline` · `### Higher-Order Functions (transform, filter, exists, aggregate)` · `### Building & Flattening Nested Schemas (collect_list + struct)`<br>**JSON & VARIANT:** `### Parsing & Serializing JSON (from_json, to_json, schema_of_json, get_json_object)` · `### Spark 4.0 VARIANT (parse_json, variant_get, try_variant_get)` | Streamlines old Ref 06; paired with `pyspark-practice-05` |
| `pyspark-06-spark-sql-and-udfs` | **PySpark 6: Spark SQL, Catalog & Python/Pandas UDFs** | **Spark SQL & Catalog:** `### spark.sql, Parameterized Queries & Temp/Global Views` · `### Moving Between Spark SQL & DataFrames` · `### spark.catalog, Managed vs External Tables & DDL` · `### Dynamic SQL (IDENTIFIER(), Variables & SQL Functions)`<br>**Python UDFs & Vectorization:** `### Standard Python UDFs vs Arrow-Optimized Python UDFs` · `### Pandas UDFs (Series-to-Series & Grouped Aggregate)` · `### applyInPandas, mapInPandas & cogroup` · `### Python UDTFs (@F.udtf)` · `### Choosing Built-ins vs UDFs` | Combines old Ref 11 + Ref 12; paired with `pyspark-practice-06` |
| `pyspark-07-execution-model-and-tuning` | **PySpark 7: Execution Internals, Query Plans & Tuning** | **Execution Model:** `### Lazy Evaluation, Transformations vs Actions` · `### Narrow vs Wide Transformations, Jobs, Stages & Tasks` · `### Partitions, repartition vs coalesce & Shuffle Sizing` · `### Reading explain() & Physical Operators (Exchange, Broadcast, WholeStageCodegen)`<br>**Tuning & AQE:** `### Spark UI Triage & Benchmarking with noop` · `### Adaptive Query Execution (Coalescing, Join Switch, Skew)` · `### Column Pruning, Predicate Pushdown & Dynamic Partition Pruning` · `### Small Files, Caching (MEMORY_AND_DISK) & Checkpointing` · `### Code-Level Anti-Patterns & Config Cheat Sheet` | Combines old Ref 01 + Ref 13 in logical position after core APIs; paired with `pyspark-practice-07` |
| `pyspark-08-streaming-and-production` | **PySpark 8: Structured Streaming & Production Pipelines** | **Structured Streaming:** `### Streams as Unbounded Tables (readStream / writeStream)` · `### Triggers (availableNow, processingTime), Output Modes & Checkpoints` · `### Event-Time Windows, Watermarks & session_window` · `### Streaming Deduplication & Stream-Static / Stream-Stream Joins` · `### foreachBatch for Idempotent Sinks`<br>**Production & End-to-End:** `### Idempotent Writes & High-Water Marks` · `### CDC Apply & SCD Type 2 with MERGE` · `### Medallion Bronze → Silver → Gold & Quarantine Gates` · `### Unit Testing (assertDataFrameEqual, assertSchemaEqual)` | Combines old Ref 14 + Ref 15 + `pyspark-concepts-end-to-end`; paired with `pyspark-practice-08` |

### 3.2 Paired Practice Modules (`pyspark-practice-01` through `pyspark-practice-08`)

Every practice notebook pairs **1:1** with its corresponding module (`pyspark-01`..`pyspark-08`), preserving all **217 verified exercises** from old `pyspark-practice-01..15`:

| New Practice File | Migrated Exercises From | Target Fixture |
|---|---|---|
| `pyspark-practice-01-dataframes-schemas-and-io` | Old `practice-02` + `practice-10` | `tests/fixtures/challenge-checks/pyspark-practice-01-dataframes-schemas-and-io.json` |
| `pyspark-practice-02-types-nulls-and-core-functions` | Old `practice-03` + `practice-04` + `practice-05` | `tests/fixtures/challenge-checks/pyspark-practice-02-types-nulls-and-core-functions.json` |
| `pyspark-practice-03-aggregations-and-windows` | Old `practice-07` + `practice-08` | `tests/fixtures/challenge-checks/pyspark-practice-03-aggregations-and-windows.json` |
| `pyspark-practice-04-joins-and-skew` | Old `practice-09` | `tests/fixtures/challenge-checks/pyspark-practice-04-joins-and-skew.json` |
| `pyspark-practice-05-complex-types-and-variant` | Old `practice-06` | `tests/fixtures/challenge-checks/pyspark-practice-05-complex-types-and-variant.json` |
| `pyspark-practice-06-spark-sql-and-udfs` | Old `practice-11` + `practice-12` | `tests/fixtures/challenge-checks/pyspark-practice-06-spark-sql-and-udfs.json` |
| `pyspark-practice-07-execution-model-and-tuning` | Old `practice-01` + `practice-13` | `tests/fixtures/challenge-checks/pyspark-practice-07-execution-model-and-tuning.json` |
| `pyspark-practice-08-streaming-and-production` | Old `practice-14` + `practice-15` | `tests/fixtures/challenge-checks/pyspark-practice-08-streaming-and-production.json` |

### 3.3 Interview & Coding Lab (`09`–`11`)

Splits the 210-cell `pyspark-coding-challenges` and 9-cell `pyspark-15-interview-concepts` into three crisp, scannable notebooks:
- **`pyspark-09-interview-challenges-core`:** Problems 1–20 from `pyspark-coding-challenges` (DataFrame cleaning, semi/anti joins, self-joins, null handling, strings, dates, `explode_outer`, pivot/unpivot, UDF replacement, broadcast join, full-outer reconciliation, ranking, lag/lead, running totals, Top-N, aggregations with nulls).
- **`pyspark-10-interview-challenges-advanced`:** Problems 21–41 from `pyspark-coding-challenges` (rollup/grouping, deterministic deduplication, Spark SQL CTEs, multi-step window/join pipelines, JSON/VARIANT parsing, selective skew salting + `explain()` plan verification).
- **`pyspark-11-interview-qa`:** Replaces `pyspark-15-interview-concepts`. Every interview question promoted to its own `###` heading (searchable & deep-linkable), grouped by `##` topic (`Architecture & Execution`, `DataFrames & Correctness Traps`, `Joins, Windows & Deduplication`, `Nested Data & UDFs`, `Streaming & Idempotency`, `Performance & Spill Triage`) with concise **API + Engine + Production Concern** answers and runnable verification snippets where helpful.

---

## 4. Coding Exercise Standard (Applied to `practice-01..08`, `09`, `10`)

Every PySpark exercise cell sequence follows this exact layout (mirrored by the site reader):
1. **Heading & Metadata:** `## Exercise N: <Title>` (or `### Problem N: <Title>` in `09`/`10`), followed by `**Difficulty:** Easy|Medium|Hard · about N min · **Practises:** [<concept>](pyspark-0X-...#<anchor>)`.
2. **Pipeline Context & Rules:** 1 sentence on real-world relevance + bulleted edge-case requirements (null behavior, tie-breakers, column names, sort order).
3. **Sample Input & Expected Output Tables (Markdown):** Rendered upfront before any code so the user can reason about the problem without reading `createDataFrame` setup code.
4. **Collapsed Input Fixture Cell (`tags: ["fixture"]` or `# Fixture:`):** Creates the problem's local DataFrames (if different from the shared shop tables). Do **not** overload `setup` (which skips output attachment in `attachOutputs`); instead, Phase 1 `site/lib/notebook-parse.ts` adds a dedicated `fixture` cell kind so it renders collapsed inside `<details class="setup-cell">` with summary `"Input fixture cell: creates sample DataFrames — click to expand"` while preserving executed outputs.
5. **Progressive Hints (`<details>` block in markdown):** 2–3 incremental hints (edge cases, window/join choice, plan check) before revealing the solution. *(Builder note: never put `"Show solution"` inside `<summary>`, which `scripts/notebook_standards.py` `details-solution` rejects—use `<summary>Stuck? Step-by-step hints</summary>`.)*
6. **Starter Cell:** Clean stub (`result = ...` or `def solve(...):`)—supports **PySpark DataFrame** and, where applicable, notes **SparkSQL** equivalence.
7. **Hidden Verified Solution (`tags: ["solution"]`):** Idiomatic PySpark DataFrame solution (plus `# SparkSQL equivalent:` block when instructive), followed by executed output (`.show()` / `explain()` / partition balance) and verified by `tests/fixtures/challenge-checks/`. *(Note: `scripts/verify_challenge_answers.py` matches solutions by Jupyter cell `id` and SHA-256 `fingerprint`, and parses `**Expected output**` markdown tables—regenerate `tests/fixtures/challenge-checks/*.json` after consolidating cells.)*

---

## 5. Retired Slugs (`site/lib/retired.ts`)

Every removed file from the 34-notebook layout must be registered in `RETIRED_NOTEBOOKS`, **and any existing earlier entries in `site/lib/retired.ts` (e.g., `pyspark-01-how-spark-runs`, `pyspark-drills-*`, `pyspark-tuning`) whose `movedTo` currently targets a `pyspark-reference-*` or old `pyspark-practice-*` slug MUST be updated to point directly to the new target slug**, because `assertRetiredNotebooksMoved` in `site/lib/notebooks.ts` fails the build if any `movedToPath` is missing:
- `pyspark-reference-01-execution-model` → `pyspark-07-execution-model-and-tuning`
- `pyspark-reference-02-dataframe-api` → `pyspark-01-dataframes-schemas-and-io`
- `pyspark-reference-03-types-casting-and-nulls` → `pyspark-02-types-nulls-and-core-functions`
- `pyspark-reference-04-functions-strings-and-math` → `pyspark-02-types-nulls-and-core-functions`
- `pyspark-reference-05-dates-and-times` → `pyspark-02-types-nulls-and-core-functions`
- `pyspark-reference-06-complex-types-and-json` → `pyspark-05-complex-types-and-variant`
- `pyspark-reference-07-aggregations` → `pyspark-03-aggregations-and-windows`
- `pyspark-reference-08-window-functions` → `pyspark-03-aggregations-and-windows`
- `pyspark-reference-09-joins` → `pyspark-04-joins-and-skew`
- `pyspark-reference-10-reading-and-writing` → `pyspark-01-dataframes-schemas-and-io`
- `pyspark-reference-11-spark-sql-and-catalog` → `pyspark-06-spark-sql-and-udfs`
- `pyspark-reference-12-python-udfs-and-pandas` → `pyspark-06-spark-sql-and-udfs`
- `pyspark-reference-13-performance` → `pyspark-07-execution-model-and-tuning`
- `pyspark-reference-14-structured-streaming` → `pyspark-08-streaming-and-production`
- `pyspark-reference-15-production-patterns` → `pyspark-08-streaming-and-production`
- `pyspark-concepts-end-to-end` → `pyspark-08-streaming-and-production`
- `pyspark-practice-01-execution-model` → `pyspark-practice-07-execution-model-and-tuning`
- `pyspark-practice-02-dataframe-api` → `pyspark-practice-01-dataframes-schemas-and-io`
- `pyspark-practice-03-types-casting-and-nulls` → `pyspark-practice-02-types-nulls-and-core-functions`
- `pyspark-practice-04-functions-strings-and-math` → `pyspark-practice-02-types-nulls-and-core-functions`
- `pyspark-practice-05-dates-and-times` → `pyspark-practice-02-types-nulls-and-core-functions`
- `pyspark-practice-06-complex-types-and-json` → `pyspark-practice-05-complex-types-and-variant`
- `pyspark-practice-07-aggregations` → `pyspark-practice-03-aggregations-and-windows`
- `pyspark-practice-08-window-functions` → `pyspark-practice-03-aggregations-and-windows`
- `pyspark-practice-09-joins` → `pyspark-practice-04-joins-and-skew`
- `pyspark-practice-10-reading-and-writing` → `pyspark-practice-01-dataframes-schemas-and-io`
- `pyspark-practice-11-spark-sql-and-catalog` → `pyspark-practice-06-spark-sql-and-udfs`
- `pyspark-practice-12-python-udfs-and-pandas` → `pyspark-practice-06-spark-sql-and-udfs`
- `pyspark-practice-13-performance` → `pyspark-practice-07-execution-model-and-tuning`
- `pyspark-practice-14-structured-streaming` → `pyspark-practice-08-streaming-and-production`
- `pyspark-practice-15-production-patterns` → `pyspark-practice-08-streaming-and-production`
- `pyspark-coding-challenges` → `pyspark-09-interview-challenges-core`
- `pyspark-15-interview-concepts` → `pyspark-11-interview-qa`

---

## 6. Execution Order & Verification Checklist for Builders

> **Dependency note:** Implement `site/` infrastructure (`###` indexing, `fixture` cell kind, `By Module | A–Z Concept Index`, and the `CellMap > 75` guard from [2026-12-14-handbook-snowflake-pyspark-redesign-design.md](./2026-12-14-handbook-snowflake-pyspark-redesign-design.md)) **before or alongside** migrating the PySpark notebooks—especially since `pyspark-practice-02` merges 46 exercises (~250+ cells) and relies on the `CellMap > 75` section-progress bar.

1. Update hardcoded slug references in `tests/test_ci_plan.py` (currently references `pyspark-practice-09-joins.ipynb`), `scripts/ci_notebook_seconds.json`, `site/lib/learning-map.ts` (replacing all 33 old `pyspark-*` slugs), `site/lib/retired.ts`, and `scripts/standards_baseline.json`.
2. Run `make format` and `make check` (`audit_notebooks.py` + `notebook_standards.py`) — confirm **0** baseline warnings on all 20 `pyspark-*` notebooks.
3. Run `make verify-challenges` and `pytest` — confirm all 217 practice exercises (`pyspark-practice-01..08`) and 41 coding challenges (`pyspark-09` & `pyspark-10`) pass `scripts/verify_challenge_answers.py` reference + regression checks (with `compare_table` rejection verified by `tests/test_challenge_verification.py`).
4. Run `make outputs` + `npm --prefix site test` + `npm --prefix site run build` — confirm pre-executed outputs, `##`/`###` anchors, `By Module | A–Z Concept Index`, `fixture` collapsing, and every retired redirect resolve cleanly.
