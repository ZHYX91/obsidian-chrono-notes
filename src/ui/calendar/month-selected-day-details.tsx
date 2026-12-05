import type { MonthCalendarDay } from "../../features/calendar/month-calendar-query";
import { formatLocalDateKey } from "../../core/periodic/periodic-date";
import { canOpenOrCreateIndexedPeriodicNote, getIndexedPeriodicNoteExistence } from "../../features/calendar/indexed-periodic-note";
import type { Translator } from "../../shared/i18n";
import { formatCalendarExtensionDateLabel, formatCalendarExtensionEventLabel } from "./calendar-day-presentation";
import { formatCalendarIcsDayLabel } from "./calendar-ics-presentation";
import { formatCalendarNoteState } from "./calendar-note-presentation";
import { formatCalendarPreviewRegional, formatCalendarPreviewTaskProgress } from "./calendar-preview-presentation";

/** A persistent touch/keyboard-readable projection of the selected, already queried day. */
export function MonthSelectedDayDetails({ day, translator, onDailyAction }: Readonly<{
  day: MonthCalendarDay;
  translator: Translator;
  onDailyAction: () => void;
}>) {
  const { t } = translator;
  const regional = formatCalendarPreviewRegional(day, t);
  const title = t("calendar.selectedDayDetails", { date: formatLocalDateKey(day.date) });
  const noteExists = getIndexedPeriodicNoteExistence(day.noteState);
  const action = !canOpenOrCreateIndexedPeriodicNote(day.noteState) ? t("dailySetup.title")
    : noteExists === null ? t("dateContextMenu.openOrCreateNote")
    : noteExists ? t("dateContextMenu.openNote") : t("dateContextMenu.createNote");
  return (
    <section className="chrono-notes-selected-day-details" aria-label={title}>
      <h3>{title}</h3>
      <p>{formatCalendarNoteState(day.noteState, day.errorMessage, t)}</p>
      <button type="button" className="mod-cta" onClick={onDailyAction}>{action}</button>
      {day.statistics.taskTotal > 0 ? <p>{formatCalendarPreviewTaskProgress({
        completed: day.statistics.taskCompleted, total: day.statistics.taskTotal,
      }, t)}</p> : null}
      {day.calendarExtensions.map((extension) => (
        <p key={extension.id}>{formatCalendarExtensionDateLabel(extension, t)}</p>
      ))}
      {regional === null ? null : <p>{regional}</p>}
      {day.calendarEvents.length > 0 ? <ul>{day.calendarEvents.map((event) => (
        <li key={event.id}>{formatCalendarExtensionEventLabel(event, t)}</li>
      ))}</ul> : null}
      {day.icsEvents.length > 0 ? <ul>{day.icsEvents.map((event, index) => (
        <li key={index}>{formatCalendarIcsDayLabel([event], t)}</li>
      ))}</ul> : null}
    </section>
  );
}
