import {
  ChevronDown,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";
import { Modal, type App } from "obsidian";
import {
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
} from "react";
import { createRoot, type Root } from "react-dom/client";

import {
  formatLocalDateKey,
  isSameLocalDate,
  type LocalDate,
  type WeekStartDay,
} from "../../core/periodic/periodic-date";
import {
  createDatePickerModel,
  isInteractiveCalendarDate,
  isInteractiveCalendarYear,
  shiftPickerMonth,
  shiftPickerYear,
  type CalendarMonth,
} from "../../features/calendar/date-picker";
import type { Translator } from "../../shared/i18n";
import { resolvePeriodGridNavigation } from "../calendar/calendar-period-picker";
import { moveCalendarSelection, shouldHandleCalendarKey } from "../calendar/calendar-interaction";
import {
  CalendarPickerLayer,
  type CalendarPickerModalHost,
} from "../calendar/calendar-picker-layer";
import {
  formatMonthLabel,
  formatNarrowWeekdayLabels,
  formatShortMonthLabels,
} from "../date-presentation";
import {
  HostEnvironmentProvider,
  useHostEnvironment,
} from "../host-environment";
import { getDateModalMessages } from "./date-modal-presentation";
import { createCalendarPickerModalHost } from "./calendar-picker-modal-host";

export interface MiniCalendarModalOptions {
  readonly initialDate: LocalDate;
  readonly today: LocalDate;
  readonly weekStartDay: WeekStartDay;
  readonly translator: Translator;
  readonly onSelect: (date: LocalDate) => void | Promise<void>;
}

export class MiniCalendarModal extends Modal {
  private root: Root | null = null;
  private readonly pickerModalHost: CalendarPickerModalHost;

  constructor(app: App, private readonly options: MiniCalendarModalOptions) {
    super(app);
    this.pickerModalHost = createCalendarPickerModalHost(this.app);
  }

  override onOpen(): void {
    this.titleEl.setText(getDateModalMessages(this.options.translator.t).chooseDate);
    this.modalEl.lang = this.options.translator.locale;
    this.modalEl.dir = this.options.translator.direction;
    this.modalEl.addClass("chrono-notes-mini-calendar-modal-container");
    this.contentEl.empty();
    const mount = this.contentEl.createDiv();
    this.root = createRoot(mount);
    this.root.render(
      <HostEnvironmentProvider document={mount.ownerDocument}>
        <MiniCalendar
          {...this.options}
          pickerModalHost={this.pickerModalHost}
          onClose={() => this.close()}
        />
      </HostEnvironmentProvider>,
    );
  }

  override onClose(): void {
    this.root?.unmount();
    this.root = null;
    this.contentEl.empty();
  }
}

interface MiniCalendarProps extends MiniCalendarModalOptions {
  readonly pickerModalHost: CalendarPickerModalHost;
  readonly onClose: () => void;
}

function MiniCalendar({
  initialDate,
  today,
  weekStartDay,
  translator,
  onSelect,
  onClose,
  pickerModalHost,
}: MiniCalendarProps) {
  const host = useHostEnvironment();
  const { locale, t } = translator;
  const PreviousIcon = translator.direction === "rtl" ? ChevronRight : ChevronLeft;
  const NextIcon = translator.direction === "rtl" ? ChevronLeft : ChevronRight;
  const messages = getDateModalMessages(t);
  const safeInitialDate = useMemo(
    () => isInteractiveCalendarDate(initialDate) ? initialDate : today,
    [initialDate, today],
  );
  const [displayMonth, setDisplayMonth] = useState<CalendarMonth>(() => ({
    year: safeInitialDate.year,
    month: safeInitialDate.month,
  }));
  const [focusedDate, setFocusedDate] = useState(safeInitialDate);
  const [isSelecting, setIsSelecting] = useState(false);
  const [periodPickerOpen, setPeriodPickerOpen] = useState(false);
  const selecting = useRef(false);
  const focusAfterMove = useRef(true);
  const dayButtons = useRef(new Map<string, HTMLButtonElement>());
  const periodTrigger = useRef<HTMLButtonElement>(null);
  const periodPickerId = useId();
  const model = useMemo(
    () => createDatePickerModel(safeInitialDate, displayMonth, weekStartDay),
    [displayMonth, safeInitialDate, weekStartDay],
  );
  const weekdayLabels = useMemo(
    () => formatNarrowWeekdayLabels(locale, weekStartDay),
    [locale, weekStartDay],
  );
  const monthLabels = useMemo(
    () => formatShortMonthLabels(displayMonth.year, locale),
    [displayMonth.year, locale],
  );

  useEffect(() => {
    const key = formatLocalDateKey(focusedDate);
    if (!focusAfterMove.current) return;
    const handle = host.window.setTimeout(() => {
      focusAfterMove.current = false;
      dayButtons.current.get(key)?.focus();
    }, 0);
    return () => host.window.clearTimeout(handle);
  }, [focusedDate, host.window, model.grid]);

  const selectDate = useCallback(
    async (date: LocalDate) => {
      if (selecting.current || !isInteractiveCalendarDate(date)) return;
      selecting.current = true;
      setIsSelecting(true);
      try {
        await onSelect(date);
        selecting.current = false;
        setIsSelecting(false);
        onClose();
      } catch (error) {
        selecting.current = false;
        setIsSelecting(false);
        throw error;
      }
    },
    [onClose, onSelect],
  );

  const moveFocus = useCallback((date: LocalDate, key: string) => {
    const next = moveCalendarSelection(date, key, translator.direction);
    if (next === date) return false;
    focusAfterMove.current = true;
    setFocusedDate(next);
    setDisplayMonth({ year: next.year, month: next.month });
    return true;
  }, [translator.direction]);

  const showMonth = useCallback(
    (month: CalendarMonth, focusDay = false) => {
      if (!isInteractiveCalendarYear(month.year)) return;
      focusAfterMove.current = focusDay;
      setDisplayMonth(month);
      setFocusedDate(firstDateOfMonth(month));
    },
    [],
  );

  const closePeriodPicker = useCallback(() => {
    setPeriodPickerOpen(false);
    host.window.setTimeout(() => periodTrigger.current?.focus(), 0);
  }, [host.window]);
  const dayRows = Array.from(
    { length: Math.ceil(model.grid.days.length / 7) },
    (_, rowIndex) => model.grid.days.slice(rowIndex * 7, rowIndex * 7 + 7),
  );

  return (
    <div
      className="chrono-notes-mini-calendar"
      dir={translator.direction}
      onKeyDown={(event) => {
        if (event.key !== "Escape" || !periodPickerOpen || !shouldHandleCalendarKey(event)) return;
        event.preventDefault();
        event.stopPropagation();
        closePeriodPicker();
      }}
    >
      <div className="chrono-notes-mini-calendar-header">
        <div className="chrono-notes-mini-calendar-navigation">
          <button
            type="button"
            aria-label={messages.previousMonth}
            title={messages.previousMonth}
            disabled={displayMonth.year === 1 && displayMonth.month === 1}
            onClick={() => {
              setPeriodPickerOpen(false);
              showMonth(shiftPickerMonth(displayMonth, -1));
            }}
          >
            <PreviousIcon size={16} aria-hidden="true" />
          </button>
          <button
            ref={periodTrigger}
            type="button"
            className="chrono-notes-mini-calendar-period-trigger"
            aria-label={`${t("calendar.chooseMonth")}: ${formatMonthLabel(
              displayMonth,
              locale,
            )}`}
            aria-expanded={periodPickerOpen}
            aria-controls={periodPickerId}
            onClick={() => setPeriodPickerOpen((open) => !open)}
          >
            <strong aria-live="polite" aria-atomic="true">
              {formatMonthLabel(displayMonth, locale)}
            </strong>
            <ChevronDown size={14} aria-hidden="true" />
          </button>
          <button
            type="button"
            aria-label={messages.nextMonth}
            title={messages.nextMonth}
            disabled={displayMonth.year === 9999 && displayMonth.month === 12}
            onClick={() => {
              setPeriodPickerOpen(false);
              showMonth(shiftPickerMonth(displayMonth, 1));
            }}
          >
            <NextIcon size={16} aria-hidden="true" />
          </button>
        </div>
        <button
          type="button"
          className="chrono-notes-mini-calendar-today"
          onClick={() => void selectDate(today)}
          disabled={isSelecting}
        >
          {messages.today}
        </button>
      </div>
      {periodPickerOpen ? (
        <CalendarPickerLayer
          modalHost={pickerModalHost}
          title={t("calendar.chooseMonth")}
          onClose={closePeriodPicker}
        >
          <div
            id={periodPickerId}
            lang={translator.locale}
            dir={translator.direction}
            className="chrono-notes-mini-calendar-period-picker"
            role="group"
            aria-label={t("calendar.chooseMonth")}
          >
            <div className="chrono-notes-mini-calendar-year-navigation">
              <button
                type="button"
                aria-label={messages.previousYear}
                title={messages.previousYear}
                disabled={displayMonth.year === 1}
                onClick={() => showMonth(shiftPickerYear(displayMonth, -1))}
              >
                <PreviousIcon size={16} aria-hidden="true" />
              </button>
              <strong aria-live="polite" aria-atomic="true">
                {displayMonth.year}
              </strong>
              <button
                type="button"
                aria-label={messages.nextYear}
                title={messages.nextYear}
                disabled={displayMonth.year === 9999}
                onClick={() => showMonth(shiftPickerYear(displayMonth, 1))}
              >
                <NextIcon size={16} aria-hidden="true" />
              </button>
            </div>
            <MiniCalendarMonthGrid displayMonth={displayMonth} labels={monthLabels} translator={translator}
              onSelect={(month) => {
                setPeriodPickerOpen(false);
                showMonth({ year: displayMonth.year, month }, true);
              }}
            />
          </div>
        </CalendarPickerLayer>
      ) : null}
      <div
        className="chrono-notes-mini-calendar-grid"
        role="grid"
        aria-label={formatMonthLabel(displayMonth, locale)}
      >
        <div className="chrono-notes-mini-calendar-row" role="row">
          {weekdayLabels.map((label, index) => (
            <div
              key={`${index}-${label}`}
              role="columnheader"
              className="chrono-notes-mini-calendar-weekday"
            >
              {label}
            </div>
          ))}
        </div>
        {dayRows.map((days) => (
          <div
            className="chrono-notes-mini-calendar-row"
            role="row"
            key={formatLocalDateKey(days[0]!.date)}
          >
            {days.map((day) => {
              const key = formatLocalDateKey(day.date);
              const selected = isSameLocalDate(day.date, initialDate);
              const isToday = isSameLocalDate(day.date, today);
              return (
                <button
                  ref={(element) => {
                    if (element === null) dayButtons.current.delete(key);
                    else dayButtons.current.set(key, element);
                  }}
                  key={key}
                  type="button"
                  role="gridcell"
                  className={[
                    "chrono-notes-mini-calendar-day",
                    day.inCurrentMonth ? "" : "is-outside-month",
                    selected ? "is-selected" : "",
                    isToday ? "is-today" : "",
                  ]
                    .filter(Boolean)
                    .join(" ")}
                  aria-label={key}
                  aria-selected={selected}
                  aria-current={isToday ? "date" : undefined}
                  disabled={isSelecting || !isInteractiveCalendarYear(day.date.year)}
                  tabIndex={isSameLocalDate(day.date, focusedDate) ? 0 : -1}
                  onClick={() => void selectDate(day.date)}
                  onKeyDown={(event) => {
                    if (!shouldHandleCalendarKey(event) || !moveFocus(day.date, event.key)) return;
                    event.preventDefault();
                  }}
                >
                  {day.date.day}
                </button>
              );
            })}
          </div>
        ))}
      </div>
    </div>
  );
}

function MiniCalendarMonthGrid({ displayMonth, labels, translator, onSelect }: Readonly<{
  displayMonth: CalendarMonth;
  labels: readonly string[];
  translator: Translator;
  onSelect: (month: number) => void;
}>) {
  const grid = useRef<HTMLDivElement>(null);
  const [focusedMonth, setFocusedMonth] = useState(displayMonth.month);
  useEffect(() => {
    grid.current?.querySelector<HTMLButtonElement>('[aria-pressed="true"]')?.focus();
  }, [displayMonth.month]);
  return (
    <div ref={grid} className="chrono-notes-mini-calendar-month-grid">
      {labels.map((label, index) => {
        const month = index + 1;
        const selected = month === displayMonth.month;
        return (
          <button key={month} type="button" className={selected ? "is-selected" : undefined}
            aria-label={formatMonthLabel({ year: displayMonth.year, month }, translator.locale)}
            aria-pressed={selected} tabIndex={month === focusedMonth ? 0 : -1}
            onFocus={() => setFocusedMonth(month)}
            onClick={() => onSelect(month)}
            onKeyDown={(event) => {
              if (!shouldHandleCalendarKey(event) || grid.current === null) return;
              const columns = grid.current.ownerDocument.defaultView?.getComputedStyle(grid.current)
                .gridTemplateColumns.split(" ").length ?? 4;
              const target = resolvePeriodGridNavigation(event.key, index, labels.length, columns,
                translator.direction === "rtl");
              if (target === null) return;
              event.preventDefault();
              grid.current.querySelectorAll("button")[target]?.focus();
            }}
          >
            {label}
          </button>
        );
      })}
    </div>
  );
}

function firstDateOfMonth(month: CalendarMonth): LocalDate {
  return Object.freeze({ year: month.year, month: month.month, day: 1 });
}
