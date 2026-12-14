"use client";

import Link from "next/link";
import { useState } from "react";
import type { ToolModuleOutline } from "@/lib/notebooks";
import { toneStyle } from "@/lib/tone";
import { useProgress } from "./progress-store";
import { StatusPill } from "./StatusPill";

type HubMode = "modules" | "az";

/**
 * Technology hub content:
 * - By Module: shows each notebook card with clickable H2/H3 concept chips inside it (zero search needed)
 * - A-Z Concept Index: alphabetical list of every concept in this technology mapped to its module
 */
export function ToolHubView({
  toolLabel,
  modules,
}: {
  toolLabel: string;
  modules: ToolModuleOutline[];
}) {
  const [mode, setMode] = useState<HubMode>("modules");
  const progress = useProgress();

  const allConcepts = modules
    .flatMap((mod, idx) =>
      mod.sections.flatMap((section) =>
        section.children.length > 0
          ? section.children.map((child) => ({
              title: child.title,
              href: `${mod.href}#${child.id}`,
              moduleTitle: mod.title,
              moduleIndex: idx + 1,
            }))
          : [
              {
                title: section.title,
                href: `${mod.href}#${section.id}`,
                moduleTitle: mod.title,
                moduleIndex: idx + 1,
              },
            ],
      ),
    )
    .sort((a, b) => a.title.localeCompare(b.title, "en"));

  return (
    <div className="tool-hub">
      <div className="tool-hub-tabs" role="tablist" aria-label={`${toolLabel} view mode`}>
        <button
          type="button"
          className="scope"
          aria-pressed={mode === "modules"}
          onClick={() => setMode("modules")}
        >
          By Module <span className="count">{modules.length}</span>
        </button>
        {allConcepts.length > 0 ? (
          <button
            type="button"
            className="scope"
            aria-pressed={mode === "az"}
            onClick={() => setMode("az")}
          >
            A–Z Concept Index <span className="count">{allConcepts.length}</span>
          </button>
        ) : null}
      </div>

      {mode === "modules" ? (
        <div className="module-list">
          {modules.map((mod) => {
            const concepts = mod.sections.flatMap((section) =>
              section.children.length > 0
                ? section.children.map((child) => ({ id: child.id, title: child.title }))
                : [{ id: section.id, title: section.title }],
            );
            return (
              <article key={mod.slug} className="panel module-card">
                <div className="module-card-head">
                  <Link className="module-title-link" href={mod.href}>
                    <span className="mono-tile" style={toneStyle(mod.tone, "--tile")} aria-hidden>
                      {mod.monogram}
                    </span>
                    <span>
                      <strong>{mod.title}</strong>
                      {mod.description ? <small>{mod.description}</small> : null}
                    </span>
                  </Link>
                  <div className="module-card-meta">
                    <span className="tag">{mod.categoryLabel}</span>
                    <span className="tag">{mod.minutes} min</span>
                    <StatusPill entry={progress.notebooks[mod.repoPath]} sectionCount={mod.sectionCount} />
                  </div>
                </div>
                {concepts.length > 0 ? (
                  <div className="concept-chips" aria-label={`Concepts in ${mod.title}`}>
                    {concepts.map((concept) => (
                      <Link key={`${mod.slug}-${concept.id}`} className="concept-chip" href={`${mod.href}#${concept.id}`}>
                        {concept.title}
                      </Link>
                    ))}
                  </div>
                ) : null}
              </article>
            );
          })}
        </div>
      ) : (
        <section className="panel az-panel" aria-label={`${toolLabel} A to Z concept index`}>
          <div className="az-grid">
            {allConcepts.map((item) => (
              <Link key={`${item.href}-${item.title}`} className="az-item" href={item.href}>
                <span>{item.title}</span>
                <small>{item.moduleTitle}</small>
              </Link>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
