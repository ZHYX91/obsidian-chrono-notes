import type { CalendarSelection } from "../../core/calendar/calendar-extension";
import { buildMonthGrid, type MonthGrid } from "../../core/calendar/month-grid";
import type { LocalDate } from "../../core/periodic/periodic-date";
import { getCalendarWeekNoteAnchor } from "../../core/periodic/calendar-week";
import type { PeriodicNotePathResolution } from "../../core/periodic/periodic-note-path";
import type { StatisticDisplayDimension } from "../../core/statistics/heatmap";
import type {
  HolidayRegion,
  RangeNoteSettings,
} from "../../shared/settings";
import {
  selectMonthIntervalRowsForGrid,
  type IntervalWeekData,
} from "../intervals/interval-note-query";
import type { NoteIndexSnapshot } from "../notes/note-index";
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

export interface MonthCalendarQueryOptions extends PeriodicNotePathContext {
  readonly calendarExtensions: readonly CalendarSelection[];
  readonly holidayRegions: readonly HolidayRegion[];
  readonly heatmap: Readonly<{
    dimension: StatisticDisplayDimension;
    valueStep: number;
  }> | null;
  readonly daily: PeriodicNoteRule;
  readonly weekly: PeriodicNoteRule;
  readonly rangeNotes: Readonly<RangeNoteSettings>;
  readonly decorationCache?: CalendarDecorationCache;
}

export interface MonthCalendarDay extends CalendarDay {
  readonly inCurrentMonth: boolean;
}

export interface MonthCalendarWeek {
  readonly weekStart: LocalDate;
  readonly weekNumber: number;
  readonly weekYear: number;
  readonly weeklyNote: IndexedPeriodicNote;
  readonly days: readonly MonthCalendarDay[];
  readonly intervals: IntervalWeekData;
}

export interface MonthCalendarQuery {
  readonly year: number;
  readonly month: number;
  readonly noteSnapshotVersion: number;
  readonly icsSnapshotVersion: number;
  readonly weeks: readonly MonthCalendarWeek[];
}

export interface MonthCalendarLayout {
  readonly grid: MonthGrid;
  readonly weeks: readonly Readonly<{
    weekStart: LocalDate;
    weekYear: number;
    weekNumber: number;
    weeklyNoteDate: LocalDate;
    weeklyTarget: PeriodicNotePathResolution;
    days: readonly Readonly<{
      day: MonthGrid["days"][number];
      target: PeriodicNotePathResolution;
    }>[];
  }>[];
}

export function buildMonthCalendarLayout(
  target: Readonly<{ year: number; month: number }>,
  options: MonthCalendarQueryOptions,
): MonthCalendarLayout {
  const grid = buildMonthGrid(target.year, target.month, options.weekStartDay);
  const weeks = grid.weeks.map((week) => {
    const weekStart = week.days[0]?.date;
    if (weekStart === undefined) throw new Error("Month calendar layout received an empty week");
    const weeklyNoteDate = getCalendarWeekNoteAnchor(
      weekStart, options.weekStartDay, options.weekly.weekStartDay ?? options.weekStartDay,
    );
    return Object.freeze({
      weekStart,
      weekYear: week.weekYear,
      weekNumber: week.weekNumber,
      weeklyNoteDate,
      weeklyTarget: resolveIndexedPeriodicNoteTarget(weeklyNoteDate, "weekly", options, options.weekly),
      days: Object.freeze(week.days.map((day) => Object.freeze({
        day,
        target: resolveIndexedPeriodicNoteTarget(day.date, "daily", options, options.daily),
      }))),
    });
  });
  return Object.freeze({ grid, weeks: Object.freeze(weeks) });
}

export function selectMonthCalendar(
  target: Readonly<{ year: number; month: number }>,
  noteSnapshot: NoteIndexSnapshot,
  icsSnapshot: IcsEventIndexSnapshot,
  options: MonthCalendarQueryOptions,
  layout = buildMonthCalendarLayout(target, options),
): MonthCalendarQuery {
  const rangeNotes = options.heatmap === null
    ? options.rangeNotes
    : { ...options.rangeNotes, showInCalendar: false };
  const intervalRows = selectMonthIntervalRowsForGrid(
    layout.grid,
    noteSnapshot,
    rangeNotes,
  );
  const weeks = layout.weeks.map((week, weekIndex): MonthCalendarWeek => {
    const intervals = intervalRows.rows[weekIndex]?.data;
    if (intervals === undefined) {
      throw new Error("Month calendar query received an incomplete week grid");
    }
    const days = week.days.map(
      ({ day, target }): MonthCalendarDay =>
        Object.freeze({
          ...day,
          ...selectCalendarDay(day.date, noteSnapshot, icsSnapshot, options, target),
        }),
    );
    return Object.freeze({
      weekStart: week.weekStart,
      weekNumber: week.weekNumber,
      weekYear: week.weekYear,
      weeklyNote: selectIndexedPeriodicNoteAtTarget(week.weeklyNoteDate, week.weeklyTarget, noteSnapshot),
      days: Object.freeze(days),
      intervals,
    });
  });

  return Object.freeze({
    year: target.year,
    month: target.month,
    noteSnapshotVersion: noteSnapshot.version,
    icsSnapshotVersion: icsSnapshot.contentVersion,
    weeks: Object.freeze(weeks),
  });
}
