/**
 * Build-time data: reads the notebooks from the repository and shapes them for
 * the pages. Parsing rules live in notebook-parse.ts; this module adds the file
 * system, the registry checks and the links.
 */
import fs from "node:fs";
import path from "node:path";
import { LEARNING_PATH, validatePath } from "./learning-map";
import { RETIRED_NOTEBOOKS } from "./retired";
import { pickNeighbours, type ReadingOrder } from "./pager";
import { attachOutputs, monogram, parseNotebook, truncateAtWord, type ParsedCell, type RawNotebook, type Section } from "./notebook-parse";
import type { SearchEntry } from "./search";
import { branch, repository } from "./site";
import {
  CATEGORY_LABELS,
  PILLARS,
  TOOL_CATEGORIES,
  TOOLS,
  TOOLS_BY_FOLDER,
  categoryOf,
  compareSubtopics,
  compareTools,
  pillarOf,
  type GroupTone,
  type NotebookCategory,
  type PillarId,
  type Tool,
} from "./tools";

export type NotebookSummary = {
  /** Repository-relative path, e.g. notebooks/kafka/kafka.ipynb */
  repoPath: string;
  /** File name without the extension, e.g. kafka; also the reader URL segment. */
  slug: string;
  title: string;
  description: string;
  /** The tool this notebook belongs to (its folder). */
  toolFolder: string;
  toolLabel: string;
  /** Folder inside the tool folder, e.g. "learning" for python/learning; empty when the notebook sits at the top. */
  subfolder: string;
  tone: GroupTone;
  category: NotebookCategory;
  categoryLabel: string;
  monogram: string;
  sectionCount: number;
  conceptCount: number;
  checks: number;
  /** Code cells tagged `solution`, shown closed in the reader. */
  solutions: number;
  minutes: number;
  /** Reader page, site-relative. */
  href: string;
  githubHref: string;
  /** Opens this notebook in Google Colab (repository must stay public). */
  colabHref: string;
  /** The .ipynb file served by this site (base path included), for downloading. */
  downloadHref: string;
  /** True when the build had an executed copy of this notebook, so code cells show their results. */
  hasOutputs: boolean;
};

/** One tool and its subtopics, in the order the tool page lists them. */
export type ToolView = Tool & {
  /** Site-relative tool page. */
  href: string;
  notebooks: NotebookSummary[];
};

export type NotebookNeighbour = Pick<NotebookSummary, "title" | "href">;

export type NotebookDetail = NotebookSummary & {
  /** Opening paragraph in full, lifted out of the first cell for the page lead. */
  intro: string;
  sections: Section[];
  cells: ParsedCell[];
  previous: NotebookNeighbour | null;
  next: NotebookNeighbour | null;
  /** Where the pager's order comes from, after "Next": "on the learning path", "in PySpark", ... */
  pagerLabel: string;
};

export type PathNotebook = { slug: string; repoPath: string; href: string; title: string };
export type PathStepView = { id: string; label: string; toolHref: string; notebooks: PathNotebook[] };
export type LearningPathView = { stages: { title: string; purpose: string; steps: PathStepView[] }[] };

const GITHUB_BLOB = `https://github.com/${repository}/blob/${branch}`;
// Plain <a> links (downloads) are not rewritten by Next, so they carry the base path themselves.
const BASE_PATH = process.env.NEXT_PUBLIC_BASE_PATH ?? "";
const COLAB_HREF = "https://colab.research.google.com/github";

// The app lives in site/; the notebooks are the repository's top-level content.
const repoRoot = path.resolve(process.cwd(), "..");
/** Tools are folders under this one; a tool folder may nest subfolders such as python/learning. */
const TOPICS_DIR = path.join(repoRoot, "notebooks", "topics");
/**
 * Executed copies with outputs, written by `scripts/run_notebooks.py --output-dir`
 * (make outputs). Set NOTEBOOK_OUTPUTS_DIR, relative to the repository root, to
 * show results in the reader; without it the site renders code only.
 */
const OUTPUTS_DIR = process.env.NOTEBOOK_OUTPUTS_DIR ? path.resolve(repoRoot, process.env.NOTEBOOK_OUTPUTS_DIR) : null;

/** The executed copy of a notebook, or null when none was built (or it ran into an error). */
function readExecuted(repoPath: string): RawNotebook | null {
  if (!OUTPUTS_DIR) return null;
  const file = path.join(OUTPUTS_DIR, repoPath);
  if (!fs.existsSync(file)) return null;
  try {
    return JSON.parse(fs.readFileSync(file, "utf8")) as RawNotebook;
  } catch (error) {
    const reason = error instanceof Error ? error.message : String(error);
    throw new Error(`Could not parse executed notebook ${file}: ${reason}`);
  }
}

type LoadedNotebook = { summary: NotebookSummary; intro: string; sections: Section[]; cells: ParsedCell[] };

type NotebookFile = {
  /** The tool folder, e.g. "python". */
  folder: string;
  /** Repository-relative path, e.g. notebooks/topics/python/learning/python-reference-01-values-and-numbers.ipynb. */
  repoPath: string;
  slug: string;
};

function readNotebook(tool: Tool, { repoPath, slug }: NotebookFile): LoadedNotebook {
  const file = path.join(repoRoot, repoPath);
  let raw: RawNotebook;
  try {
    raw = JSON.parse(fs.readFileSync(file, "utf8")) as RawNotebook;
  } catch (error) {
    const reason = error instanceof Error ? error.message : String(error);
    throw new Error(`Could not parse notebook ${repoPath}: ${reason}`);
  }
  const parsed = parseNotebook(raw, slug);
  const executed = readExecuted(repoPath);
  const cells = executed ? attachOutputs(parsed.cells, executed) : parsed.cells;
  const category = categoryOf(slug);
  return {
    summary: {
      repoPath,
      slug,
      title: parsed.title,
      description: parsed.description,
      toolFolder: tool.folder,
      toolLabel: tool.label,
      subfolder: path.dirname(path.relative(path.join("notebooks", "topics", tool.folder), repoPath)).replace(/^\.$/, ""),
      tone: tool.tone,
      category,
      categoryLabel: CATEGORY_LABELS[category],
      monogram: monogram(parsed.title),
      sectionCount: parsed.sections.length,
      conceptCount: parsed.conceptCount,
      checks: parsed.checks,
      solutions: parsed.solutions,
      minutes: parsed.minutes,
      href: `/notebooks/${slug}/`,
      githubHref: `${GITHUB_BLOB}/${repoPath}`,
      colabHref: `${COLAB_HREF}/${repository}/blob/${branch}/${repoPath}`,
      downloadHref: `${BASE_PATH}/files/${slug}.ipynb`,
      hasOutputs: cells.some((cell) => cell.outputs.length > 0),
    },
    intro: parsed.intro,
    sections: parsed.sections,
    cells,
  };
}

/** Every notebook under notebooks/topics/, with the tool it belongs to (the first folder below topics). */
function listNotebookFiles(dir = TOPICS_DIR): NotebookFile[] {
  const toolFolders = fs.readdirSync(dir, { withFileTypes: true }).filter((entry) => entry.isDirectory());
  const walk = (current: string): string[] =>
    fs.readdirSync(current, { withFileTypes: true }).flatMap((entry) => {
      const full = path.join(current, entry.name);
      if (entry.isDirectory()) return walk(full);
      return entry.name.endsWith(".ipynb") ? [full] : [];
    });
  return toolFolders.flatMap((tool) =>
    walk(path.join(dir, tool.name)).map((file) => ({
      folder: tool.name,
      repoPath: path.relative(repoRoot, file).split(path.sep).join("/"),
      slug: path.basename(file, ".ipynb"),
    })),
  );
}

/**
 * Fail the build when the tool registry and the folders disagree: a folder with no
 * entry, an entry with no folder, a notebook outside a tool folder, or two
 * notebooks sharing a reader URL.
 */
function assertRegistryMatchesFolders(files: NotebookFile[]): void {
  const problems: string[] = [];
  const slugs = new Set<string>();
  for (const file of files) {
    if (!TOOLS_BY_FOLDER.has(file.folder)) problems.push(`notebooks/topics/${file.folder}/ has no entry in lib/tools.ts`);
    if (slugs.has(file.slug)) problems.push(`two notebooks share the slug "${file.slug}"`);
    slugs.add(file.slug);
  }
  const folders = new Set(files.map((file) => file.folder));
  for (const tool of TOOLS) {
    if (!folders.has(tool.folder)) problems.push(`lib/tools.ts lists "${tool.folder}", but notebooks/topics/${tool.folder}/ is missing or empty`);
  }
  if (problems.length > 0) {
    throw new Error(`lib/tools.ts and notebooks/topics/ disagree:\n${problems.map((problem) => `  - ${problem}`).join("\n")}`);
  }
}

let cache: { tools: ToolView[]; details: Map<string, LoadedNotebook> } | undefined;

/** Parsed once per build; the notebooks tree is static repository content. */
/** A retired notebook must be gone from the repository, and the notebook it moved to must exist. */
function assertRetiredNotebooksMoved(files: NotebookFile[]) {
  const live = new Map(files.map((file) => [file.slug, file.repoPath]));
  const problems = RETIRED_NOTEBOOKS.flatMap((retired) => [
    ...(live.has(retired.slug) ? [`${retired.slug} is listed in lib/retired.ts but still exists`] : []),
    ...(live.get(retired.movedTo) === retired.movedToPath ? [] : [`${retired.slug} moved to ${retired.movedToPath}, which is missing`]),
  ]);
  if (problems.length > 0) throw new Error(`lib/retired.ts is out of date:\n${problems.map((p) => `  - ${p}`).join("\n")}`);
}

function load() {
  if (cache) return cache;
  const files = listNotebookFiles();
  assertRegistryMatchesFolders(files);
  assertRetiredNotebooksMoved(files);
  const details = new Map<string, LoadedNotebook>();
  const tools: ToolView[] = [...TOOLS]
    .sort(compareTools)
    .map((tool) => {
      const notebooks = files
        .filter((file) => file.folder === tool.folder)
        .sort((a, b) => compareSubtopics(a, b))
        .map((file) => {
          const loaded = readNotebook(tool, file);
          details.set(file.slug, loaded);
          return loaded.summary;
        });
      return { ...tool, href: `/tools/${tool.folder}/`, notebooks };
    });
  cache = { tools, details };
  return cache;
}

/** Every tool, alphabetical (ignoring "Apache" and "Amazon"), each with its subtopics in reading order. */
export function getTools(): ToolView[] {
  return load().tools;
}

export type ToolCategoryView = { id: string; label: string; tools: ToolView[] };

/** Tools under their category headings, in the order of TOOL_CATEGORIES. */
export function getToolCategories(): ToolCategoryView[] {
  const tools = getTools();
  return TOOL_CATEGORIES.map((category) => ({
    id: category.id,
    label: category.label,
    tools: tools.filter((tool) => tool.category === category.id),
  })).filter((category) => category.tools.length > 0);
}

export type PillarView = { id: PillarId; label: string; description: string; tools: ToolView[] };

/** Tools grouped into the 4 primary Domain Pillars plus the collapsed Legacy Archive. */
export function getPillarViews(): { pillars: PillarView[]; legacy: ToolView[] } {
  const tools = getTools();
  const pillars = PILLARS.map((pillar) => ({
    ...pillar,
    tools: tools.filter((tool) => pillarOf(tool) === pillar.id),
  }));
  const legacy = tools.filter((tool) => pillarOf(tool) === "legacy-archive");
  return { pillars, legacy };
}

export type ToolModuleOutline = {
  slug: string;
  repoPath: string;
  title: string;
  description: string;
  href: string;
  subfolder: string;
  tone: GroupTone;
  monogram: string;
  category: NotebookCategory;
  categoryLabel: string;
  sectionCount: number;
  conceptCount: number;
  minutes: number;
  sections: { id: string; title: string; children: { id: string; title: string }[] }[];
};

const SKIP_CONCEPT_TITLES = new Set(["setup and sample data", "contents", "check yourself", "key takeaways"]);

/** Ordered modules and their navigable H2/H3 concept tree for a single tool. */
export function getToolModules(folder: string): ToolModuleOutline[] {
  const { details } = load();
  const tool = getTool(folder);
  if (!tool) return [];
  return tool.notebooks.map((summary) => {
    const loaded = details.get(summary.slug);
    const sections = (loaded?.sections ?? [])
      .filter((section) => !SKIP_CONCEPT_TITLES.has(section.title.toLowerCase()))
      .map((section) => ({
        id: section.id,
        title: section.title,
        children: section.children.map((child) => ({ id: child.id, title: child.title })),
      }));
    return {
      slug: summary.slug,
      repoPath: summary.repoPath,
      title: summary.title,
      description: summary.description,
      href: summary.href,
      subfolder: summary.subfolder,
      tone: summary.tone,
      monogram: summary.monogram,
      category: summary.category,
      categoryLabel: summary.categoryLabel,
      sectionCount: summary.sectionCount,
      conceptCount: summary.conceptCount,
      minutes: summary.minutes,
      sections,
    };
  });
}

/** Featured H3/H2 concept links for a tool card on the homepage. */
export function getFeaturedConcepts(folder: string, limit = 5): { title: string; href: string }[] {
  const modules = getToolModules(folder);
  const picked: { title: string; href: string }[] = [];
  const seen = new Set<string>();
  for (const mod of modules) {
    for (const sec of mod.sections) {
      for (const child of sec.children) {
        if (seen.has(child.title)) continue;
        seen.add(child.title);
        picked.push({ title: child.title, href: `${mod.href}#${child.id}` });
        if (picked.length >= limit) return picked;
      }
    }
  }
  for (const mod of modules) {
    for (const sec of mod.sections) {
      if (seen.has(sec.title)) continue;
      seen.add(sec.title);
      picked.push({ title: sec.title, href: `${mod.href}#${sec.id}` });
      if (picked.length >= limit) return picked;
    }
  }
  return picked;
}

export function getTool(folder: string): ToolView | null {
  return getTools().find((tool) => tool.folder === folder) ?? null;
}

/** Every notebook, grouped by tool. */
export function getNotebookList(): NotebookSummary[] {
  return getTools().flatMap((tool) => tool.notebooks);
}

export function getNotebookSlugs(): string[] {
  return getNotebookList().map((notebook) => notebook.slug);
}

/** Reading orders the pager tries in turn: the learning path, the notebook's tool, then its category. */
function readingOrdersFor(summary: NotebookSummary): ReadingOrder[] {
  const tool = getTool(summary.toolFolder);
  const category = getToolCategories().find((view) => view.tools.some((each) => each.folder === summary.toolFolder));
  return [
    { label: "on the learning path", slugs: LEARNING_PATH.flatMap((stage) => stage.steps.flatMap((step) => step.slugs)) },
    { label: `in ${summary.toolLabel}`, slugs: tool?.notebooks.map((notebook) => notebook.slug) ?? [] },
    {
      label: `in ${category?.label ?? summary.categoryLabel}`,
      slugs: category?.tools.flatMap((each) => each.notebooks.map((notebook) => notebook.slug)) ?? [],
    },
  ];
}

/** One notebook with its cells, plus the notebooks before and after it (see lib/pager.ts). */
export function getNotebook(slug: string): NotebookDetail | null {
  const { details } = load();
  const loaded = details.get(slug);
  if (!loaded) return null;
  const choice = pickNeighbours(slug, readingOrdersFor(loaded.summary));
  const neighbour = (other: string | null | undefined): NotebookNeighbour | null => {
    const found = other ? details.get(other)?.summary : undefined;
    return found ? { title: found.title, href: found.href } : null;
  };
  return {
    ...loaded.summary,
    intro: loaded.intro,
    sections: loaded.sections,
    cells: loaded.cells,
    previous: neighbour(choice?.previous),
    next: neighbour(choice?.next),
    pagerLabel: choice?.label ?? `in ${loaded.summary.toolLabel}`,
  };
}

/** Notebooks, sections (H2), and concepts (H3), for the command palette and /search/. */
export function getSearchEntries(): SearchEntry[] {
  const { details } = load();
  return getNotebookList().flatMap((notebook) => {
    const shared = {
      repoPath: notebook.repoPath,
      notebookTitle: notebook.title,
      toolFolder: notebook.toolFolder,
      toolLabel: notebook.toolLabel,
      tone: notebook.tone,
      monogram: notebook.monogram,
    };
    const sections = details.get(notebook.slug)?.sections ?? [];
    return [
      { ...shared, kind: "notebook" as const, title: notebook.title, snippet: notebook.description, href: notebook.href },
      ...sections.flatMap((section) => [
        {
          ...shared,
          kind: "section" as const,
          title: section.title,
          snippet: truncateAtWord(section.snippet, 90),
          href: `${notebook.href}#${section.id}`,
        },
        ...section.children.map((child) => ({
          ...shared,
          kind: "concept" as const,
          title: child.title,
          snippet: truncateAtWord(child.snippet, 90),
          href: `${notebook.href}#${child.id}`,
        })),
      ]),
    ];
  });
}

/** The home page learning path, with each step's notebooks resolved to links and titles. */
export function getLearningPath(): LearningPathView {
  const { details } = load();
  const problems = validatePath(LEARNING_PATH, new Set(details.keys()));
  if (problems.length > 0) {
    throw new Error(`lib/learning-map.ts issues:\n${problems.map((problem) => `  - ${problem}`).join("\n")}`);
  }
  return {
    stages: LEARNING_PATH.map((stage) => ({
      title: stage.title,
      purpose: stage.purpose,
      steps: stage.steps.map((step) => ({
        id: step.id,
        label: step.label,
        toolHref: step.toolHref,
        notebooks: step.slugs.map((slug) => {
          const { summary } = details.get(slug)!;
          return { slug, repoPath: summary.repoPath, href: summary.href, title: summary.title };
        }),
      })),
    })),
  };
}
