import { describe, expect, it } from "vitest";
import { createHeadingIds, githubSlug, notebookHref, renderMarkdown } from "../lib/render";

describe("notebookHref", () => {
  it("turns a sibling notebook file into its reader URL", () => {
    expect(notebookHref("pyspark-drills-02-dataframe-essentials.ipynb", "")).toBe(
      "/notebooks/pyspark-drills-02-dataframe-essentials/",
    );
  });

  it("keeps the anchor and drops the folder", () => {
    expect(notebookHref("../pyspark/pyspark-01-how-spark-runs.ipynb#sample-data", "/handbook")).toBe(
      "/handbook/notebooks/pyspark-01-how-spark-runs/#sample-data",
    );
  });

  it("leaves external, absolute and in-page links alone", () => {
    for (const href of [
      "https://colab.research.google.com/github/x/blob/master/a.ipynb",
      "/notebooks/a/",
      "#setup",
      "notes.md",
    ]) {
      expect(notebookHref(href, "")).toBe(href);
    }
  });
});

describe("renderMarkdown", () => {
  it("renders notebook links as reader URLs", () => {
    const html = renderMarkdown("Next: [PySpark 3](pyspark-03-types-functions-and-nulls.ipynb).", () => "s");
    expect(html).toContain('href="/notebooks/pyspark-03-types-functions-and-nulls/"');
  });

  it("gives level-3 and deeper headings their GitHub-style anchor", () => {
    const ids = createHeadingIds();
    const html = renderMarkdown("### Salted (two-stage) aggregation\n\n#### `percent_rank`, `cume_dist`", () => "s", ids);
    expect(html).toContain('<h3 id="salted-two-stage-aggregation">');
    expect(html).toContain('<h4 id="percent_rank-cume_dist">');
  });

  it("keeps a level-2 heading's section id and adds the GitHub anchor as an alias when they differ", () => {
    const sectionIds = ["slots", "skew"];
    let next = 0;
    const html = renderMarkdown("## `__slots__`\n\n## Skew", () => sectionIds[next++], createHeadingIds(sectionIds));
    expect(html).toContain('<h2 id="slots"><a id="__slots__" class="heading-alias" aria-hidden="true"></a>');
    expect(html).toContain('<h2 id="skew">Skew</h2>');
  });

  it("numbers repeated headings like GitHub and never reuses a reserved id", () => {
    const ids = createHeadingIds(["skew"]);
    expect(ids("Notes")).toBe("notes");
    expect(ids("Notes")).toBe("notes-1");
    expect(ids("Notes")).toBe("notes-2");
    expect(ids("Skew")).toBeUndefined();
    expect(ids("!!!")).toBeUndefined();
  });
});

describe("githubSlug", () => {
  it("matches the anchors notebook authors write", () => {
    expect(githubSlug("Reading a query plan, step by step")).toBe("reading-a-query-plan-step-by-step");
    expect(githubSlug("Benchmarking a query with the noop sink")).toBe("benchmarking-a-query-with-the-noop-sink");
    expect(githubSlug("with __enter__ and __exit__")).toBe("with-__enter__-and-__exit__");
    expect(githubSlug("DataFrame.explain(mode=None)")).toBe("dataframeexplainmodenone");
  });
});
