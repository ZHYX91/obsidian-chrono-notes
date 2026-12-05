import type { CalendarSelection } from "../../core/calendar/calendar-extension";
import { normalizeIntervalNoteFolder } from "../../core/note/interval-note-spec";
import {
  getCalendarWeekIdentity,
  getCalendarWeekNoteAnchor,
  type CalendarWeek,
} from "../../core/periodic/calendar-week";
import type { PeriodicNotePathResolution } from "../../core/periodic/periodic-note-path";
import {
  compareLocalDate,
  formatLocalDateKey,
  getPeriodAnchor,
  shiftPeriod,
  type LocalDate,
} from "../../core/periodic/periodic-date";
import type { HolidayRegion, RangeNoteSettings } from "../../shared/settings";
import {
  selectIntervalNotes,
  selectIntervalWeekData,
  type IntervalWeekData,
} from "../intervals/interval-note-query";
import type { NoteIndexSnapshot } from "../notes/note-index";
import type {
  TaskDateKind,
  TaskDateRef,
} from "../notes/note-index-projections";
import { selectCalendarDay, type CalendarDay } from "./calendar-day-query";
import type { CalendarDecorationCache } from "./calendar-decoration-cache";
import type { IcsEventIndexSnapshot } from "./ics-event-index";
import {
  resolveIndexedPeriodicNoteTarget,
  selectIndexedPeriodicNoteAtTarget,
  type IndexedPeriodicNote,
  type PeriodicNoteRule,
  type PeriodicNotePathContext,
} from "./indexed-periodic-note";

export type WeekTaskDateKind = TaskDateKind;
export type WeekTaskOverdue = "none" | "warning" | "severe";

export interface WeekCalendarQueryOptions extends PeriodicNotePathContext {
  readonly today: LocalDate;
  readonly calendarExtensions: readonly CalendarSelection[];
  readonly holidayRegions: readonly HolidayRegion[];
  readonly daily: PeriodicNoteRule;
  readonly weekly: PeriodicNoteRule;
  readonly rangeNotes: Readonly<RangeNoteSettings>;
  readonly decorationCache?: CalendarDecorationCache;
}

interface WeekTaskOccurrence {
  readonly date: LocalDate;
  readonly dateKey: string;
  readonly dateKinds: readonly WeekTaskDateKind[];
  readonly task: TaskDateRef["task"];
  readonly overdue: WeekTaskOverdue;
}

export interface WeekCalendarQuery {
  readonly noteSnapshotVersion: number;
  readonly noteReadiness: NoteIndexSnapshot["readiness"];
  readonly icsSnapshotVersion: number;
  readonly weekStart: LocalDate;
  readonly weekEnd: LocalDate;
  readonly weekNumber: number;
  readonly weekYear: number;
  readonly days: readonly CalendarDay[];
  readonly weeklyNote: IndexedPeriodicNote;
  readonly tasks: readonly WeekTaskOccurrence[];
  readonly rangeNotesVisible: boolean;
  readonly rangeCreationConfigured: boolean;
  readonly intervals: IntervalWeekData;
}

export interface WeekCalendarLayout extends CalendarWeek {
  readonly weeklyNoteDate: LocalDate;
  readonly weeklyTarget: PeriodicNotePathResolution;
  readonly days: readonly Readonly<{ date: LocalDate; target: PeriodicNotePathResolution }>[];
}

export function buildWeekCalendarLayout(
  selectedDate: LocalDate,
  options: WeekCalendarQueryOptions,
): WeekCalendarLayout {
  const start = getPeriodAnchor(selectedDate, "weekly", options.weekStartDay);
  const end = shiftPeriod(start, "daily", 6, options.weekStartDay);
  const weeklyNoteDate = getCalendarWeekNoteAnchor(
    start, options.weekStartDay, options.weekly.weekStartDay ?? options.weekStartDay,
  );
  return Object.freeze({
    ...getCalendarWeekIdentity(start, options.weekStartDay),
    start,
    end,
    weeklyNoteDate,
    weeklyTarget: resolveIndexedPeriodicNoteTarget(weeklyNoteDate, "weekly", options, options.weekly),
    days: Object.freeze(Array.from({ length: 7 }, (_, index) => {
      const date = shiftPeriod(start, "daily", index, options.weekStartDay);
      return Object.freeze({
        date, target: resolveIndexedPeriodicNoteTarget(date, "daily", options, options.daily),
      });
    })),
  });
}

export function selectWeekCalendar(
  selectedDate: LocalDate,
  noteSnapshot: NoteIndexSnapshot,
  icsSnapshot: IcsEventIndexSnapshot,
  options: WeekCalendarQueryOptions,
  previousTasks?: WeekCalendarQuery["tasks"],
  layout = buildWeekCalendarLayout(selectedDate, options),
): WeekCalendarQuery {
  const { start: weekStart, end: weekEnd } = layout;
  const dayOptions = { ...options, heatmap: null };
  const days = Object.freeze(layout.days.map(({ date, target }) =>
    selectCalendarDay(date, noteSnapshot, icsSnapshot, dayOptions, target)));
  const weeklyNote = selectIndexedPeriodicNoteAtTarget(layout.weeklyNoteDate, layout.weeklyTarget, noteSnapshot);
  const intervals = options.rangeNotes.showInCalendar
    ? selectIntervalWeekData(
        selectIntervalNotes(noteSnapshot, options.rangeNotes).items,
        weekStart,
        options.rangeNotes.weekViewLimit,
      )
    : selectIntervalWeekData([], weekStart, 0);

  return Object.freeze({
    noteSnapshotVersion: noteSnapshot.version,
    noteReadiness: noteSnapshot.readiness,
    icsSnapshotVersion: icsSnapshot.contentVersion,
    weekStart,
    weekEnd,
    weekNumber: layout.weekNumber,
    weekYear: layout.weekYear,
    days,
    weeklyNote,
    tasks: previousTasks ?? selectWeekTasks(noteSnapshot, weekStart, options.today),
    rangeNotesVisible: options.rangeNotes.showInCalendar,
    rangeCreationConfigured:
      normalizeIntervalNoteFolder(options.rangeNotes.folder).length > 0,
    intervals,
  });
}

function selectWeekTasks(
  snapshot: NoteIndexSnapshot,
  weekStart: LocalDate,
  today: LocalDate,
): readonly WeekTaskOccurrence[] {
  const occurrences: WeekTaskOccurrence[] = [];
  const severeCutoff = shiftPeriod(today, "daily", -3, "monday");
  for (let index = 0; index < 7; index += 1) {
    const dateKey = formatLocalDateKey(
      shiftPeriod(weekStart, "daily", index, "monday"),
    );
    for (const ref of snapshot.taskDates.byDate[dateKey] ?? []) {
      occurrences.push(
        Object.freeze({
          date: ref.date,
          dateKey,
          dateKinds: ref.dateKinds,
          task: ref.task,
          overdue: getTaskOverdue(ref.task.completed, ref.dueDate, today, severeCutoff),
        }),
      );
    }
  }
  return Object.freeze(occurrences);
}

function getTaskOverdue(
  completed: boolean,
  dueDate: LocalDate | null,
  today: LocalDate,
  severeCutoff: LocalDate,
): WeekTaskOverdue {
  if (completed || dueDate === null || compareLocalDate(dueDate, today) >= 0) return "none";
  return compareLocalDate(dueDate, severeCutoff) <= 0 ? "severe" : "warning";
}
