import { describe, expect, it } from "vitest";

import { projectMarkdownBody } from "../../src/core/document/markdown-body-projection";
import {
  deriveNotePreview,
  EMPTY_NOTE_EMBED_STATISTICS,
  summarizeNotePreview,
} from "../../src/core/note/note-preview";
import { calculateNoteStatistics } from "../../src/core/note/note-statistics";
import { parseNoteTasks } from "../../src/core/note/note-tasks";

function parseTasks(body: string, path: string, bodyStartLine: number) {
  return parseNoteTasks(projectMarkdownBody(body, bodyStartLine), path);
}

function derivePreview(body: string) {
  return deriveNotePreview(projectMarkdownBody(body, 0));
}

function calculateStatistics(body: string, tasks: ReturnType<typeof parseTasks>) {
  return calculateNoteStatistics(projectMarkdownBody(body, 0), tasks);
}

describe("note content derivation", () => {
  it("shows resolved link labels, literal comparisons and adjacent punctuation", () => {
    expect(summarizeNotePreview([
      "Set x < y and z > 0.",
      "Open [Report](assets/report_(final).pdf).",
      "Read [report][doc] and <em>review</em>.",
      "",
      "[doc]: report.pdf",
    ].join("\n"))).toBe("Set x < y and z > 0.\nOpen Report.\nRead report and review.");
  });

  it("keeps literal operators and inline markup inside block HTML", () => {
    expect(summarizeNotePreview("<div>2 * 3 == 6</div>")).toBe("2 * 3 == 6");
    expect(summarizeNotePreview("**Bold**, _italics_, ==highlight== and ~~strike~~."))
      .toBe("Bold, italics, highlight and strike.");
  });

  it("counts wiki embeds from the original syntax before removing preview markup", () => {
    const preview = derivePreview("Before !<em>[[report.pdf]]</em> after\n![[asset*.png*]]");
    expect(preview.text).toBe("Before !report.pdf after");
    expect(preview.embeds).toEqual({ ...EMPTY_NOTE_EMBED_STATISTICS, otherCount: 1 });
  });

  it("does not count wiki syntax inside hidden link destinations, image labels or HTML attributes", () => {
    const preview = derivePreview([
      "[report](![[destination.pdf]])",
      '<span title="![[attribute.png]]">visible</span>',
      "![![[alt.jpg]]](image.png)",
    ].join("\n"));
    expect(preview.text).toBe("report\nvisible");
    expect(preview.embeds).toEqual({ ...EMPTY_NOTE_EMBED_STATISTICS, imageCount: 1 });
  });

  it("creates a four-line preview without fenced code or Markdown decoration", () => {
    const preview = summarizeNotePreview([
      "# Heading",
      "- [ ] Ship feature",
      "[[Project|Roadmap]]",
      "```ts",
      "const hidden = true;",
      "```",
      "> Quoted line",
      "Ignored fifth line",
    ].join("\n"));

    expect(preview).toBe("Heading\nShip feature\nRoadmap\nQuoted line");
  });

  it("removes embeds from the excerpt and classifies them in one derivation", () => {
    expect(derivePreview([
      "Before ![[images/cover.png|300]] after",
      "![[paper.pdf]]",
      "![diagram](assets/flow.svg)",
      "![[Meeting notes#Decision]]",
      "![[recording.mp3]] ![[clip.mp4]] ![[archive.zip]]",
      "![titled](assets/extra.png \"preview\") ![angled](<media/voice.ogg>)",
      "![queried](assets/diagram.svg?raw=1#view)",
      "[[Project|Roadmap]] and [docs](https://example.com)",
    ].join("\n"))).toEqual({
      text: "Before after\nRoadmap and docs",
      embeds: {
        imageCount: 4,
        pdfCount: 1,
        audioCount: 2,
        videoCount: 1,
        noteCount: 1,
        otherCount: 1,
      },
    });
  });

  it("keeps lines after a literal ellipsis until the actual excerpt limit", () => {
    expect(derivePreview("Wait…\nThen continue").text).toBe("Wait…\nThen continue");
  });

  it("classifies resolved reference images by the first visible definition", () => {
    const body = [
      "Before ![cover][ASSET] after", "![photo][]", "![photo]", "Line…", "More",
      "![clip][recording]", "An ![undefined] reference",
      "", "[asset]: <first file.svg>", "[asset]: second.pdf", "[photo]: photo.jpg", "[recording]: clip.mp4",
    ].join("\n");
    const result = derivePreview(body);
    expect(result.text).toBe("Before after\nLine…\nMore\nAn ![undefined] reference");
    expect(result.embeds).toEqual({ ...EMPTY_NOTE_EMBED_STATISTICS, imageCount: 3, videoCount: 1 });
    expect(derivePreview("![![inner](one.png)](outer.pdf)").embeds)
      .toEqual({ ...EMPTY_NOTE_EMBED_STATISTICS, pdfCount: 1 });
    expect(derivePreview("[asset]: hidden.png\n\n![unknown][missing]").text).toBe("![unknown][missing]");
  });

  it("reuses the frozen empty embed statistics for notes without embeds", () => {
    const derived = derivePreview("Plain text");

    expect(derived.embeds).toBe(EMPTY_NOTE_EMBED_STATISTICS);
    expect(Object.isFrozen(derived.embeds)).toBe(true);
  });

  it.each(["![[photo.png]]", "![photo](photo.png)"])(
    "keeps escaped embed text and respects backslash parity for %s", (embed) => {
      for (const backslashes of [1, 3]) {
        const derived = derivePreview(`Before ${"\\".repeat(backslashes)}${embed} after`);
        expect(derived.embeds).toBe(EMPTY_NOTE_EMBED_STATISTICS);
        expect(derived.text).toContain("photo");
        expect(derived.text).toContain("Before");
        expect(derived.text).toContain("after");
      }
      for (const backslashes of [0, 2, 4]) {
        const derived = derivePreview(`Before ${"\\".repeat(backslashes)}${embed} after`);
        expect(derived.embeds.imageCount).toBe(1);
        expect(derived.text).not.toContain("photo");
        expect(derived.text).toContain("Before");
        expect(derived.text).toContain("after");
      }
    },
  );

  it("ignores escaped embeds after the preview excerpt is complete", () => {
    const derived = derivePreview([
      "One", "Two", "Three", "Four",
      String.raw`\![[photo.png]] \![photo](photo.png)`,
      "![[actual.png]]",
    ].join("\n"));

    expect(derived.text).toBe("One\nTwo\nThree\nFour");
    expect(derived.embeds.imageCount).toBe(1);
  });

  it("keeps balanced Markdown destinations out of the excerpt", () => {
    expect(derivePreview([
      "Before ![local](assets/image_(1).png) after",
      "![remote](https://example.com/image_(2).svg \"Preview (large)\")",
      String.raw`![escaped](assets/image_\(3\).webp)`,
    ].join("\n"))).toEqual({
      text: "Before after",
      embeds: {
        imageCount: 3,
        pdfCount: 0,
        audioCount: 0,
        videoCount: 0,
        noteCount: 0,
        otherCount: 0,
      },
    });
  });

  it("parses legacy task date markers with normalized source line positions", () => {
    const tasks = parseTasks([
      "  - [ ] Ship round 7 📅 2026-05-06 ⏳ 2026-05-05 🛫 2026-05-04",
      "* [X] Done item ✅ 2026-05-03",
      "Plain paragraph",
    ].join("\n"), "Tasks.md", 4);

    expect(tasks).toEqual([
      {
        text: "Ship round 7",
        completed: false,
        dueDate: "2026-05-06",
        scheduledDate: "2026-05-05",
        startDate: "2026-05-04",
        doneDate: null,
        path: "Tasks.md",
        line: 4,
      },
      {
        text: "Done item",
        completed: true,
        dueDate: null,
        scheduledDate: null,
        startDate: null,
        doneDate: "2026-05-03",
        path: "Tasks.md",
        line: 5,
      },
    ]);
  });

  it("does not project impossible task marker dates into the task model", () => {
    const [task] = parseTasks(
      "- [ ] Invalid dates 📅 2026-02-30 ⏳ 2026-13-01 🛫 2026-00-10 ✅ 2026-04-31",
      "Tasks.md",
      0,
    );

    expect(task).toMatchObject({
      text: "Invalid dates 📅 2026-02-30 ⏳ 2026-13-01 🛫 2026-00-10 ✅ 2026-04-31",
      dueDate: null,
      scheduledDate: null,
      startDate: null,
      doneDate: null,
    });
  });

  it("shares legacy word, link, tag and task completion counting rules", () => {
    const body = [
      "你好 world it's state-of-the-art 1,024",
      "[[daily-note]] ![[cover.png]] [docs](https://example.com) ![img](file.png)",
      "#start (#nested) foo#ignore /#ignore #project/plan",
      "- [x] done",
      "- [ ] open",
    ].join("\n");
    const tasks = parseTasks(body, "Daily.md", 0);

    expect(calculateStatistics(body, tasks)).toMatchObject({
      linkCount: 4,
      tagCount: 3,
      taskTotal: 2,
      taskCompleted: 1,
      taskCompletionRate: 50,
    });
    expect(calculateStatistics("你好 world it's state-of-the-art 1,024", [])).toMatchObject({
      wordCount: 6,
    });
    expect(calculateStatistics("- --- ' --", [])).toMatchObject({ wordCount: 0 });
  });

  it("isolates fenced code, HTML comments, and inline code for all note consumers", () => {
    const body = [
      "Visible [[real]] #real ![[cover.png]]",
      "`[[inline]] #inline ![[inline.png]] 📅 2026-09-01`",
      "<!-- [[comment]] #comment ![[comment.png]] -->",
      "````md",
      "- [ ] hidden [[fence]] #fence ![[fence.png]]",
      "````",
      "- [ ] shown `📅 2026-09-02` 📅 2026-09-03",
    ].join("\n");
    const projection = projectMarkdownBody(body, 0);
    const tasks = parseNoteTasks(projection, "Daily.md");
    const preview = deriveNotePreview(projection);
    const statistics = calculateNoteStatistics(projection, tasks);

    expect(tasks).toEqual([expect.objectContaining({
      text: "shown `📅 2026-09-02`",
      dueDate: "2026-09-03",
      line: 6,
    })]);
    expect(preview).toEqual({
      text: "Visible real #real\nshown 📅 2026-09-03",
      embeds: {
        imageCount: 1,
        pdfCount: 0,
        audioCount: 0,
        videoCount: 0,
        noteCount: 0,
        otherCount: 0,
      },
    });
    expect(statistics).toMatchObject({ linkCount: 2, tagCount: 1, taskTotal: 1 });
  });
});
