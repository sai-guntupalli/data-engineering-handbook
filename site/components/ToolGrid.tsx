"use client";

import Link from "next/link";
import { useState } from "react";
import type { PillarView, ToolView } from "@/lib/notebooks";
import { toneStyle } from "@/lib/tone";

export type FeaturedConceptsMap = Record<string, { title: string; href: string }[]>;

function ToolCard({ tool, concepts }: { tool: ToolView; concepts: { title: string; href: string }[] }) {
  return (
    <li className="tool-card">
      <div className="tool-card-head">
        <span className="dot" style={toneStyle(tool.tone, "--dot")} aria-hidden />
        <Link className="tool-card-title" href={tool.href}>
          <strong>{tool.label}</strong>
        </Link>
        {tool.legacy ? <span className="legacy-pill">Legacy</span> : null}
        <span className="count">{tool.notebooks.length}</span>
      </div>
      <p className="tool-card-text">{tool.description}</p>
      {concepts.length > 0 ? (
        <div className="tool-card-concepts" aria-label={`Key concepts in ${tool.label}`}>
          {concepts.map((concept) => (
            <Link key={`${tool.folder}-${concept.href}`} className="concept-chip" href={concept.href}>
              {concept.title}
            </Link>
          ))}
        </div>
      ) : null}
    </li>
  );
}

/** Filterable 4-Pillar technology grid with clickable concept chips and collapsible Legacy Archive. */
export function ToolGrid({
  pillars,
  legacy,
  featuredByTool,
}: {
  pillars: PillarView[];
  legacy: ToolView[];
  featuredByTool: FeaturedConceptsMap;
}) {
  const [selectedPillar, setSelectedPillar] = useState<string>("all");
  const [showLegacy, setShowLegacy] = useState(false);

  const visiblePillars = selectedPillar === "all" ? pillars : pillars.filter((p) => p.id === selectedPillar);
  const activeCount = pillars.reduce((sum, p) => sum + p.tools.length, 0);

  return (
    <div className="tool-categories">
      <div className="pillar-filters" role="group" aria-label="Filter technologies by pillar">
        <button
          type="button"
          className="scope"
          aria-pressed={selectedPillar === "all"}
          onClick={() => setSelectedPillar("all")}
        >
          All active <span className="count">{activeCount}</span>
        </button>
        {pillars.map((pillar) => (
          <button
            key={pillar.id}
            type="button"
            className="scope"
            aria-pressed={selectedPillar === pillar.id}
            onClick={() => setSelectedPillar(pillar.id)}
          >
            {pillar.label} <span className="count">{pillar.tools.length}</span>
          </button>
        ))}
        {legacy.length > 0 ? (
          <button
            type="button"
            className="scope"
            aria-pressed={showLegacy}
            onClick={() => setShowLegacy((prev) => !prev)}
          >
            {showLegacy ? "Hide Legacy" : `Show Legacy (${legacy.length})`}
          </button>
        ) : null}
      </div>

      {visiblePillars.map((pillar) => (
        <section key={pillar.id} className="tool-category" aria-labelledby={`pillar-${pillar.id}`}>
          <div className="pillar-head">
            <h3 id={`pillar-${pillar.id}`}>{pillar.label}</h3>
            <p>{pillar.description}</p>
          </div>
          <ul className="tool-grid">
            {pillar.tools.map((tool) => (
              <ToolCard key={tool.folder} tool={tool} concepts={featuredByTool[tool.folder] ?? []} />
            ))}
          </ul>
        </section>
      ))}

      {showLegacy && legacy.length > 0 ? (
        <section className="tool-category" aria-labelledby="pillar-legacy">
          <div className="pillar-head">
            <h3 id="pillar-legacy">Legacy &amp; Historical Technologies</h3>
            <p>Older Hadoop-era stacks retained for maintenance and legacy migrations.</p>
          </div>
          <ul className="tool-grid">
            {legacy.map((tool) => (
              <ToolCard key={tool.folder} tool={tool} concepts={featuredByTool[tool.folder] ?? []} />
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  );
}
