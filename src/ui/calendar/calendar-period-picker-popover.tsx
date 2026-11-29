import {
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
  type RefObject,
} from "react";

import type { LocalDate, PeriodicNoteType } from "../../core/periodic/periodic-date";
import type { NoteOpenTarget } from "../../features/periodic/periodic-note-commands";
import type { Translator } from "../../shared/i18n";
import type { QuarterNameMode } from "../../shared/settings";
import { formatShortMonthLabel } from "../date-presentation";
import {
  buildMonthPickerRows,
  formatPeriodPickerTargetLabel,
  resolvePeriodGridNavigation,
} from "./calendar-period-picker";
import { formatYearQuarterLabel } from "./year-view-presentation";
import { PeriodTargetButton } from "./period-target-button";
import { CalendarPeriodGrid } from "./calendar-period-grid";
import { useCalendarPickerDialog } from "./use-calendar-picker-dialog";

interface CalendarPeriodPickerPopoverProps {
  readonly kind: "year" | "month";
  readonly year: number;
  readonly month: number;
  readonly today: LocalDate;
  readonly selectedQuarter: number | null;
  readonly quarterNameMode: QuarterNameMode;
  readonly anchorRef: RefObject<HTMLElement>;
  readonly translator: Translator;
  readonly onSelectYear: (year: number) => void;
  readonly onSelectMonth: (month: number) => void;
  readonly onSelectQuarter: (quarter: number) => void;
  readonly onOpenPeriodic: (
    date: LocalDate,
    noteType: PeriodicNoteType,
    target: NoteOpenTarget,
  ) => Promise<void>;
  readonly onClose: () => void;
}

export function CalendarPeriodPickerPopover(
  props: CalendarPeriodPickerPopoverProps,
) {
  const {
    anchorRef,
    kind,
    month,
    onClose,
    onOpenPeriodic,
    onSelectMonth,
    onSelectQuarter,
    onSelectYear,
    quarterNameMode,
    selectedQuarter,
    today,
    translator,
    year,
  } = props;
  const rootRef = useCalendarPickerDialog(anchorRef, onClose);
  const monthRows = useMemo(
    () => buildMonthPickerRows(
      (quarter) => formatYearQuarterLabel(quarter, quarterNameMode, translator.t),
      (value) => formatShortMonthLabel(year, value, translator.locale),
    ),
    [quarterNameMode, translator, year],
  );

  // Each of the four rows has one quarter followed by its three months.
  const quarterIndex = Math.floor((month - 1) / 3);
  const initialIndex = selectedQuarter === null
    ? quarterIndex * 4 + 1 + (month - 1) % 3 : (selectedQuarter - 1) * 4;
  const [focusedIndex, setFocusedIndex] = useState(initialIndex);
  const gridRef = useRef<HTMLDivElement>(null);
  const keyboardTarget = (index: number) => ({
    tabIndex: focusedIndex === index ? 0 : -1,
    onFocus: () => setFocusedIndex(index),
    onNavigate: (event: KeyboardEvent<HTMLButtonElement>) => {
      if (event.defaultPrevented || event.ctrlKey || event.altKey || event.metaKey || event.shiftKey) return;
      const target = resolvePeriodGridNavigation(event.key, index, 16, 4, translator.direction === "rtl");
      if (target === null) return;
      event.preventDefault();
      gridRef.current?.querySelectorAll<HTMLButtonElement>("button")[target]?.focus();
    },
  });

  return (
    <div
      ref={rootRef}
      className="chrono-notes-period-picker"
      role="dialog"
      dir={translator.direction}
      aria-label={translator.t(
        kind === "year" ? "calendar.yearPicker" : "calendar.monthPicker",
      )}
    >
      {kind === "year" ? (
        <CalendarPeriodGrid
          kind="year" year={year} currentYear={today.year} translator={translator}
          onSelect={onSelectYear}
          onOpen={(date, noteType, target) => {
            onClose();
            return onOpenPeriodic(date, noteType, target);
          }}
        />
      ) : (
        <div ref={gridRef} className="chrono-notes-month-picker-grid">
          {monthRows.map((row) => (
            <div className="chrono-notes-month-picker-row" key={row.quarter}>
              <PeriodTargetButton
                {...keyboardTarget((row.quarter - 1) * 4)}
                className="chrono-notes-quarter-picker-button"
                current={false}
                selected={selectedQuarter === row.quarter}
                ariaLabel={translator.t("calendar.selectQuarter", {
                  quarter: row.quarterLabel,
                })}
                date={{ year, month: (row.quarter - 1) * 3 + 1, day: 1 }}
                noteType="quarterly"
                onSelect={() => onSelectQuarter(row.quarter)}
                onOpen={onOpenPeriodic}
                onClose={onClose}
              >
                {row.quarterLabel}
              </PeriodTargetButton>
              {row.months.map((item) => {
                const current = year === today.year &&
                  item.month === today.month;
                const targetLabel = translator.t("calendar.selectMonth", {
                  month: item.label,
                });
                return (
                  <PeriodTargetButton
                    key={item.month}
                    {...keyboardTarget((row.quarter - 1) * 4 + 1 + (item.month - 1) % 3)}
                    current={current}
                    selected={selectedQuarter === null && item.month === month}
                    ariaLabel={formatPeriodPickerTargetLabel(
                      targetLabel,
                      current,
                      translator,
                    )}
                    date={{ year, month: item.month, day: 1 }}
                    noteType="monthly"
                    onSelect={() => onSelectMonth(item.month)}
                    onOpen={onOpenPeriodic}
                    onClose={onClose}
                  >
                    {item.label}
                  </PeriodTargetButton>
                );
              })}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
