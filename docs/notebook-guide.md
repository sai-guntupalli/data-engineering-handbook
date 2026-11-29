# Notebook guide

This guide explains the rules every handbook notebook follows: what each rule asks for, why it exists, and how
the tooling checks it. [CONTRIBUTING.md](../CONTRIBUTING.md) has the short version and the commit checklist;
read this guide when you write a new notebook or rework an old one.

The handbook is read by data engineers who are learning. Most rules come from one question: *could a reader who
has not seen this before understand the concept from the page alone, and run it in Colab?*

## Contents

1. [How the rules are enforced](#how-the-rules-are-enforced)
2. [Notebook types](#notebook-types)
3. [Rules for every notebook](#rules-for-every-notebook)
4. [Writing explanations and examples](#writing-explanations-and-examples)
5. [Structure by notebook type](#structure-by-notebook-type)
6. [The standards check in detail](#the-standards-check-in-detail)
7. [Before you open a pull request](#before-you-open-a-pull-request)

## How the rules are enforced

| what | command | checks |
| --- | --- | --- |
| formatter | `make format` | canonical JSON, credit line, Open in Colab badge, outputs stripped, stable cell ids |
| Colab audit | `make check` (`scripts/audit_notebooks.py`) | one `# Title`, no skipped heading levels, no empty cells, working relative links, valid Python, no magics or `localhost`, every third-party import installed by the setup cell |
| standards check | `make check` (`scripts/notebook_standards.py`) | teaching structure: What to notice notes, Check yourself, Key takeaways, Difficulty lines, solution cells, depth rules |
| execution | `make notebooks` / `make outputs` | every notebook runs top to bottom without errors |
| answer checks | `make verify-practice`, `make verify-challenges` | practice and challenge solutions pass their checks, and a deliberately wrong answer fails them |
| everything | `make validate` | all of the above, as CI runs it |

The checks catch structure, not truth. Nothing checks that a *What to notice* note matches the output, or that an
explanation is clear. That part depends on the author running the notebook and reading the output (see
[Check every note against a fresh run](#check-every-note-against-a-fresh-run)).

## Notebook types

The file name decides the type, and the type decides which structure rules apply. The site uses the same words to
group notebooks on a tool's page.

| type | file name contains | purpose | example |
| --- | --- | --- | --- |
| start here | `-00-` or `start-here` | orientation for a series | `sql-00-start-here.ipynb` |
| lesson | none of the words below | teaches one topic end to end | `kafka.ipynb`, `sql-06-joins.ipynb` |
| reference | `reference` | a cookbook: every feature of a topic, one entry each | `pyspark-reference-02-dataframe-api.ipynb` |
| practice | `practice`, `drill`, `challenge`, `coding-problems` | exercises with hidden solutions | `python-practice-01-values-and-numbers.ipynb` |
| interview | `interview` | interview questions and model answers | `sql-14-interview-concepts.ipynb` |

Naming rules (lowercase kebab-case, starting with the tool folder name, unique across the repository because the
file name is the page URL) are in [CONTRIBUTING.md](../CONTRIBUTING.md#naming-notebooks).

## Rules for every notebook

### It runs in Colab

"Runtime → Run all" in a fresh Colab runtime must finish without errors, and CI executes every notebook to prove
it. A reader who opens a notebook from the site and hits an import error or a missing file usually gives up, so a
notebook that does not run is treated as broken.

### A two-line setup cell

If the notebook imports anything outside the standard library, its first code cell installs it:

```python
# Setup: installs the packages this notebook needs when they are missing (e.g. in Colab).
!pip install -q pyspark~=4.0.0 pandas pyarrow
```

- **Exactly two lines.** The `# Setup:` comment comes first, because `make verify-challenges` inserts its helpers
  right after that cell.
- **Bare specs.** No quotes and no `<` or `>`. The line runs in a shell, where `>` redirects output, and the audit
  reads package names from the specs. Use `~=` for a version range.
- **Match `pyproject.toml`.** Add the same packages to the `notebooks` extra, so local runs and CI have them.
- **Every import counts.** The audit fails when a code cell imports a package the setup line does not install. For
  example, adding `import pandas as pd` to one example means `pandas` must be in the setup line.

### Short setup and sample data

After the install line, start the session or connection and create the sample data in a cell or two. Create only
the tables the notebook uses, and comment any setting that is not a default:

```python
.config("spark.sql.shuffle.partitions", "4")  # the default of 200 is far too many for tiny data
```

Small, deliberate sample data is part of the teaching. Give it the cases the examples need: a customer with no
region, an order with no customer, a duplicate event, a timestamp just after midnight. Then say what those cases
are in the setup markdown, so readers know what to look for later.

### No live systems

Never connect to `localhost`, a cloud endpoint, or anything that needs credentials. Use in-process stand-ins:

| instead of | use |
| --- | --- |
| a warehouse | DuckDB |
| a Spark cluster | PySpark local mode |
| Delta / Iceberg tables | `delta-spark`, `deltalake`, `pyiceberg` with a SQLite catalog |
| Redis, MongoDB, AWS | `fakeredis`, `mongomock`, `moto` |
| anything else | a small pure-Python simulation |

### Platform-only code goes in markdown

YAML, shell commands, Scala, Kubernetes manifests, and SQL dialects DuckDB cannot run go in a fenced block in a
markdown cell. A code cell is a promise that the reader can run it. The audit rejects shell escapes and IPython
magics in code cells; the only exception is the setup cell's `!pip install` line.

### Headings and prose

- **Headings.** One `# Title` in the first cell, then `##` sections and `###` subsections, without skipping a
  level. Headings become anchors that other notebooks and the learning map link to, so keep existing headings
  when you rewrite a notebook.
- **One idea per markdown cell**, with a runnable example under it.
- **Sentence case** for titles. Keep product names as their makers write them (`Apache Kafka`, `dbt`).

### No committed outputs

`make format` strips outputs and execution counts. The site's results come from `make outputs`, which executes the
notebooks into `build/executed` (git-ignored). Committed outputs would only be diff noise, and could disagree with
the code next to them.

### Last reviewed

Tool pages end their opening paragraph with:

```markdown
*Last reviewed: November 2026, against Apache Spark 4.0.*
```

Managed services use "against the <service> documentation as of <Month YYYY>". Update the line whenever you check
the page against a new release, and confirm version-specific facts against official docs or release notes.

## Writing explanations and examples

These rules matter most and are the hardest to check automatically. They come from reader feedback on the early
notebooks:
- explanations were one or two vague lines
- notes were hard to understand
- several methods were grouped under one heading with two or three uncommented examples at the end
- examples transformed data the reader had never seen

### Explain the concept, not just the syntax

Assume the reader is a working data engineer who has not used this feature yet. An entry explains:

1. **What it does**, in plain words.
2. **How it behaves** where that is not obvious: lazy or eager, in place or a copy, what happens to nulls, what
   Spark does in the plan, where the cost is.
3. **When to use it** (and when not to), with a data-engineering reason.

Add a table when there are parameters or options to compare. Be complete without padding: three precise
sentences beat a paragraph of filler, and a long notebook is fine when every paragraph teaches something.

| weak | better |
| --- | --- |
| "`rstrip` removes characters from the end." | "`strip(chars)` removes **any combination** of the given characters from both ends. `"stats.csv".rstrip(".csv")` gives `"stat"`, because it strips `.`, `c`, `s` and `v`, not the suffix. Use `removesuffix`." |
| "Use a watermark for late data." | "A watermark tells Spark how late data may arrive. With a 5-minute delay, once an event at 09:22 has been seen the watermark is 09:17. The window 09:00–09:10 is then final: it is written out and its state is dropped." |

### Show the input before transforming it

Before an example changes data, print the data it starts from: `orders.show()`, `print("input:", rows)`, or the
files that landed in a streaming folder. A reader cannot judge a result without seeing the starting point.

```python
# Input:
customers.select("customer_id", "name").show(3)

@F.udf("string")
def mask_name(name):
    if name is None:                       # null inputs arrive as None: handle them
        return None
    return name[0] + "*" * (len(name) - 1)

customers.select("name", mask_name("name").alias("masked")).show(3)
```

When the input is generated (a million-row range, a random sample), print a few rows of it.

### Cover every method the heading names, with a comment on each

If a heading or table lists `withColumnRenamed`, `withColumnsRenamed`, `toDF` and `alias`, the example runs all
four, one at a time, each with a short comment saying what it does. Label printed values so the output reads on
its own:

```python
print("lower():     ", t.lower())          # simple lowercase
print("casefold():  ", t.casefold())       # ß becomes ss: made for comparisons
```

Comments explain *why* or *what to expect*, not the obvious (`# loop over rows` adds nothing). Show the failure
modes too: when a call raises, or silently returns the wrong thing, run it inside `try`/`except` (or the
`expected_error()` helper in the PySpark notebooks) and print the error.

### Teach with output, not asserts

An example shows its result with `print`, `.show()`, `explain()` or a table. Do not `assert` answers in
learner-facing cells: an assert that passes prints nothing, so the reader learns nothing from it. Keep an assert
only when checking is the lesson itself, such as a unit test or a pipeline's quality gate, and write gates as clear
errors (`raise ValueError(...)`) where you can. Maintainer checks go in `tests/fixtures/`.

### End each example with a *What to notice* note

After the output, add a short note in its own markdown cell:

```markdown
**What to notice:** order 2 ended as `returned` (lsn 11, its last change), order 5 is gone and order 13 was
inserted. Merging the raw feed fails because two changes match order 2 in one statement.
```

A good note:
- **points at a specific part of the output**: the row that disappeared, the `Exchange` in the plan, the count
  that did not change
- **says why it happened**
- **uses the real values** from the output, so the reader can find them

Avoid notes that restate the code ("the example renames a column") or stay abstract ("this shows how renaming
works").

### Check every note against a fresh run

Nothing asserts the numbers in a note, so a note can quietly drift from the output. Whenever you change an example:

1. Run the notebook (`make outputs`, or execute it locally).
2. Read each output next to its note.
3. Fix the note to match what actually happened.

When a note claims something about behaviour (a seed makes a sample stable, a type mismatch raises, Spark plans a
broadcast join), run it and look; do not write it from memory. In past rewrites several notes turned out wrong this
way. For example, an Arrow UDF *converts* a mistyped return value instead of raising, and subtracting two datetimes
in the same time zone gives wall-clock time, not elapsed time.

Make outputs deterministic where you can: sort before `show()`, print type names instead of object reprs (which
contain memory addresses), and describe timings in relative terms ("several times faster"), because exact seconds
change from machine to machine.

## Structure by notebook type

### Lessons

A lesson teaches one topic end to end:

1. `# Title`, credit, Colab badge, and a one-paragraph summary (with *Last reviewed* on tool pages).
2. Setup and sample data.
3. `##` topic sections, each with explanation, examples, and *What to notice* notes. Put **Where it matters**
   (a real use) and **Watch out for** (a common mistake) callouts under the topic they describe, not in Setup.
4. `## Check yourself`: at least two questions, each with an empty cell to try it and a `solution`-tagged answer.
5. `## Key takeaways`: at least three bullets that summarise. Don't copy a callout word for word.
6. A closing `**Next:**` link to the next notebook.

### References (cookbooks)

A reference covers every feature of a topic so readers can look one up. It has:

1. Title cell, setup cells, and a `## Contents` table linking each `##` section and its `###` entries.
2. One `###` entry per feature, in this order:
   - an explanation (what it does, how it behaves, when to use it)
   - a parameter or comparison table where useful
   - an example that prints its input, runs each listed method with a comment, and shows failure modes
   - a *What to notice* note
3. A closing `**Next:**` line pointing at the matching practice notebook.

References are exempt from Check yourself and Key takeaways; their practice notebooks do that job.

### Practice, drills and challenges

Each exercise is laid out the same way:

1. A heading: `## Exercise 1: Parse an integer or return None`.
2. A line right under it: `**Difficulty:** Easy · about 5 min · **Practises:** [entry](link)`. Use Easy, Medium
   or Hard with an honest time estimate. Link the reference entries it practises.
3. One sentence on why the task matters in real pipelines.
4. The task statement, then **sample calls** or **sample input** with the complete expected output, all before
   any code.
5. An empty code cell with a stub for the reader to fill in.
6. The answer in a code cell tagged `solution` (*Cell → Cell Tags* in Jupyter, or `"tags": ["solution"]` in the
   cell metadata). The site shows it closed. Solve it in code: a solution that only prints a sentence fails the
   check.

Keep grading out of the learner-facing notebook. Python practice checks live in `tests/fixtures/practice-checks/`
and SQL/PySpark challenge checks in `tests/fixtures/challenge-checks/`. Give each exercise 6–10 checks covering:
- empty input
- a single item
- duplicates and ties
- `None`
- the trap the exercise teaches

Each check must fail for a plausible wrong answer. `make verify-practice` and `make verify-challenges` confirm
this by running the reference solution and a deliberately wrong one. Don't put scoreboards or pass/todo output in
the notebook.

## The standards check in detail

`scripts/notebook_standards.py` turns the structure above into warnings. Besides checking that sections exist, it
checks **depth**, because one note and a one-line Check yourself would otherwise pass on any notebook:

| rule | applies to | requires |
| --- | --- | --- |
| `long-setup`, `setup-comment` | all | the two-line setup cell, starting with `# Setup:` |
| `asserts` | lessons, start pages, references, interview | no `assert` in learner cells (except inside `test_*` / `assert_*` helpers) |
| `what-to-notice` | lessons | at least one What to notice note |
| `check-yourself`, `takeaways` | lessons | `## Check yourself` and `## Key takeaways` sections |
| `notes-ratio` | lessons | at least one What to notice note per two example cells |
| `exercises` | lessons | at least two questions under Check yourself |
| `takeaway-count` | lessons | at least three Key takeaways |
| `takeaway-copied` | lessons | takeaways that summarise, not a callout repeated word for word |
| `topic-callouts` | lessons | Where it matters / Watch out for under a topic, not in Setup |
| `difficulty` | practice | a `**Difficulty:**` line under every exercise |
| `solutions` | practice | a `solution`-tagged cell for every exercise |
| `details-solution` | practice | answers in solution-tagged code cells, not `<details>` blocks |
| `prose-solution` | all | solution cells with code, not only `print("<sentence>")` |
| `boilerplate` | all | no paragraph pasted into more than three notebooks across folders |
| `next` | all but references | a closing `**Next:**` link |

Notebooks written before the check have their known warnings recorded in `scripts/standards_baseline.json`. CI
fails when a notebook **gains** a warning that is not in the baseline, so the handbook can only move towards the
standard. After you fix an older notebook, shrink its entry and commit the smaller baseline:

```bash
uv run --no-project python scripts/notebook_standards.py --update-baseline
```

To see every warning, baseline included, run `uv run --no-project python scripts/notebook_standards.py --all`.

### Avoiding boilerplate

The `boilerplate` rule exists because pasted paragraphs ("How to use this notebook…", the same warning in
twenty notebooks) teach nothing after the first time. Make shared text specific to the tool. Course-wide
instructions inside one folder, and the standard Check yourself prompt, are allowed.

## Before you open a pull request

```bash
make format      # canonical notebook form + ruff
make check       # Colab audit and standards check
make outputs     # execute changed notebooks; then read each note against its output
make validate    # everything CI runs
```

- [ ] The notebook runs top to bottom in a fresh environment.
- [ ] Every example prints its input, runs each method its heading names, and has a *What to notice* note that
      matches the real output.
- [ ] New packages are in both the setup line and the `notebooks` extra in `pyproject.toml`.
- [ ] Existing headings are kept (links point at them), and new relative links resolve.
- [ ] No new standards warnings; the baseline is smaller if you fixed an old notebook.
- [ ] No secrets, tokens, personal data or machine-specific paths.
