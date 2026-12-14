import type { Metadata } from "next";
import Link from "next/link";
import { AppShell } from "@/components/AppShell";
import { CatalogTable } from "@/components/CatalogTable";
import { getNotebookList } from "@/lib/notebooks";
import { siteUrl } from "@/lib/site";

export const metadata: Metadata = {
  title: "Interview Arena",
  description: "Coding challenges, SQL drills, PySpark exercises, Snowflake tuning, and conceptual interview Q&As.",
  alternates: { canonical: `${siteUrl}/interview/` },
};

export default function InterviewArenaPage() {
  const all = getNotebookList();
  const isPracticeOrInterview = (n: (typeof all)[number]) =>
    n.category === "challenge" || n.category === "interview" || n.category === "drill";

  const sql = all.filter((n) => n.toolFolder === "sql" && isPracticeOrInterview(n));
  const pyspark = all.filter((n) => n.toolFolder === "pyspark" && isPracticeOrInterview(n));
  const python = all.filter((n) => n.toolFolder === "python" && isPracticeOrInterview(n));
  const snowflake = all.filter((n) => n.toolFolder === "snowflake" && isPracticeOrInterview(n));
  const modelingAndBank = all.filter(
    (n) => (n.toolFolder === "interview-questions" || n.toolFolder === "data-modeling") && isPracticeOrInterview(n),
  );
  const otherDrills = all.filter(
    (n) =>
      !["sql", "pyspark", "python", "snowflake", "interview-questions", "data-modeling"].includes(n.toolFolder) &&
      isPracticeOrInterview(n),
  );

  const groups = [
    { id: "sql", title: "SQL & SparkSQL Drills", notebooks: sql },
    { id: "pyspark", title: "PySpark Coding Challenges & Practice", notebooks: pyspark },
    { id: "python", title: "Python DE Coding Problems & DSA Challenges", notebooks: python },
    { id: "snowflake", title: "Snowflake SQL & FinOps Drills", notebooks: snowflake },
    { id: "bank", title: "Data Modeling & Question Bank", notebooks: modelingAndBank },
    { id: "other", title: "Platform & Warehouse Drills", notebooks: otherDrills },
  ].filter((group) => group.notebooks.length > 0);

  return (
    <AppShell crumbs={[{ label: "Library", href: "/" }, { label: "Interview Arena" }]} current="interview">
      <header className="page-head">
        <div>
          <h1>Interview Arena</h1>
          <p className="lead">
            Verified coding challenges, SQL &amp; PySpark drills, Snowflake tuning exercises, and conceptual Q&amp;As—organized by skill area.
          </p>
        </div>
        <div className="actions">
          <Link className="btn" href="/notebooks/interview-question-bank/">
            Open Question Bank
          </Link>
          <Link className="btn btn-primary" href="/notebooks/sql-13-interview-drills/">
            Start SQL Drills
          </Link>
        </div>
      </header>

      {groups.map((group) => (
        <section key={group.id} className="tool-section" aria-labelledby={`arena-${group.id}`}>
          <h2 id={`arena-${group.id}`}>
            {group.title} <span className="count">{group.notebooks.length}</span>
          </h2>
          <div className="panel">
            <CatalogTable notebooks={group.notebooks} caption={group.title} />
          </div>
        </section>
      ))}
    </AppShell>
  );
}
