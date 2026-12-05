// @vitest-environment happy-dom

import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { parseNoteInterval } from "../../src/core/note/note-interval";
import type { LocalDate } from "../../src/core/periodic/periodic-date";
import type {
  MonthCalendarDay,
  MonthCalendarQuery,
} from "../../src/features/calendar/month-calendar-query";
import { createTranslator } from "../../src/shared/i18n";
import { LongPressGesture } from "../../src/ui/calendar/long-press";
import {
  MonthView,
  type MonthViewProps,
} from "../../src/ui/calendar/month-view";
import { noteStatistics } from "../support/note-statistics";
import { noteEmbeds } from "../support/note-embeds";

const JULY_31 = Object.freeze({ year: 2026, month: 7, day: 31 });
const AUGUST_1 = Object.freeze({ year: 2026, month: 8, day: 1 });
const AUGUST_2 = Object.freeze({ year: 2026, month: 8, day: 2 });

describe("MonthView interactions", () => {
  let container: HTMLDivElement;
  let root: Root;
  let scheduledLongPress: (() => void) | undefined;
  let longPress: LongPressGesture;

  beforeEach(() => {
    setReactActEnvironment(true);
    container = document.createElement("div");
    document.body.append(container);
    root = createRoot(container);
    scheduledLongPress = undefined;
    longPress = new LongPressGesture({
      setTimeout: (callback) => {
        scheduledLongPress = callback;
        return 1;
      },
      clearTimeout: () => {
        scheduledLongPress = undefined;
      },
    });
  });

  afterEach(async () => {
    await act(async () => root.unmount());
    longPress.dispose();
    container.remove();
    setReactActEnvironment(false);
  });

  it.each([
    ["not-configured", "Set up daily notes"],
    ["path-conflict", "Set up daily notes"],
    ["missing", "Create daily note"],
    ["has-body", "Open daily note"],
    ["indexing", "Open or create daily note"],
  ] as const)("offers the selected day's action while the daily note is %s", async (noteState, label) => {
    const onSetupDaily = vi.fn();
    const onOpenPeriodic = vi.fn(async () => undefined);
    const day = { ...monthDay(AUGUST_1, true), noteState };
    await renderView(monthQuery(2026, 8, [day]), AUGUST_1, { onSetupDaily, onOpenPeriodic });
    const action = container.querySelector<HTMLButtonElement>(".chrono-notes-selected-day-details button");
    expect(action?.textContent).toBe(label);
    if (action === null) throw new Error("Expected a selected-day action");
    await dispatch(action, new MouseEvent("click", { bubbles: true }));
    if (noteState === "not-configured" || noteState === "path-conflict") {
      expect(onSetupDaily).toHaveBeenCalledWith(AUGUST_1);
      expect(onOpenPeriodic).not.toHaveBeenCalled();
    } else {
      expect(onSetupDaily).not.toHaveBeenCalled();
      expect(onOpenPeriodic).toHaveBeenCalledWith(AUGUST_1, "daily", "default");
    }
  });

  it("moves across a month through onMoveSelection and restores focus after rerender", async () => {
    const onMoveSelection = vi.fn<(date: LocalDate) => void>();

    await renderView(
      monthQuery(2026, 7, [monthDay(JULY_31, true)]),
      JULY_31,
      { onMoveSelection },
    );
    const source = getDayButton("31");
    source.focus();

    await dispatch(
      source,
      new KeyboardEvent("keydown", {
        key: "ArrowRight",
        bubbles: true,
        cancelable: true,
      }),
    );

    expect(onMoveSelection).toHaveBeenCalledOnce();
    expect(onMoveSelection).toHaveBeenCalledWith(AUGUST_1);

    await renderView(
      monthQuery(2026, 8, [monthDay(AUGUST_1, true)]),
      AUGUST_1,
      { onMoveSelection },
    );

    expect(document.activeElement).toBe(getDayButton("1"));
  });

  it("leaves host shortcuts available on dates and week numbers", async () => {
    const onMoveSelection = vi.fn<(date: LocalDate) => void>();
    await renderView(monthQuery(2026, 8, [
      monthDay(AUGUST_1, true),
      monthDay(AUGUST_2, true),
    ]), AUGUST_1, { onMoveSelection });
    const week = container.querySelector<HTMLButtonElement>(".chrono-notes-week-number-button");
    if (week === null) throw new Error("Expected week number button");

    for (const target of [getDayButton("1"), week]) {
      target.focus();
      for (const state of [{ altKey: true }, { ctrlKey: true }, { metaKey: true }, { isComposing: true }]) {
        const shortcut = new KeyboardEvent("keydown", {
          key: "ArrowRight",
          bubbles: true,
          cancelable: true,
          ...state,
        });
        await dispatch(target, shortcut);
        expect(shortcut.defaultPrevented).toBe(false);
        expect(document.activeElement).toBe(target);
      }
    }
    expect(onMoveSelection).not.toHaveBeenCalled();
  });

  it("keeps one visible date tab stop for period and cross-query selections", async () => {
    const query = monthQuery(2026, 8, [
      monthDay(JULY_31, false),
      monthDay(AUGUST_1, true),
    ]);

    await renderView(query, JULY_31, {
      selection: { kind: "week", date: JULY_31 },
    });
    expect(getDateTabStops()).toEqual([getDayButton("31")]);

    await renderView(query, JULY_31, {
      selection: { kind: "month", date: JULY_31 },
      heatmapEnabled: true,
    });
    expect(getDateTabStops()).toEqual([getDayButton("1")]);

    await renderView(query, { year: 2027, month: 1, day: 1 }, {
      selection: {
        kind: "day",
        date: { year: 2027, month: 1, day: 1 },
      },
    });
    expect(getDateTabStops()).toEqual([getDayButton("1")]);
  });

  it("keeps padding dates outside the interactive year range disabled and out of the tab order", async () => {
    const before = { year: 0, month: 12, day: 31 };
    const first = { year: 1, month: 1, day: 1 };
    await renderView(monthQuery(1, 1, [monthDay(before, false), monthDay(first, true)]), before);
    expect(getDayButton("31").disabled).toBe(true);
    expect(getDateTabStops()).toEqual([getDayButton("1")]);
  });

  it("references hidden accessible text without exposing a host tooltip label", async () => {
    const previewableDay = Object.freeze({
      ...monthDay(AUGUST_1, true),
      notePath: "Daily/2026-08-01.md",
      noteState: "has-body" as const,
      preview: "Body",
    });

    await renderView(monthQuery(2026, 8, [previewableDay]), AUGUST_1);
    const day = getDayButton("1");
    const accessibleLabelId = day.getAttribute("aria-labelledby");

    expect(day.getAttribute("aria-label")).toBeNull();
    expect(accessibleLabelId).toBeTruthy();
    expect(document.getElementById(accessibleLabelId ?? "")?.textContent)
      .toContain("2026-08-01");
    expect(day.getAttribute("title")).toBeNull();

  });

  it.each([["en", "ArrowRight", "ArrowLeft"], ["ar", "ArrowLeft", "ArrowRight"]] as const)(
    "moves inward from a %s week number into its first enabled date",
    async (locale, inward, outward) => {
      const onMoveSelection = vi.fn<(date: LocalDate) => void>();
      const onOpenPeriodic = vi.fn<MonthViewProps["onOpenPeriodic"]>(async () => undefined);
      const translator = createTranslator(locale, locale);
      const augustQuery = monthQuery(2026, 8, [
        monthDay(JULY_31, false),
        monthDay(AUGUST_1, true),
      ]);
      await renderView(augustQuery, JULY_31, {
        selection: { kind: "week", date: JULY_31 },
        onMoveSelection,
        onOpenPeriodic,
        translator,
      });
      const weekNumber = container.querySelector<HTMLButtonElement>(
        ".chrono-notes-week-number-button",
      );
      if (weekNumber === null) throw new Error("Expected week number button");
      weekNumber.focus();

      const outwardEvent = new KeyboardEvent("keydown", { key: outward, bubbles: true, cancelable: true });
      await dispatch(weekNumber, outwardEvent);
      expect(outwardEvent.defaultPrevented).toBe(false);
      expect(onMoveSelection).not.toHaveBeenCalled();

      await dispatch(weekNumber, new KeyboardEvent("keydown", {
        key: inward,
        bubbles: true,
        cancelable: true,
      }));

      expect(onMoveSelection).toHaveBeenCalledWith(JULY_31);
      expect(onOpenPeriodic).not.toHaveBeenCalled();

      await renderView(
        monthQuery(2026, 7, [monthDay(JULY_31, true)]),
        JULY_31,
        { onMoveSelection, translator },
      );
      expect(document.activeElement).toBe(getDayButton("31"));
    },
  );

  it.each([["en", "ArrowRight"], ["ar", "ArrowLeft"]] as const)(
    "skips disabled heatmap dates when entering from a %s week number",
    async (locale, inward) => {
      const onMoveSelection = vi.fn<(date: LocalDate) => void>();
      const translator = createTranslator(locale, locale);
      const query = monthQuery(2026, 8, [
        monthDay(JULY_31, false),
        monthDay(AUGUST_1, true),
      ]);
      await renderView(query, JULY_31, {
        selection: { kind: "week", date: JULY_31 },
        heatmapEnabled: true,
        onMoveSelection,
        translator,
      });
      const weekNumber = container.querySelector<HTMLButtonElement>(
        ".chrono-notes-week-number-button",
      );
      if (weekNumber === null) throw new Error("Expected week number button");

      await dispatch(weekNumber, new KeyboardEvent("keydown", {
        key: inward,
        bubbles: true,
        cancelable: true,
      }));
      expect(onMoveSelection).toHaveBeenCalledWith(AUGUST_1);

      await renderView(query, AUGUST_1, {
        heatmapEnabled: true,
        onMoveSelection,
        translator,
      });
      expect(document.activeElement).toBe(getDayButton("1"));
    },
  );

  it("consumes the long-press click before a pending range-drag click", async () => {
    const onSelect = vi.fn<MonthViewProps["onSelect"]>();
    const onCreateRange = vi.fn<MonthViewProps["onCreateRange"]>();
    const onOpenPeriodic = vi.fn<MonthViewProps["onOpenPeriodic"]>(
      async () => undefined,
    );
    await renderView(
      monthQuery(2026, 8, [
        monthDay(AUGUST_1, true),
        monthDay(AUGUST_2, true),
      ]),
      AUGUST_1,
      { onSelect, onCreateRange, onOpenPeriodic },
    );
    const first = getDayButton("1");
    const second = getDayButton("2");

    await startAndCompleteRange(first, second);
    expect(onCreateRange).toHaveBeenCalledOnce();
    expect(onSelect).toHaveBeenCalledOnce();

    await dispatch(
      second,
      new Event("touchstart", { bubbles: true, cancelable: true }),
    );
    expect(scheduledLongPress).toBeTypeOf("function");
    await act(async () => scheduledLongPress?.());
    expect(onOpenPeriodic).not.toHaveBeenCalled();
    await dispatch(
      second,
      new Event("touchend", { bubbles: true, cancelable: true }),
    );
    expect(scheduledLongPress).toBeTypeOf("function");
    await act(async () => scheduledLongPress?.());
    expect(onOpenPeriodic).toHaveBeenCalledWith(
      AUGUST_2,
      "daily",
      "default",
    );

    await dispatch(second, clickEvent());
    expect(onSelect).toHaveBeenCalledOnce();

    await dispatch(second, clickEvent());
    expect(onSelect).toHaveBeenCalledOnce();

    await dispatch(second, clickEvent());
    expect(onSelect).toHaveBeenCalledTimes(2);
    expect(onSelect).toHaveBeenLastCalledWith("day", AUGUST_2);
  });

  it("lets Android contextmenu win over long press without changing desktop actions", async () => {
    const onSelect = vi.fn<MonthViewProps["onSelect"]>();
    const onOpenPeriodic = vi.fn<MonthViewProps["onOpenPeriodic"]>(
      async () => undefined,
    );
    const onOpenDateContextMenu =
      vi.fn<MonthViewProps["onOpenDateContextMenu"]>();
    await renderView(
      monthQuery(2026, 8, [monthDay(AUGUST_1, true)]),
      AUGUST_1,
      { onSelect, onOpenPeriodic, onOpenDateContextMenu },
    );
    const day = getDayButton("1");

    await dispatch(
      day,
      new Event("touchstart", { bubbles: true, cancelable: true }),
    );
    await act(async () => scheduledLongPress?.());
    expect(onOpenPeriodic).not.toHaveBeenCalled();

    await dispatch(day, new MouseEvent("contextmenu", {
      bubbles: true,
      cancelable: true,
    }));
    await dispatch(
      day,
      new Event("touchend", { bubbles: true, cancelable: true }),
    );
    await dispatch(day, clickEvent());

    expect(onOpenDateContextMenu).toHaveBeenCalledOnce();
    expect(onSelect).toHaveBeenCalledOnce();
    expect(onSelect).toHaveBeenCalledWith("day", AUGUST_1);
    expect(onOpenPeriodic).not.toHaveBeenCalled();

    await dispatch(day, new MouseEvent("dblclick", {
      bubbles: true,
      cancelable: true,
    }));
    await dispatch(day, new MouseEvent("contextmenu", {
      bubbles: true,
      cancelable: true,
    }));

    expect(onOpenPeriodic).toHaveBeenCalledOnce();
    expect(onOpenPeriodic).toHaveBeenCalledWith(
      AUGUST_1,
      "daily",
      "default",
    );
    expect(onOpenDateContextMenu).toHaveBeenCalledTimes(2);
  });

  it("cancels a range drag when the window loses focus before mouseup", async () => {
    const onCreateRange = vi.fn<MonthViewProps["onCreateRange"]>();
    await renderView(monthQuery(2026, 8, [
      monthDay(AUGUST_1, true), monthDay(AUGUST_2, true),
    ]), AUGUST_1, { onCreateRange });
    const first = getDayButton("1");
    const second = getDayButton("2");
    await dispatch(first, mouseEvent("mousedown", { button: 0, buttons: 1 }));
    await dispatch(second, mouseEvent("mouseover", { button: 0, buttons: 1 }));
    await act(async () => { window.dispatchEvent(new Event("blur")); });
    await dispatch(second, mouseEvent("mouseup", { button: 0, buttons: 0 }));
    expect(onCreateRange).not.toHaveBeenCalled();
    await startAndCompleteRange(first, second);
    expect(onCreateRange).toHaveBeenCalledOnce();
  });

  it("submits a range once when the cell mouseup also reaches window", async () => {
    const onSelect = vi.fn<MonthViewProps["onSelect"]>();
    const onCreateRange = vi.fn<MonthViewProps["onCreateRange"]>();
    const dismissPreview = vi.fn();
    await renderView(
      monthQuery(2026, 8, [
        monthDay(AUGUST_1, true),
        monthDay(AUGUST_2, true),
      ]),
      AUGUST_1,
      {
        onSelect,
        onCreateRange,
        preview: previewController({ dismiss: dismissPreview }),
      },
    );

    await startAndCompleteRange(getDayButton("1"), getDayButton("2"));

    expect(onCreateRange).toHaveBeenCalledOnce();
    expect(onCreateRange).toHaveBeenCalledWith(AUGUST_1, AUGUST_2);
    expect(onSelect).toHaveBeenCalledOnce();
    expect(onSelect).toHaveBeenCalledWith("day", AUGUST_2);
    expect(dismissPreview).toHaveBeenCalled();
  });

  it("omits interval lanes while preserving heatmap date interaction", async () => {
    const base = monthQuery(2026, 8, [
      monthDay(JULY_31, false),
      monthDay(AUGUST_1, true),
    ]);
    const week = base.weeks[0];
    if (week === undefined) throw new Error("Expected a heatmap fixture week");
    const hiddenInterval = parseNoteInterval({
      start: "2026-08-01",
      end: "2026-08-02",
    }).value;
    if (hiddenInterval === null) throw new Error("Expected a valid hidden interval");
    const query: MonthCalendarQuery = Object.freeze({
      ...base,
      weeks: Object.freeze([
        Object.freeze({
          ...week,
          intervals: Object.freeze({
            items: Object.freeze([]),
            visibleLaneCount: 0,
            hiddenCount: 1,
            hiddenItems: Object.freeze([{
              path: "Ranges/hidden.md",
              title: "Hidden range",
              recognition: hiddenInterval.recognition,
              start: hiddenInterval.start,
              end: hiddenInterval.end,
              dayCount: hiddenInterval.dayCount,
              statistics: noteStatistics(),
            }]),
            totalCount: 1,
          }),
        }),
      ]),
    });

    await renderView(query, AUGUST_1, { heatmapEnabled: true });

    expect(container.querySelector(".chrono-notes-month-interval-strip"))
      .toBeNull();
    expect(container.querySelector(".chrono-notes-month-interval-more"))
      .toBeNull();
    expect(getDayButton("1").classList.contains("is-heatmap")).toBe(true);
    expect(getDayButton("1").getAttribute("aria-selected")).toBe("true");
    const outside = container.querySelector<HTMLButtonElement>(
      ".chrono-notes-day.is-outside",
    );
    expect(outside?.disabled).toBe(true);
    expect(outside?.getAttribute("aria-hidden")).toBe("true");
  });

  it("clears linked interval interaction across heatmap toggles", async () => {
    const base = monthQuery(2026, 8, [monthDay(AUGUST_1, true)]);
    const week = base.weeks[0];
    const interval = parseNoteInterval({
      start: "2026-08-01",
      end: "2026-08-02",
    }).value;
    if (week === undefined || interval === null) {
      throw new Error("Expected a visible interval fixture");
    }
    const query: MonthCalendarQuery = Object.freeze({
      ...base,
      weeks: Object.freeze([Object.freeze({
        ...week,
        intervals: Object.freeze({
          items: Object.freeze([Object.freeze({
            path: "Ranges/visible.md",
            title: "Visible range",
            recognition: interval.recognition,
            start: interval.start,
            end: interval.end,
            dayCount: interval.dayCount,
            statistics: noteStatistics(),
            lane: 0,
            colorIndex: 0,
            startColumn: 0,
            endColumn: 1,
            startsBeforeWeek: false,
            endsAfterWeek: false,
          })]),
          visibleLaneCount: 1,
          hiddenCount: 0,
          hiddenItems: Object.freeze([]),
          totalCount: 1,
        }),
      })]),
    });

    await renderView(query, AUGUST_1);
    const intervalButton = container.querySelector<HTMLButtonElement>(
      ".chrono-notes-month-interval-item",
    );
    if (intervalButton === null) throw new Error("Expected an interval button");
    await dispatch(
      intervalButton,
      new MouseEvent("mouseover", { bubbles: true }),
    );
    await act(async () => intervalButton.focus());
    expect(intervalButton.dataset.relatedActive).toBe("true");

    await renderView(query, AUGUST_1, { heatmapEnabled: true });
    expect(container.querySelector(".chrono-notes-month-interval-strip"))
      .toBeNull();

    await renderView(query, AUGUST_1);
    expect(container.querySelector<HTMLButtonElement>(
      ".chrono-notes-month-interval-item",
    )?.dataset.relatedActive).toBe("false");
  });

  async function renderView(
    query: MonthCalendarQuery,
    selected: LocalDate,
    overrides: Partial<MonthViewProps> = {},
  ): Promise<void> {
    const props: MonthViewProps = {
      query,
      translator: createTranslator("en", "en-US"),
      today: Object.freeze({ year: 2026, month: 7, day: 20 }),
      weekdayLabels: Object.freeze(["M", "T", "W", "T", "F", "S", "S"]),
      selection: Object.freeze({ kind: "day", date: selected }),
      weekStartDay: "monday",
      heatmapEnabled: false,
      showNoteIndicators: true,
      showTaskProgress: true,
      rangeCreationConfigured: true,
      longPress,
      preview: previewController(),
      onSelect: () => undefined,
      onMoveSelection: () => undefined,
      onOpenPeriodic: async () => undefined,
      onSetupDaily: () => undefined,
      onOpenPath: async () => undefined,
      onCreateRange: () => undefined,
      onOpenDateContextMenu: () => undefined,
      ...overrides,
    };
    await act(async () => root.render(createElement(MonthView, props)));
  }

  function getDayButton(label: string): HTMLButtonElement {
    const button = [...container.querySelectorAll<HTMLButtonElement>(
      ".chrono-notes-day",
    )].find(
      (candidate) =>
        candidate.querySelector(".chrono-notes-day-number")?.textContent ===
        label,
    );
    if (button === undefined) throw new Error(`Day ${label} was not rendered`);
    return button;
  }

  function getDateTabStops(): HTMLButtonElement[] {
    return [...container.querySelectorAll<HTMLButtonElement>(
      '.chrono-notes-day:not(:disabled)[tabindex="0"]',
    )];
  }

  async function startAndCompleteRange(
    first: HTMLButtonElement,
    second: HTMLButtonElement,
  ): Promise<void> {
    await dispatch(first, mouseEvent("mousedown", { button: 0, buttons: 1 }));
    await dispatch(second, mouseEvent("mouseover", { button: 0, buttons: 1 }));
    await dispatch(second, mouseEvent("mouseup", { button: 0, buttons: 0 }));
  }
});

function monthQuery(
  year: number,
  month: number,
  days: readonly MonthCalendarDay[],
): MonthCalendarQuery {
  const weekStart = days[0]?.date;
  if (weekStart === undefined) throw new Error("Month fixture needs one day");
  return Object.freeze({
    year,
    month,
    noteSnapshotVersion: 1,
    icsSnapshotVersion: 1,
    weeks: Object.freeze([
      Object.freeze({
        weekStart,
        weekNumber: 31,
        weekYear: year,
        weeklyNote: Object.freeze({
          date: weekStart,
          notePath: null,
          noteState: "not-configured",
          preview: null,
          embeds: noteEmbeds(),
          statistics: noteStatistics(),
        }),
        days: Object.freeze(days),
        intervals: Object.freeze({
          items: Object.freeze([]),
          visibleLaneCount: 0,
          hiddenCount: 0,
          hiddenItems: Object.freeze([]),
          totalCount: 0,
        }),
      }),
    ]),
  });
}

function monthDay(date: LocalDate, inCurrentMonth: boolean): MonthCalendarDay {
  return Object.freeze({
    date,
    notePath: null,
    noteState: "missing",
    preview: null,
    embeds: noteEmbeds(),
    statistics: noteStatistics(),
    calendarExtensions: Object.freeze([]),
    calendarEvents: Object.freeze([]),
    holidays: Object.freeze([]),
    regionalDays: [],
    workday: null,
    regionalMarker: null,
    icsEvents: Object.freeze([]),
    heatmap: null,
    inCurrentMonth,
  });
}

function previewController(
  overrides: Partial<MonthViewProps["preview"]> = {},
): MonthViewProps["preview"] {
  return Object.freeze({
    activeKey: null,
    id: "month-preview",
    schedule: () => undefined,
    dismiss: () => undefined,
    suppressFor: () => undefined,
    ...overrides,
  });
}

function mouseEvent(
  type: string,
  init: Pick<MouseEventInit, "button" | "buttons">,
): MouseEvent {
  return new MouseEvent(type, {
    ...init,
    bubbles: true,
    cancelable: true,
  });
}

function clickEvent(): MouseEvent {
  return mouseEvent("click", { button: 0, buttons: 0 });
}

async function dispatch(target: EventTarget, event: Event): Promise<void> {
  await act(async () => {
    target.dispatchEvent(event);
  });
}

function setReactActEnvironment(enabled: boolean): void {
  (globalThis as typeof globalThis & {
    IS_REACT_ACT_ENVIRONMENT: boolean;
  }).IS_REACT_ACT_ENVIRONMENT = enabled;
}
