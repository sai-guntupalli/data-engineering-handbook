import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { AppShell } from "@/components/AppShell";
import { ToolHubView } from "@/components/ToolHubView";
import { getTool, getToolModules, getTools } from "@/lib/notebooks";
import { siteUrl } from "@/lib/site";

export const dynamicParams = false;

export function generateStaticParams() {
  return getTools().map((tool) => ({ tool: tool.folder }));
}

export async function generateMetadata({ params }: { params: Promise<{ tool: string }> }): Promise<Metadata> {
  const tool = getTool((await params).tool);
  return {
    title: tool ? `${tool.label} notebooks` : "Tool not found",
    ...(tool ? { alternates: { canonical: `${siteUrl}/tools/${tool.folder}/` } } : {}),
  };
}

export default async function ToolPage({ params }: { params: Promise<{ tool: string }> }) {
  const tool = getTool((await params).tool);
  if (!tool) notFound();
  const modules = getToolModules(tool.folder);
  const count = tool.notebooks.length;
  const conceptsTotal = modules.reduce((sum, m) => sum + m.conceptCount, 0);

  return (
    <AppShell crumbs={[{ label: "Library", href: "/" }, { label: tool.label }]} tool={tool.folder}>
      <header className="tool-head">
        <h1>{tool.label}</h1>
        <p className="lead">{tool.description}</p>
        {tool.legacy ? (
          <p className="legacy-note">
            <strong>Legacy technology.</strong> {tool.legacy}
          </p>
        ) : null}
        <p className="tool-meta">
          {count} {count === 1 ? "notebook" : "notebooks"}
          {conceptsTotal > 0 ? ` · ${conceptsTotal} indexed concepts` : ""}. Click any concept chip below to jump straight to that section.
        </p>
      </header>
      <ToolHubView toolLabel={tool.label} modules={modules} />
    </AppShell>
  );
}
