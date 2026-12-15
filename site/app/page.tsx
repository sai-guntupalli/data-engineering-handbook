import { AppShell } from "@/components/AppShell";
import { ContinueRow, type Starter } from "@/components/ContinueRow";
import { HomeWorkspace, type ConceptJump, type InterviewLaunchCard, type SkillTrack } from "@/components/HomeWorkspace";
import { ToolGrid, type FeaturedConceptsMap } from "@/components/ToolGrid";
import {
  getFeaturedConcepts,
  getNotebookList,
  getPillarViews,
  getTool,
  getTools,
  type ToolView,
} from "@/lib/notebooks";
import { siteUrl } from "@/lib/site";

export const metadata = { alternates: { canonical: `${siteUrl}/` } };

/** The first subtopic of a tool, as a starting-point card. */
function starterFor(tool: ToolView | null, text: string): Starter[] {
  const first = tool?.notebooks[0];
  return tool && first ? [{ title: first.title, text, href: first.href, tone: tool.tone, tool: tool.label }] : [];
}

function stepForTool(folder: string, label: string, filterFn?: (slug: string) => boolean) {
  const tool = getTool(folder);
  if (!tool) return null;
  const matched = filterFn ? tool.notebooks.filter((n) => filterFn(n.slug)) : tool.notebooks;
  const notebooks = (matched.length > 0 ? matched : tool.notebooks).map((n) => ({
    slug: n.slug,
    repoPath: n.repoPath,
    title: n.title,
    href: n.href,
  }));
  return { id: `${folder}-${label.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`, label, toolHref: tool.href, notebooks };
}

export default function Home() {
  const tools = getTools();
  const notebooks = getNotebookList();
  const { pillars, legacy } = getPillarViews();

  const python = getTool("python");
  const sql = getTool("sql");
  const interview = getTool("interview-questions");

  const starters = [
    ...starterFor(python, "Values, types and the standard library habits every pipeline depends on."),
    ...starterFor(sql, "Chapters from SELECT to window functions, each checked as it runs."),
    ...starterFor(interview, "Interview questions with model answers and runnable checks."),
  ];

  const featuredByTool: FeaturedConceptsMap = Object.fromEntries(
    tools.map((tool) => [tool.folder, getFeaturedConcepts(tool.folder, 4)]),
  );

  const quickConcepts: ConceptJump[] = [
    ...getFeaturedConcepts("snowflake", 2).map((c) => ({ toolLabel: "Snowflake", ...c })),
    ...getFeaturedConcepts("pyspark", 2).map((c) => ({ toolLabel: "PySpark", ...c })),
    ...getFeaturedConcepts("sql", 2).map((c) => ({ toolLabel: "SQL", ...c })),
    ...getFeaturedConcepts("kafka", 1).map((c) => ({ toolLabel: "Kafka", ...c })),
    ...getFeaturedConcepts("data-modeling", 1).map((c) => ({ toolLabel: "Modeling", ...c })),
  ];

  const compactSteps = (items: (ReturnType<typeof stepForTool> | null)[]) =>
    items.filter((item): item is NonNullable<typeof item> => item !== null);

  const tracks: SkillTrack[] = [
    {
      id: "core-de",
      label: "Core DE Pipeline",
      description: "The core programming, SQL, distributed processing and dimensional modeling foundations.",
      steps: compactSteps([
        stepForTool("python", "Python Foundations", (s) => !s.includes("practice") && !s.includes("09-") && !s.includes("10-") && !s.includes("11-")),
        stepForTool("sql", "SQL Cookbook", (s) => s.includes("reference") || s.includes("00-start")),
        stepForTool("pyspark", "PySpark", (s) => s.includes("reference") || s.includes("00-start")),
        stepForTool("data-modeling", "Data Modeling"),
      ]),
    },
    {
      id: "warehouses",
      label: "Cloud Warehouses & dbt",
      description: "Snowflake, BigQuery, Redshift and tested SQL transformations with dbt.",
      steps: compactSteps([
        stepForTool("snowflake", "Snowflake"),
        stepForTool("bigquery", "BigQuery"),
        stepForTool("redshift", "Redshift"),
        stepForTool("dbt", "dbt"),
      ]),
    },
    {
      id: "streaming-lakehouse",
      label: "Streaming & Lakehouse",
      description: "Open table formats, event logs, stateful stream processing and orchestration.",
      steps: compactSteps([
        stepForTool("parquet", "Parquet"),
        stepForTool("iceberg", "Apache Iceberg"),
        stepForTool("delta", "Delta Lake"),
        stepForTool("kafka", "Apache Kafka"),
        stepForTool("airflow", "Apache Airflow"),
      ]),
    },
    {
      id: "ai-de",
      label: "AI Data Engineering",
      description: "Language-model pipelines, embeddings, Cortex AI SQL and vector retrieval.",
      steps: compactSteps([
        stepForTool("llm", "LLMs & AI"),
        stepForTool("snowflake", "Snowflake Pipelines & Cortex AI", (s) => s.includes("04") || s.includes("05")),
      ]),
    },
  ];

  const interviewCards: InterviewLaunchCard[] = [
    {
      title: "SQL & SparkSQL Drills",
      meta: "25 mixed problems",
      description: "Top-N, deduplication, running totals, MoM growth, anti-joins and gaps & islands.",
      href: "/notebooks/sql-13-interview-drills/",
    },
    {
      title: "PySpark Coding Challenges",
      meta: "41 challenges",
      description: "DataFrame transforms, window functions, broadcast joins, skew salting and SparkSQL.",
      href: "/notebooks/pyspark-coding-challenges/",
    },
    {
      title: "Python DE Coding Problems",
      meta: "14 DE + 9 DSA sets",
      description: "Streaming files, deduplication, JSON flattening, sessionization and classic DSA.",
      href: "/notebooks/python-09-de-coding-challenges/",
    },
    {
      title: "Snowflake Practice & FinOps",
      meta: "26 drills",
      description: "VARIANT, QUALIFY, MERGE, Streams, Time Travel and ACCOUNT_USAGE cost triage.",
      href: "/tools/snowflake/",
    },
  ];

  return (
    <AppShell crumbs={[{ label: "Library" }]} current="library">
      <HomeWorkspace
        notebooks={notebooks}
        quickConcepts={quickConcepts}
        tracks={tracks}
        interviewCards={interviewCards}
      />
      <ContinueRow notebooks={notebooks} starters={starters} />

      <div className="section-head" id="topics">
        <div>
          <h2>Technologies &amp; Topics</h2>
          <p>
            {tools.length} technologies and {notebooks.length} notebooks grouped into 4 Domain Pillars. Click any concept pill on a card to jump directly to its section.
          </p>
        </div>
      </div>
      <ToolGrid pillars={pillars} legacy={legacy} featuredByTool={featuredByTool} />
    </AppShell>
  );
}
