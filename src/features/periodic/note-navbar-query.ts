import {
  compareLocalDate,
  getPeriodAnchor,
  PERIODIC_NOTE_TYPES,
  shiftPeriod,
  toDateTime,
  toLocalDate,
  type LocalDate,
  type PeriodicNoteType,
  type WeekStartDay,
} from "../../core/periodic/periodic-date";
import {
  findPeriodicNotePathMatch,
  getEnabledPeriodicNotePathRules,
  resolvePeriodicNotePath,
  type PeriodicNotePathRule,
} from "../../core/periodic/periodic-note-path";
import type { PeriodicNoteSettings, RangeNoteSettings } from "../../shared/settings";
import {
  selectIntervalNotesFromProjection,
  type IntervalNoteItem,
} from "../intervals/interval-note-query";
import type { NoteIndexSnapshot } from "../notes/note-index";
import type { IntervalIndexSnapshot } from "../notes/note-index-projections";

export interface NoteNavbarQueryOptions {
  readonly locale: string;
  readonly weekStartDay: WeekStartDay;
  readonly periodicNotes: Readonly<Record<PeriodicNoteType, PeriodicNoteSettings>>;
  readonly rangeNotes: Readonly<RangeNoteSettings>;
}

interface NoteNavbarTarget {
  readonly noteType: PeriodicNoteType;
  readonly date: LocalDate;
}

export interface NoteNavbarContext {
  readonly snapshotVersion: number;
  readonly noteType: PeriodicNoteType;
  readonly date: LocalDate;
  readonly previous: NoteNavbarTarget | null;
  readonly next: NoteNavbarTarget | null;
  readonly higher: NoteNavbarTarget | null;
  readonly relatedIntervals: readonly IntervalNoteItem[];
}

export function selectNoteNavbarContext(
  path: string,
  snapshot: NoteIndexSnapshot,
  options: NoteNavbarQueryOptions,
): NoteNavbarContext | null {
  return selectNoteNavbarContextFromProjection(
    path,
    snapshot.intervals,
    options,
    snapshot.version,
  );
}

export function selectNoteNavbarContextFromProjection(
  path: string,
  intervals: IntervalIndexSnapshot,
  options: NoteNavbarQueryOptions,
  snapshotVersion = intervals.revision,
): NoteNavbarContext | null {
  const rules = getEnabledPeriodicNotePathRules(options.periodicNotes);
  const match = findPeriodicNotePathMatch(path, rules, options);
  if (match === null) return null;

  const { date, noteType } = match;
  const noteStartDay = options.periodicNotes[noteType].weekStartDay ?? options.weekStartDay;
  const first = getPeriodAnchor({ year: 1, month: 1, day: 1 }, noteType, noteStartDay);
  const last = getPeriodAnchor({ year: 9999, month: 12, day: 31 }, noteType, noteStartDay);
  if (compareLocalDate(date, first) < 0 || compareLocalDate(date, last) > 0) return null;
  // A week or decade overlapping year one can have a year-zero file anchor.
  const higher = findHigherTarget(noteType, date.year < 1 ? { year: 1, month: 1, day: 1 } : date, options, rules);
  return Object.freeze({
    snapshotVersion,
    noteType: match.noteType,
    date: match.date,
    previous: adjacent(-1),
    next: adjacent(1),
    higher,
    relatedIntervals: selectRelatedIntervals(match, intervals, options),
  });

  function adjacent(direction: -1 | 1): NoteNavbarTarget | null {
    const limit = direction === -1 ? first : last;
    if (direction * compareLocalDate(date, limit) >= 0) return null;
    return freezeTarget(noteType, shiftPeriod(date, noteType, direction, noteStartDay));
  }
}

function selectRelatedIntervals(
  match: Readonly<{ noteType: PeriodicNoteType; date: LocalDate }>,
  intervals: IntervalIndexSnapshot,
  options: NoteNavbarQueryOptions,
): readonly IntervalNoteItem[] {
  const range = getRelatedRange(
    match.date, match.noteType, options.periodicNotes[match.noteType].weekStartDay ?? options.weekStartDay,
  );
  if (range === null) return Object.freeze([]);
  const start = toDateTime(range.start);
  const end = toDateTime(range.end);
  return Object.freeze(selectIntervalNotesFromProjection(
    intervals,
    options.rangeNotes,
  ).items.filter((item) =>
    toDateTime(item.end.date) >= start && toDateTime(item.start.date) <= end));
}

function getRelatedRange(
  date: LocalDate,
  noteType: PeriodicNoteType,
  weekStartDay: WeekStartDay,
): Readonly<{ start: LocalDate; end: LocalDate }> | null {
  if (noteType === "weekly") {
    const start = getPeriodAnchor(date, "weekly", weekStartDay);
    return Object.freeze({
      start,
      end: shiftPeriod(start, "daily", 6, weekStartDay),
    });
  }
  if (noteType === "monthly") {
    const start = getPeriodAnchor(date, "monthly", weekStartDay);
    return Object.freeze({
      start,
      end: toLocalDate(toDateTime(start).endOf("month")),
    });
  }
  return null;
}

function findHigherTarget(
  noteType: PeriodicNoteType,
  date: LocalDate,
  options: NoteNavbarQueryOptions,
  rules: readonly PeriodicNotePathRule[],
): NoteNavbarTarget | null {
  const index = PERIODIC_NOTE_TYPES.indexOf(noteType);
  for (const rule of rules) {
    if (PERIODIC_NOTE_TYPES.indexOf(rule.noteType) <= index) continue;
    const anchor = getPeriodAnchor(date, rule.noteType, rule.weekStartDay ?? options.weekStartDay);
    if (resolvePeriodicNotePath(anchor, rule, options, rules).status === "valid") {
      return freezeTarget(rule.noteType, anchor);
    }
  }
  return null;
}

function freezeTarget(noteType: PeriodicNoteType, date: LocalDate): NoteNavbarTarget {
  return Object.freeze({ noteType, date });
}
