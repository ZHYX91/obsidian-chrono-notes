import { findMarkdownExtensionVariant } from "../../core/document/markdown-extension";
import type { NoteContentState } from "../../core/document/parse-note-document";
import type { NoteStatistics } from "../../core/note/note-statistics";
import {
  EMPTY_NOTE_EMBED_STATISTICS,
  type NoteEmbedStatistics,
} from "../../core/note/note-preview";
import type {
  LocalDate,
  PeriodicNoteType,
  WeekStartDay,
} from "../../core/periodic/periodic-date";
import {
  resolvePeriodicNotePath,
  type PeriodicNotePathOptions,
  type PeriodicNotePathResolution,
  type PeriodicNotePathRule,
} from "../../core/periodic/periodic-note-path";
import type { NoteIndexSnapshot, PresentNoteIndexEntry } from "../notes/note-index";

export type IndexedPeriodicNoteState =
  | NoteContentState
  | "indexing"
  | "missing"
  | "error"
  | "path-conflict"
  | "not-configured";

export interface IndexedPeriodicNote {
  readonly date: LocalDate;
  readonly notePath: string | null;
  readonly noteState: IndexedPeriodicNoteState;
  readonly preview: string | null;
  readonly embeds: NoteEmbedStatistics;
  readonly statistics: NoteStatistics;
  readonly errorMessage?: string;
}

export function hasIndexedPeriodicNote(
  state: IndexedPeriodicNoteState,
): boolean {
  return (
    state === "empty" ||
    state === "yaml-only" ||
    state === "has-body" ||
    state === "error"
  );
}

export function canOpenOrCreateIndexedPeriodicNote(
  state: IndexedPeriodicNoteState,
): boolean {
  return state !== "not-configured" && state !== "path-conflict";
}

export function getIndexedPeriodicNoteExistence(
  state: IndexedPeriodicNoteState,
): boolean | null {
  if (state === "indexing" || !canOpenOrCreateIndexedPeriodicNote(state)) return null;
  return hasIndexedPeriodicNote(state);
}

export interface PeriodicNoteRule {
  readonly enabled: boolean;
  readonly pattern: string;
  readonly pathLocale?: string | undefined;
  readonly weekStartDay?: WeekStartDay | undefined;
}

export interface PeriodicNotePathContext extends PeriodicNotePathOptions {
  readonly periodicRules?: readonly PeriodicNotePathRule[];
}

const EMPTY_STATISTICS: NoteStatistics = Object.freeze({
  wordCount: 0,
  linkCount: 0,
  tagCount: 0,
  taskTotal: 0,
  taskCompleted: 0,
  taskCompletionRate: 0,
});

export function selectIndexedPeriodicNote(
  date: LocalDate,
  noteType: PeriodicNoteType,
  snapshot: NoteIndexSnapshot,
  context: PeriodicNotePathContext,
  rule: PeriodicNoteRule,
): IndexedPeriodicNote {
  return selectIndexedPeriodicNoteAtTarget(
    date,
    resolveIndexedPeriodicNoteTarget(date, noteType, context, rule),
    snapshot,
  );
}

export function findIndexedPeriodicEntry(
  snapshot: NoteIndexSnapshot,
  path: string | null,
): PresentNoteIndexEntry | undefined {
  if (path === null) return undefined;
  const notes = snapshot.notes;
  return findMarkdownExtensionVariant(path, (candidate) => notes[candidate]);
}

export function selectIndexedPeriodicNoteAtTarget(
  date: LocalDate,
  target: PeriodicNotePathResolution,
  snapshot: NoteIndexSnapshot,
): IndexedPeriodicNote {
  const { status, path: notePath } = target;
  if (status === "conflict") {
    return Object.freeze({
      ...emptyIndexedPeriodicNote(date, null, "path-conflict"),
      errorMessage: notePath,
    });
  }
  if (notePath === null) {
    return emptyIndexedPeriodicNote(date, null, "not-configured");
  }

  const entry = findIndexedPeriodicEntry(snapshot, notePath);
  if (entry === undefined) {
    return emptyIndexedPeriodicNote(
      date,
      notePath,
      snapshot.readiness === "indexing" ? "indexing" : "missing",
    );
  }
  if (entry.kind === "error") {
    return Object.freeze({
      date,
      notePath: entry.path,
      noteState: "error",
      preview: null,
      embeds: EMPTY_NOTE_EMBED_STATISTICS,
      statistics: EMPTY_STATISTICS,
      errorMessage: entry.error.message,
    });
  }

  return Object.freeze({
    date,
    notePath: entry.note.path,
    noteState: entry.note.state,
    preview: entry.note.preview,
    embeds: entry.note.embeds,
    statistics: entry.note.statistics,
  });
}

/** Shared by selectors and dependency collection, including the path locale. */
export function resolveIndexedPeriodicNotePath(
  date: LocalDate,
  noteType: PeriodicNoteType,
  context: PeriodicNotePathContext,
  rule: PeriodicNoteRule,
): string | null {
  const target = resolveIndexedPeriodicNoteTarget(date, noteType, context, rule);
  return target.status === "valid" ? target.path : null;
}

export function resolveIndexedPeriodicNoteTarget(
  date: LocalDate,
  noteType: PeriodicNoteType,
  context: PeriodicNotePathContext,
  rule: PeriodicNoteRule,
): PeriodicNotePathResolution {
  if (!rule.enabled) return { status: "unavailable", path: null };
  return resolvePeriodicNotePath(date, { ...rule, noteType }, context, context.periodicRules ?? []);
}

function emptyIndexedPeriodicNote(
  date: LocalDate,
  notePath: string | null,
  noteState: Extract<
    IndexedPeriodicNoteState,
    "indexing" | "missing" | "path-conflict" | "not-configured"
  >,
): IndexedPeriodicNote {
  return Object.freeze({
    date,
    notePath,
    noteState,
    preview: null,
    embeds: EMPTY_NOTE_EMBED_STATISTICS,
    statistics: EMPTY_STATISTICS,
  });
}
