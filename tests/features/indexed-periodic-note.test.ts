import { describe, expect, it } from "vitest";

import {
  canOpenOrCreateIndexedPeriodicNote,
  getIndexedPeriodicNoteExistence,
  selectIndexedPeriodicNote,
} from "../../src/features/calendar/indexed-periodic-note";
import { createParsedNoteIndexSnapshot } from "../support/note-index-snapshot";

const DATE = Object.freeze({ year: 2026, month: 7, day: 20 });
const CONTEXT = Object.freeze({ locale: "en", weekStartDay: "monday" as const });
const RULE = Object.freeze({ enabled: true, pattern: "[Daily]/YYYY-MM-DD" });

describe("indexed periodic note", () => {
  it("allows note actions for every configured state", () => {
    expect(canOpenOrCreateIndexedPeriodicNote("indexing")).toBe(true);
    expect(canOpenOrCreateIndexedPeriodicNote("not-configured")).toBe(false);
    expect(canOpenOrCreateIndexedPeriodicNote("missing")).toBe(true);
    expect(canOpenOrCreateIndexedPeriodicNote("has-body")).toBe(true);
  });

  it("keeps index-derived existence honest while a path is unknown", () => {
    expect(getIndexedPeriodicNoteExistence("indexing")).toBeNull();
    expect(getIndexedPeriodicNoteExistence("not-configured")).toBeNull();
    expect(getIndexedPeriodicNoteExistence("missing")).toBe(false);
    expect(getIndexedPeriodicNoteExistence("has-body")).toBe(true);
    expect(getIndexedPeriodicNoteExistence("error")).toBe(true);
  });

  it("keeps an ambiguous file out of indexed note previews and actions", () => {
    const date = { ...DATE, day: 1 };
    const path = "Daily/2026-07-01.md";
    const snapshot = createParsedNoteIndexSnapshot({ [path]: "ambiguous content" }, 1);
    const note = selectIndexedPeriodicNote(date, "daily", snapshot, {
      ...CONTEXT,
      periodicRules: [{ noteType: "monthly", pattern: RULE.pattern }],
    }, RULE);
    expect(note).toMatchObject({
      noteState: "path-conflict", errorMessage: path, preview: null, notePath: null,
    });
    expect(canOpenOrCreateIndexedPeriodicNote(note.noteState)).toBe(false);
    expect(getIndexedPeriodicNoteExistence(note.noteState)).toBeNull();
  });

  it("uses a stable extension preference when several physical notes coexist", () => {
    const stem = "Daily/2026-07-20";
    const extensions = [".md", ".MD", ".Md", ".mD"];
    for (let index = 0; index < extensions.length; index += 1) {
      const files = extensions.slice(index).reverse().map((extension) => [stem + extension, extension]);
      const snapshot = createParsedNoteIndexSnapshot(Object.fromEntries(files), 1);
      expect(selectIndexedPeriodicNote(DATE, "daily", snapshot, CONTEXT, RULE)).toMatchObject({
        notePath: stem + extensions[index], preview: extensions[index],
      });
    }
  });

  it("keeps an absent path unknown while the index is updating", () => {
    const ready = createParsedNoteIndexSnapshot({}, 1);
    const indexing = Object.freeze({
      ...ready,
      version: 2,
      readiness: "indexing" as const,
    });

    expect(selectIndexedPeriodicNote(
      DATE,
      "daily",
      indexing,
      CONTEXT,
      RULE,
    ).noteState).toBe("indexing");
    expect(selectIndexedPeriodicNote(
      DATE,
      "daily",
      ready,
      CONTEXT,
      RULE,
    ).noteState).toBe("missing");
  });

  it("reports already indexed paths during a live update", () => {
    const parsed = createParsedNoteIndexSnapshot({
      "Daily/2026-07-20.md": "existing",
    }, 1);
    const indexing = Object.freeze({
      ...parsed,
      version: 2,
      readiness: "indexing" as const,
    });

    expect(getIndexedPeriodicNoteExistence(selectIndexedPeriodicNote(
      DATE,
      "daily",
      indexing,
      CONTEXT,
      RULE,
    ).noteState)).toBe(true);
    expect(selectIndexedPeriodicNote(
      DATE,
      "daily",
      indexing,
      CONTEXT,
      { ...RULE, enabled: false },
    ).noteState).toBe("not-configured");
  });
});
