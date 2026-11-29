#!/usr/bin/env python3
"""
Execute notebooks top to bottom, the way "Runtime -> Run all" does in Colab.

Every notebook under notebooks/ must run cleanly. Outputs are never written
back: notebooks are committed without outputs (see scripts/notebook_format.py).
With --output-dir, each notebook that runs cleanly is also saved, with trimmed
outputs, under that directory at its repository path. The site build reads
those copies to show results (see site/lib/notebooks.ts).

Usage:
  python scripts/run_notebooks.py                     # run every notebook
  python scripts/run_notebooks.py --jobs 4            # run four at a time
  python scripts/run_notebooks.py notebooks/topics/kafka/kafka.ipynb
  python scripts/run_notebooks.py --jobs 4 --output-dir build/executed
  python scripts/run_notebooks.py --jobs 4 --output-dir build/executed --reuse   # skip unchanged notebooks

With --reuse, a notebook is skipped when its saved copy carries the same fingerprint: a hash of the notebook,
the other files in its folder, uv.lock and this script. Copies of notebooks that no longer exist are removed.

Requires the notebook tooling: uv sync --extra notebooks
"""

from __future__ import annotations

import argparse
import hashlib
import json
import re
import sys
import time
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from notebook_format import NOTEBOOKS_DIR, ROOT, notebook_paths  # noqa: E402

DEFAULT_CELL_TIMEOUT_SECONDS = 600

# Limits for outputs saved for the site: enough to show a result, small enough to keep pages light.
MAX_OUTPUT_LINES = 60
MAX_OUTPUT_CHARS = 6000
MAX_IMAGE_BASE64_CHARS = 400_000
SETUP_PREFIX = "# Setup:"
# Where an executed copy records what it was built from (see fingerprint()).
FINGERPRINT_KEY = "handbook_execution"
# Results that say nothing, such as the empty DataFrame that spark.sql("CREATE ...") returns.
EMPTY_RESULTS = {"DataFrame[]"}
ANSI_ESCAPE = re.compile(r"\x1b\[[0-9;]*[A-Za-z]")
# JVM and Spark log lines on stderr: log4j records, Spark 4 JSON logs, startup banners, progress bars.
# They carry no lesson content (and log4j lines include the machine's hostname), so the site drops them.
JVM_NOISE = re.compile(
    r"^(?:\d{2}/\d{2}/\d{2} \d{2}:\d{2}:\d{2} (?:TRACE|DEBUG|INFO|WARN|ERROR) "
    r'|\{"ts": "[^"]*", "level": '
    r"|Using Spark's default log4j profile"
    r"|WARNING: Using incubator modules"
    r'|Setting default log level to "'
    r"|To adjust logging level use sc\.setLogLevel"
    r"|\[Stage \d+:"
    r"|Scaling row group sizes to )"
)


def _text(value: str | list[str]) -> str:
    return "".join(value) if isinstance(value, list) else value


def truncate_text(text: str) -> str:
    """Keep the first MAX_OUTPUT_LINES lines and MAX_OUTPUT_CHARS characters, and say what was cut."""
    lines = text.splitlines(keepends=True)
    kept = "".join(lines[:MAX_OUTPUT_LINES])
    if len(kept) > MAX_OUTPUT_CHARS:
        kept = kept[:MAX_OUTPUT_CHARS]
    if len(kept) == len(text):
        return text
    hidden = len(text[len(kept) :].splitlines())
    return kept.rstrip("\n") + f"\n… output trimmed ({hidden} more line{'s' if hidden != 1 else ''})\n"


def drop_jvm_noise(text: str) -> str:
    """Remove JVM and Spark log lines; a carriage return keeps only what the terminal would show last."""
    kept = [line.rsplit("\r", 1)[-1] for line in text.split("\n")]
    return "\n".join(line for line in kept if not JVM_NOISE.match(line))


def _trim_output(output: dict) -> dict | None:
    kind = output.get("output_type")
    if kind == "stream":
        text = ANSI_ESCAPE.sub("", _text(output.get("text", "")))
        if output.get("name") == "stderr":
            text = drop_jvm_noise(text)
        text = truncate_text(text)
        return {"output_type": "stream", "name": output.get("name", "stdout"), "text": text} if text.strip() else None
    if kind in ("execute_result", "display_data"):
        data = output.get("data", {})
        if "image/png" in data and len(_text(data["image/png"])) <= MAX_IMAGE_BASE64_CHARS:
            kept = {"image/png": _text(data["image/png"])}
        elif "text/plain" in data and _text(data["text/plain"]).strip() not in EMPTY_RESULTS:
            kept = {"text/plain": truncate_text(_text(data["text/plain"]))}
        else:
            return None
        trimmed = {"output_type": kind, "data": kept, "metadata": {}}
        if kind == "execute_result":
            trimmed["execution_count"] = output.get("execution_count")
        return trimmed
    if kind == "error":
        return {
            "output_type": "error",
            "ename": output.get("ename", ""),
            "evalue": output.get("evalue", ""),
            "traceback": [],
        }
    return None


def trim_outputs(notebook: dict) -> dict:
    """Outputs as the site shows them: no setup-cell noise, no HTML, no ANSI colour, long text cut short."""
    for cell in notebook.get("cells", []):
        if cell.get("cell_type") != "code":
            continue
        if _text(cell.get("source", "")).lstrip().startswith(SETUP_PREFIX):
            cell["outputs"] = []
            continue
        cell["outputs"] = [kept for output in cell.get("outputs", []) if (kept := _trim_output(output)) is not None]
    return notebook


def fingerprint(path: Path) -> str:
    """Hash of everything that can change a notebook's outputs: the notebook, the other files in its folder
    (helper modules, data files), the locked package versions and this script's trimming rules."""
    digest = hashlib.sha256()
    inputs = [path, ROOT / "uv.lock", Path(__file__).resolve()]
    inputs += sorted(p for p in path.parent.iterdir() if p.is_file() and p.suffix != ".ipynb")
    for item in inputs:
        digest.update(item.name.encode())
        digest.update(item.read_bytes() if item.exists() else b"")
    return digest.hexdigest()


def saved_fingerprint(target: Path) -> str | None:
    try:
        metadata = json.loads(target.read_text(encoding="utf-8")).get("metadata", {})
        return metadata.get(FINGERPRINT_KEY, {}).get("fingerprint")
    except (OSError, ValueError):
        return None


def prune_outputs(output_dir: Path, paths: list[Path]) -> int:
    """Remove saved copies of notebooks that no longer exist (renamed or retired)."""
    keep = {output_dir / path.relative_to(ROOT) for path in paths}
    removed = 0
    for copy in output_dir.rglob("*.ipynb"):
        if copy not in keep:
            copy.unlink()
            removed += 1
    return removed


def run_one(path: Path, timeout: int, output_dir: Path | None = None) -> tuple[str, str | None, float]:
    """Execute one notebook; return (relpath, error or None, seconds). Save a trimmed copy to output_dir."""
    import nbformat
    from nbclient import NotebookClient
    from nbclient.exceptions import CellExecutionError

    relpath = path.relative_to(ROOT).as_posix()
    started = time.monotonic()
    target = output_dir / relpath if output_dir is not None else None
    if target is not None:
        target.unlink(missing_ok=True)  # never leave an old copy behind for a notebook that now fails
    try:
        notebook = nbformat.read(path, as_version=4)
        NotebookClient(
            notebook,
            timeout=timeout,
            kernel_name="python3",
            resources={"metadata": {"path": str(path.parent)}},
        ).execute()
    except CellExecutionError as exc:
        summary = str(exc).strip().splitlines()
        return relpath, summary[-1] if summary else "cell execution failed", time.monotonic() - started
    except Exception as exc:  # kernel start-up failures, timeouts, unreadable files
        return relpath, f"{type(exc).__name__}: {exc}", time.monotonic() - started
    if target is not None:
        target.parent.mkdir(parents=True, exist_ok=True)
        saved = trim_outputs(json.loads(json.dumps(notebook)))
        saved.setdefault("metadata", {})[FINGERPRINT_KEY] = {"fingerprint": fingerprint(path)}
        nbformat.write(nbformat.from_dict(saved), target)
    return relpath, None, time.monotonic() - started


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("files", nargs="*", help="notebooks to run (default: all under notebooks/)")
    parser.add_argument("--jobs", type=int, default=1, help="notebooks to execute in parallel")
    parser.add_argument("--timeout", type=int, default=DEFAULT_CELL_TIMEOUT_SECONDS, help="per-cell timeout (s)")
    parser.add_argument(
        "--output-dir",
        type=Path,
        help="also save each notebook that runs cleanly, with trimmed outputs, under this directory",
    )
    parser.add_argument(
        "--reuse",
        action="store_true",
        help="with --output-dir: skip notebooks whose saved copy has the same fingerprint, and prune stale copies",
    )
    args = parser.parse_args()
    if args.reuse and not args.output_dir:
        parser.error("--reuse needs --output-dir")

    try:
        import nbclient  # noqa: F401
        import nbformat  # noqa: F401
    except ImportError:
        print("Notebook tooling is missing: uv sync --extra notebooks", file=sys.stderr)
        return 1

    paths = notebook_paths(args.files)
    if not paths:
        print(f"No notebooks found in {NOTEBOOKS_DIR}", file=sys.stderr)
        return 1

    failures: list[tuple[str, str]] = []
    output_dir = args.output_dir.resolve() if args.output_dir else None
    to_run = paths
    if args.reuse:
        if not args.files:
            removed = prune_outputs(output_dir, paths)
            if removed:
                print(f"Removed {removed} saved copy(ies) of notebooks that no longer exist.")
        to_run = [p for p in paths if saved_fingerprint(output_dir / p.relative_to(ROOT)) != fingerprint(p)]
        print(f"Reusing {len(paths) - len(to_run)} unchanged notebook(s); executing {len(to_run)}.", flush=True)
    with ProcessPoolExecutor(max_workers=max(1, args.jobs)) as pool:
        futures = [pool.submit(run_one, path, args.timeout, output_dir) for path in to_run]
        for future in futures:
            relpath, error, seconds = future.result()
            if error:
                failures.append((relpath, error))
                print(f"FAIL {relpath} ({seconds:.0f}s): {error}", flush=True)
            else:
                print(f"OK   {relpath} ({seconds:.0f}s)", flush=True)

    if failures:
        print(f"\n{len(failures)} of {len(to_run)} notebook(s) failed:", file=sys.stderr)
        for relpath, error in failures:
            print(f"  - {relpath}: {error}", file=sys.stderr)
        return 1
    print(f"\nAll {len(to_run)} executed notebook(s) ran cleanly.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
