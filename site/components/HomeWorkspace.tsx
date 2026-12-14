"use client";

import Link from "next/link";
import { useState } from "react";
import { ArrowRight, Compass, Flask, Lightning, Play } from "@phosphor-icons/react";
import type { NotebookSummary } from "@/lib/notebooks";
import { countByStatus, recentInProgress, statusOf } from "@/lib/progress";
import { useProgress } from "./progress-store";

export type ConceptJump = { toolLabel: string; title: string; href: string };

export type SkillTrack = {
  id: string;
  label: string;
  description: string;
  steps: {
    id: string;
    label: string;
    toolHref: string;
    notebooks: { slug: string; repoPath: string; title: string; href: string }[];
  }[];
};

export type InterviewLaunchCard = {
  title: string;
  meta: string;
  description: string;
  href: string;
};

type Intent = "brushup" | "tracks" | "interview";

/**
 * Goal-first homepage workspace:
 * - Quick Concept Jump: instant links to high-signal concepts + resume card + standard loop
 * - Guided Skill Tracks: 1 focused track expanded at a time (replaces 7 stacked stages)
 * - Interview Practice: direct entry to SQL, PySpark, Python, Snowflake, and Question Bank
 */
export function HomeWorkspace({
  notebooks,
  quickConcepts,
  tracks,
  interviewCards,
}: {
  notebooks: NotebookSummary[];
  quickConcepts: ConceptJump[];
  tracks: SkillTrack[];
  interviewCards: InterviewLaunchCard[];
}) {
  const [intent, setIntent] = useState<Intent>("brushup");
  const [activeTrackId, setActiveTrackId] = useState(tracks[0]?.id ?? "core-de");
  const progress = useProgress();
  const counts = countByStatus(progress);
  const latestPath = recentInProgress(progress, 1)[0];
  const latest = notebooks.find((notebook) => notebook.repoPath === latestPath);
  const activeTrack = tracks.find((track) => track.id === activeTrackId) ?? tracks[0];

  return (
    <section className="panel workspace-hero" aria-label="Study workspace">
      <div className="workspace-head">
        <div>
          <h1>Learn data engineering &amp; AI by running it</h1>
          <p className="lead">
            Jump straight to a specific concept, follow one focused skill track, or drill verified interview problems in Colab.
          </p>
        </div>
        <div className="intent-tabs" role="tablist" aria-label="Study mode">
          <button
            type="button"
            role="tab"
            aria-selected={intent === "brushup"}
            className="scope"
            onClick={() => setIntent("brushup")}
          >
            <Lightning size={14} aria-hidden />
            Quick Concept Jump
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={intent === "tracks"}
            className="scope"
            onClick={() => setIntent("tracks")}
          >
            <Compass size={14} aria-hidden />
            Guided Skill Tracks
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={intent === "interview"}
            className="scope"
            onClick={() => setIntent("interview")}
          >
            <Flask size={14} aria-hidden />
            Interview Practice
          </button>
        </div>
      </div>

      {intent === "brushup" ? (
        <div className="workspace-grid">
          <div className="workspace-card">
            <h2>Jump directly to a concept</h2>
            <p>Skip searching—click any topic to land on its exact section:</p>
            <div className="concept-pills">
              {quickConcepts.map((item) => (
                <Link key={item.href} className="concept-chip" href={item.href}>
                  <span>{item.toolLabel}:</span> {item.title}
                </Link>
              ))}
            </div>
          </div>

          <div className="workspace-card">
            <h2>{latest ? "Pick up where you left off" : "One consistent standard"}</h2>
            {latest ? (
              <>
                <p>
                  {counts.done} {counts.done === 1 ? "notebook" : "notebooks"} done · <strong>{latest.title}</strong> is in progress.
                </p>
                <div className="workspace-actions">
                  <Link className="btn btn-primary" href={latest.href}>
                    <Play size={14} weight="fill" aria-hidden />
                    Resume {latest.title}
                  </Link>
                </div>
              </>
            ) : (
              <ol className="standard-steps">
                <li>
                  <strong>00 Start Here</strong> — 2-minute overview &amp; decision matrix
                </li>
                <li>
                  <strong>01–0N Modules</strong> — Docs-order concepts, runnable labs &amp; checks
                </li>
                <li>
                  <strong>Interview Lab</strong> — Verified coding drills &amp; scenario Q&amp;As
                </li>
              </ol>
            )}
          </div>
        </div>
      ) : null}

      {intent === "tracks" && activeTrack ? (
        <div className="tracks-panel">
          <div className="track-selector" role="tablist" aria-label="Skill tracks">
            {tracks.map((track) => (
              <button
                key={track.id}
                type="button"
                className="scope"
                aria-pressed={track.id === activeTrack.id}
                onClick={() => setActiveTrackId(track.id)}
              >
                {track.label}
              </button>
            ))}
          </div>
          <p className="track-desc">{activeTrack.description}</p>
          <div className="track-steps">
            {activeTrack.steps.map((step, index) => {
              const done = step.notebooks.filter((n) => statusOf(progress.notebooks[n.repoPath]) === "done").length;
              const nextNb = step.notebooks.find((n) => statusOf(progress.notebooks[n.repoPath]) !== "done") ?? step.notebooks[0];
              return (
                <Link key={step.id} className="track-step" href={nextNb?.href ?? step.toolHref}>
                  <small>
                    Step {index + 1} · {done}/{step.notebooks.length} done
                  </small>
                  <strong>{step.label}</strong>
                  <span className="track-step-cta">
                    {done === step.notebooks.length ? "Review" : done > 0 ? "Continue" : "Start"} <ArrowRight size={13} aria-hidden />
                  </span>
                </Link>
              );
            })}
          </div>
        </div>
      ) : null}

      {intent === "interview" ? (
        <div className="interview-grid">
          {interviewCards.map((card) => (
            <Link key={card.href} className="workspace-card is-link" href={card.href}>
              <div className="interview-card-top">
                <strong>{card.title}</strong>
                <span className="tag">{card.meta}</span>
              </div>
              <p>{card.description}</p>
              <span className="starter-foot">
                Open drills <ArrowRight size={13} weight="bold" aria-hidden />
              </span>
            </Link>
          ))}
          <div className="workspace-card is-all">
            <strong>Full Interview Arena</strong>
            <p>Browse all SQL, SparkSQL, PySpark, Python DE/DSA, Snowflake, and system design problems in one place.</p>
            <Link className="btn btn-primary" href="/interview/">
              Open Interview Arena <ArrowRight size={14} aria-hidden />
            </Link>
          </div>
        </div>
      ) : null}
    </section>
  );
}
