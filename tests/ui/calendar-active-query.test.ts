// @vitest-environment happy-dom

import { act, createElement } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { MonthCalendarQuery } from "../../src/features/calendar/month-calendar-query";

const selectors = vi.hoisted(() => ({
  month: vi.fn((target: Readonly<{ year: number; month: number }>): MonthCalendarQuery => ({
    year: target.year,
    month: target.month,
    noteSnapshotVersion: 1,
    icsSnapshotVersion: 1,
    weeks: [],
  })),
  week: vi.fn((_target: Readonly<{
    year: number;
    month: number;
    day: number;
  }>) => ({
    noteSnapshotVersion: 1,
    noteReadiness: "ready" as const,
    icsSnapshotVersion: 1,
    weekStart: { year: 2026, month: 7, day: 13 },
    weekEnd: { year: 2026, month: 7, day: 19 },
    weekNumber: 29,
    weekYear: 2026,
    days: [],
    weeklyNote: {
      date: { year: 2026, month: 7, day: 13 },
      notePath: null,
      noteState: "not-configured",
      preview: null,
      embeds: {
        imageCount: 0,
        pdfCount: 0,
        audioCount: 0,
        videoCount: 0,
        noteCount: 0,
        otherCount: 0,
      },
      statistics: {
        wordCount: 0,
        linkCount: 0,
        tagCount: 0,
        taskTotal: 0,
        taskCompleted: 0,
        taskCompletionRate: 0,
      },
    },
    tasks: [],
    rangeNotesVisible: false,
    rangeCreationConfigured: false,
    intervals: {
      items: [],
      visibleLaneCount: 0,
      hiddenCount: 0,
      totalCount: 0,
    },
  })),
  year: vi.fn((year: number) => ({
    year,
    noteSnapshotVersion: 1,
    quarters: [],
  })),
}));

const preview = vi.hoisted(() => ({
  dismiss: vi.fn(),
  hide: vi.fn(),
  schedule: vi.fn(),
  suppress: vi.fn(),
}));

vi.mock("../../src/features/calendar/month-calendar-query", async (importOriginal) => ({
  ...await importOriginal<typeof import("../../src/features/calendar/month-calendar-query")>(),
  selectMonthCalendar: selectors.month,
}));
vi.mock("../../src/features/calendar/week-calendar-query", async (importOriginal) => ({
  ...await importOriginal<typeof import("../../src/features/calendar/week-calendar-query")>(),
  selectWeekCalendar: selectors.week,
}));
vi.mock("../../src/features/calendar/year-calendar-query", async (importOriginal) => ({
  ...await importOriginal<typeof import("../../src/features/calendar/year-calendar-query")>(),
  selectYearCalendarOverview: selectors.year,
  selectYearCalendarHeatmap: selectors.year,
}));
const clock = vi.hoisted(() => ({ today: { year: 2026, month: 1, day: 3 } }));
vi.mock("../../src/ui/use-local-today", () => ({ useLocalToday: () => clock.today }));
vi.mock("../../src/shared/local-date-clock", () => ({
  getCurrentLocalDate: () => Object.freeze({ year: 2026, month: 1, day: 3 }),
}));
vi.mock("../../src/ui/calendar/use-calendar-preview", () => ({
  useCalendarPreview: () => ({
    activePreview: null,
    activePreviewKey: null,
    previewId: "calendar-preview-test",
    schedulePreview: preview.schedule,
    dismissPreview: preview.dismiss,
    hidePreviewWithoutCancelling: preview.hide,
    suppressPreviewFor: preview.suppress,
  }),
}));

import type { IcsEventIndex } from "../../src/features/calendar/ics-event-index";
import type { NoteIndex } from "../../src/features/notes/note-index";
import { createTranslator } from "../../src/shared/i18n";
import {
  CalendarApp,
  type CalendarAppProps,
} from "../../src/ui/calendar/calendar-app";
import { LongPressGesture } from "../../src/ui/calendar/long-press";
import { createDefaultSettings } from "../../src/shared/settings";
import { noteStatistics } from "../support/note-statistics";
import { noteEmbeds } from "../support/note-embeds";
import {
  createNoteIndexSnapshot,
  createParsedNoteIndexSnapshot,
} from "../support/note-index-snapshot";

const noteSnapshot = createNoteIndexSnapshot({}, 1);
const icsSnapshot = Object.freeze({
  version: 1,
  contentVersion: 1,
  state: "disabled" as const,
  enabled: false,
  totalSources: 0,
  loadedSources: 0,
  eventCount: 0,
  skippedRecurring: 0,
  skippedInvalid: 0,
  truncatedEvents: 0,
  refreshedAt: null,
  sourceStatuses: Object.freeze([]),
  errors: Object.freeze([]),
  eventsByDate: Object.freeze({}),
});

describe("CalendarApp active query", () => {
  beforeEach(() => {
    clock.today = { year: 2026, month: 1, day: 3 };
    selectors.month.mockClear();
    selectors.week.mockClear();
    selectors.year.mockClear();
    preview.dismiss.mockClear();
    preview.hide.mockClear();
    preview.schedule.mockClear();
    preview.suppress.mockClear();
  });

  afterEach(() => {
    document.body.replaceChildren();
  });

  it.each(["jump", "sync"] as const)(
    "ignores out-of-range %s requests and keeps the year picker recoverable",
    async (mode) => {
      const container = document.createElement("div");
      document.body.append(container);
      const root = createRoot(container);
      const props = createProps(() => () => undefined, () => () => undefined);
      try {
        await act(async () => root.render(createElement(CalendarApp, props)));
        for (const year of [0, 10000]) {
          await act(async () => root.render(createElement(CalendarApp, {
            ...props, navigationRequest: {
              date: { year, month: 1, day: 1 }, noteType: "daily", mode, revision: year + 1,
            },
          })));
          const trigger = container.querySelector<HTMLButtonElement>(".chrono-notes-calendar-picker-trigger");
          expect(trigger?.textContent).toBe("2026");
          await act(async () => trigger?.click());
          expect(container.querySelectorAll(".chrono-notes-year-picker-grid button")).toHaveLength(20);
          await act(async () => trigger?.click());
        }
      } finally {
        await act(async () => root.unmount());
      }
    },
  );

  it.each(["jump", "sync"] as const)(
    "keeps a boundary decade file anchor while selecting supported dates for %s",
    async (mode) => {
      const container = document.createElement("div");
      document.body.append(container);
      const root = createRoot(container);
      const props = createProps(() => () => undefined, () => () => undefined);
      const open = vi.fn(async () => undefined);
      Object.assign(props.getSettings().periodicNotes.decadal, {
        enabled: true, pattern: "[Decades]/DEC[s]",
      });
      try {
        await act(async () => root.render(createElement(CalendarApp, {
          ...props, onOpenPeriodic: open, navigationRequest: {
            date: { year: 0, month: 1, day: 1 }, noteType: "decadal", mode, revision: 1,
          },
        })));
        expect(container.querySelector(".chrono-notes-calendar-picker-trigger")?.textContent).toBe("C1 · 1–100");
        const decade = container.querySelector<HTMLButtonElement>('[data-period-kind="decade"][data-period-year="0"]');
        expect(decade?.getAttribute("aria-pressed")).toBe("true");
        await act(async () => decade?.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true })));
        expect(open).toHaveBeenCalledWith({ year: 0, month: 1, day: 1 }, "decadal", "default");
        const views = container.querySelectorAll<HTMLButtonElement>(".chrono-notes-view-mode button");
        await act(async () => views[1]?.click());
        const trigger = container.querySelector<HTMLButtonElement>(".chrono-notes-calendar-picker-trigger");
        expect(trigger?.textContent).toBe("1");
        await act(async () => trigger?.click());
        expect(container.querySelector(".chrono-notes-year-picker-grid")).not.toBeNull();
      } finally {
        await act(async () => root.unmount());
      }
    },
  );

  it.each(["sunday", "monday"] as const)(
    "synchronizes a Sunday-based weekly note across the year-zero boundary in a %s-first display",
    async (displayStart) => {
      const container = document.createElement("div");
      document.body.append(container);
      const root = createRoot(container);
      const props = createProps(() => () => undefined, () => () => undefined);
      const settings = props.getSettings();
      settings.weekStartDay = displayStart;
      settings.periodicNotes.weekly.weekStartDay = "sunday";
      try {
        await act(async () => root.render(createElement(CalendarApp, {
          ...props, navigationRequest: {
            date: { year: 0, month: 12, day: 31 }, noteType: "weekly", mode: "sync", revision: 1,
          },
        })));
        const trigger = container.querySelector<HTMLButtonElement>(".chrono-notes-calendar-picker-trigger");
        expect(trigger?.textContent).toBe("1");
        await act(async () => trigger?.click());
        expect(container.querySelector(".chrono-notes-year-picker-grid")).not.toBeNull();
      } finally {
        await act(async () => root.unmount());
      }
    },
  );

  it.each([
    [{ year: 1, month: 1, day: 1 }, -1],
    [{ year: 9999, month: 12, day: 31 }, 1],
  ] as const)("keeps week navigation within interactive years %#", async (date, direction) => {
    const container = document.createElement("div");
    document.body.append(container);
    const root = createRoot(container);
    const props = createProps(() => () => undefined, () => () => undefined);
    try {
      await act(async () => root.render(createElement(CalendarApp, {
        ...props, navigationRequest: { date, noteType: "daily", mode: "jump", revision: 1 },
      })));
      let trigger = container.querySelector<HTMLButtonElement>(".chrono-notes-calendar-picker-trigger");
      expect(trigger?.textContent).toBe(String(date.year));
      await act(async () => trigger?.click());
      expect(container.querySelector(".chrono-notes-year-picker-grid")).not.toBeNull();
      await act(async () => trigger?.click());
      const views = container.querySelectorAll<HTMLButtonElement>(".chrono-notes-view-mode button");
      await act(async () => views[0]?.click());
      const navigation = container.querySelectorAll<HTMLButtonElement>(".chrono-notes-calendar-navigation > button");
      await act(async () => navigation[direction < 0 ? 0 : 1]?.click());
      await act(async () => views[1]?.click());
      trigger = container.querySelector<HTMLButtonElement>(".chrono-notes-calendar-picker-trigger");
      expect(trigger?.textContent).toBe(String(date.year));
      await act(async () => trigger?.click());
      expect(container.querySelector(".chrono-notes-year-picker-grid")).not.toBeNull();
    } finally {
      await act(async () => root.unmount());
    }
  });

  it("selects and caches only the query for the active view", async () => {
    const noteUnsubscribe = vi.fn();
    const icsUnsubscribe = vi.fn();
    const noteSubscribe = vi.fn(() => noteUnsubscribe);
    const icsSubscribe = vi.fn(() => icsUnsubscribe);
    const props = createProps(noteSubscribe, icsSubscribe);
    const container = document.createElement("div");
    document.body.append(container);
    const root = createRoot(container);

    await act(async () => {
      root.render(createElement(CalendarApp, props));
    });

    expect(selectors.month).toHaveBeenCalledOnce();
    expect(selectors.week).not.toHaveBeenCalled();
    expect(selectors.year).not.toHaveBeenCalled();

    await act(async () => {
      root.render(createElement(CalendarApp, props));
    });
    expect(selectors.month).toHaveBeenCalledOnce();

    const viewButtons = container.querySelectorAll<HTMLButtonElement>(
      ".chrono-notes-view-mode button",
    );
    await act(async () => {
      viewButtons[0]?.click();
    });
    expect(selectors.month).toHaveBeenCalledOnce();
    expect(selectors.week).toHaveBeenCalledOnce();
    expect(selectors.year).not.toHaveBeenCalled();
    expect(container.querySelector(".chrono-notes-week-view")).not.toBeNull();

    await act(async () => {
      viewButtons[2]?.click();
    });
    expect(selectors.month).toHaveBeenCalledOnce();
    expect(selectors.week).toHaveBeenCalledOnce();
    expect(selectors.year).toHaveBeenCalledOnce();
    expect(container.querySelector(".chrono-notes-year-view")).not.toBeNull();

    await act(async () => {
      viewButtons[1]?.click();
    });
    expect(selectors.month).toHaveBeenCalledTimes(2);
    expect(selectors.week).toHaveBeenCalledOnce();
    expect(selectors.year).toHaveBeenCalledOnce();
    expect(container.querySelector(".chrono-notes-month-grid")).not.toBeNull();
    expect(noteSubscribe).toHaveBeenCalledTimes(4);
    expect(icsSubscribe).toHaveBeenCalledTimes(3);
    expect(noteUnsubscribe).toHaveBeenCalledTimes(3);
    expect(icsUnsubscribe).toHaveBeenCalledTimes(2);

    await act(async () => {
      root.unmount();
    });
    expect(noteUnsubscribe).toHaveBeenCalledTimes(4);
    expect(icsUnsubscribe).toHaveBeenCalledTimes(3);
  });

  it("labels the calendar without exposing a host tooltip trigger", async () => {
    const props = createProps(() => () => undefined, () => () => undefined);
    const container = document.createElement("div");
    document.body.append(container);
    const root = createRoot(container);

    await act(async () => {
      root.render(createElement(CalendarApp, props));
    });

    const calendar = container.querySelector(".chrono-notes-calendar");
    const labelId = calendar?.getAttribute("aria-labelledby");
    expect(calendar?.getAttribute("role")).toBe("region");
    expect(calendar?.getAttribute("aria-label")).toBeNull();
    expect(labelId).toBe("calendar-preview-test-calendar-label");
    expect(document.getElementById(labelId ?? "")?.textContent)
      .toBe("Chrono Notes");

    await act(async () => root.unmount());
  });

  it("uses the configured Sunday boundary for the current week number", async () => {
    selectors.month.mockReturnValueOnce({
      year: 2026,
      month: 1,
      noteSnapshotVersion: 1,
      icsSnapshotVersion: 1,
      weeks: [{
        weekStart: { year: 2025, month: 12, day: 28 },
        weekNumber: 1,
        weekYear: 2026,
        weeklyNote: {
          date: { year: 2025, month: 12, day: 28 },
          notePath: null,
          noteState: "not-configured",
          preview: null,
          embeds: noteEmbeds(),
          statistics: noteStatistics(),
        },
        days: [],
        intervals: {
          items: [],
          visibleLaneCount: 0,
          hiddenCount: 0,
          hiddenItems: [],
          totalCount: 0,
        },
      }],
    });
    const settings = {
      ...createDefaultSettings(),
      weekStartDay: "sunday" as const,
    };
    const baseProps = createProps(() => () => undefined, () => () => undefined);
    const container = document.createElement("div");
    document.body.append(container);
    const root = createRoot(container);

    await act(async () => {
      root.render(createElement(CalendarApp, {
        ...baseProps,
        getSettings: () => settings,
      }));
    });

    const weekNumber = container.querySelector(".chrono-notes-week-number-button");
    expect(weekNumber?.classList.contains("is-current-period")).toBe(true);
    expect(weekNumber?.getAttribute("aria-current")).toBe("true");

    await act(async () => {
      root.unmount();
    });
  });

  it.each(["monday", "sunday"] as const)(
    "reuses the %s-first week across year-end selections and refreshes on week or today changes",
    async (weekStartDay) => {
      const props = createProps(() => () => undefined, () => () => undefined);
      props.getSettings().weekStartDay = weekStartDay;
      const container = document.createElement("div");
      document.body.append(container);
      const root = createRoot(container);
      const sync = (year: number, month: number, day: number, revision: number) =>
        act(async () => root.render(createElement(CalendarApp, {
          ...props, navigationRequest: {
            date: { year, month, day }, revision, noteType: "daily", mode: "sync",
          },
        })));
      try {
        await act(async () => root.render(createElement(CalendarApp, props)));
        await act(async () => container.querySelector<HTMLButtonElement>(".chrono-notes-view-mode button")?.click());
        expect(selectors.week).toHaveBeenCalledOnce();
        await sync(2025, 12, 31, 1);
        await sync(2026, 1, 1, 2);
        expect(selectors.week).toHaveBeenCalledOnce();

        const firstDay = weekStartDay === "monday" ? 5 : 4;
        await sync(2026, 1, firstDay, 3);
        expect(selectors.week).toHaveBeenCalledTimes(2);
        expect(selectors.week.mock.calls.at(-1)?.[0]).toEqual({ year: 2026, month: 1, day: firstDay });
        clock.today = { year: 2026, month: 1, day: 4 };
        await sync(2026, 1, firstDay, 4);
        expect(selectors.week).toHaveBeenCalledTimes(3);
      } finally {
        await act(async () => root.unmount());
      }
    },
  );

  it("selects weeks from the week picker without leaving the week view", async () => {
    const props = createProps(() => () => undefined, () => () => undefined);
    const container = document.createElement("div");
    document.body.append(container);
    const root = createRoot(container);

    await act(async () => {
      root.render(createElement(CalendarApp, props));
    });
    const viewButtons = container.querySelectorAll<HTMLButtonElement>(
      ".chrono-notes-view-mode button",
    );
    await act(async () => viewButtons[0]?.click());

    const triggers = container.querySelectorAll<HTMLButtonElement>(
      ".chrono-notes-calendar-period-anchor > .chrono-notes-calendar-picker-trigger",
    );
    expect(triggers).toHaveLength(2);
    await act(async () => triggers[1]?.click());
    expect(container.querySelector(".chrono-notes-week-picker")).not.toBeNull();

    const secondWeek = container.querySelector<HTMLButtonElement>(
      '[data-week-index="1"]',
    );
    await act(async () => secondWeek?.click());

    expect(selectors.week.mock.calls.at(-1)?.[0]).toEqual({
      year: 2026,
      month: 1,
      day: 5,
    });
    expect(container.querySelector(".chrono-notes-week-view")).not.toBeNull();
    expect(container.querySelector(".chrono-notes-week-picker")).toBeNull();

    await act(async () => root.unmount());
  });

  it("syncs an active periodic note without changing the chosen view mode", async () => {
    const baseProps = createProps(() => () => undefined, () => () => undefined);
    const container = document.createElement("div");
    document.body.append(container);
    const root = createRoot(container);

    await act(async () => root.render(createElement(CalendarApp, baseProps)));
    const viewButtons = container.querySelectorAll<HTMLButtonElement>(
      ".chrono-notes-view-mode button",
    );
    await act(async () => viewButtons[0]?.click());

    await act(async () => root.render(createElement(CalendarApp, {
      ...baseProps,
      navigationRequest: {
        revision: 1,
        date: { year: 2026, month: 4, day: 18 },
        noteType: "monthly",
        mode: "sync",
      },
    })));

    expect(container.querySelector(".chrono-notes-week-view")).not.toBeNull();
    expect(selectors.week.mock.calls.at(-1)?.[0]).toEqual({
      year: 2026,
      month: 3,
      day: 30,
    });

    await act(async () => root.unmount());
  });

  it("uses the majority month and week-year for a cross-year weekly note", async () => {
    const baseProps = createProps(() => () => undefined, () => () => undefined);
    const container = document.createElement("div");
    document.body.append(container);
    const root = createRoot(container);

    await act(async () => root.render(createElement(CalendarApp, {
      ...baseProps,
      navigationRequest: {
        revision: 1,
        date: { year: 2025, month: 12, day: 29 },
        noteType: "weekly",
        mode: "sync",
      },
    })));
    expect(selectors.month.mock.calls.at(-1)?.[0]).toEqual({
      year: 2026,
      month: 1,
    });

    const viewButtons = container.querySelectorAll<HTMLButtonElement>(
      ".chrono-notes-view-mode button",
    );
    await act(async () => viewButtons[2]?.click());
    expect(selectors.year.mock.calls.at(-1)?.[0]).toBe(2026);

    await act(async () => root.unmount());
  });

  it("uses This month as a month-granularity action only in year view", async () => {
    const props = createProps(() => () => undefined, () => () => undefined);
    const container = document.createElement("div");
    document.body.append(container);
    const root = createRoot(container);

    await act(async () => {
      root.render(createElement(CalendarApp, props));
    });
    const todayButton = container.querySelector<HTMLButtonElement>(
      ".chrono-notes-today",
    );
    expect(todayButton?.textContent).toBe("Today");

    const viewButtons = container.querySelectorAll<HTMLButtonElement>(
      ".chrono-notes-view-mode button",
    );
    await act(async () => viewButtons[2]?.click());
    expect(todayButton?.textContent).toBe("This month");
    expect(todayButton?.getAttribute("aria-label")).toBe(
      "Select this month: Jan 2026",
    );

    const navigationButtons = container.querySelectorAll<HTMLButtonElement>(
      ".chrono-notes-calendar-navigation > button",
    );
    await act(async () => navigationButtons[1]?.click());
    expect(selectors.year.mock.calls.at(-1)?.[0]).toBe(2027);
    await act(async () => todayButton?.click());
    expect(selectors.year.mock.calls.at(-1)?.[0]).toBe(2026);
    expect(container.querySelector(".chrono-notes-year-view")).not.toBeNull();

    await act(async () => root.unmount());
  });

  it("shares enabled heatmap controls between month and year while omitting week", async () => {
    const setStatisticDimension = vi.fn(async () => undefined);
    const settings = {
      ...createDefaultSettings(),
      locale: "en" as const,
      yearViewHeatmap: true,
      statisticDisplayDimension: "word-count" as const,
    };
    const baseProps = createProps(() => () => undefined, () => () => undefined);
    const props: CalendarAppProps = {
      ...baseProps,
      getSettings: () => settings,
      onSetStatisticDimension: setStatisticDimension,
    };
    const container = document.createElement("div");
    document.body.append(container);
    const root = createRoot(container);

    await act(async () => root.render(createElement(CalendarApp, props)));
    expect(container.querySelector(".chrono-notes-heatmap-dimension")).toBeNull();
    expect(container.querySelector(".chrono-notes-heatmap-legend")).toBeNull();

    const monthHeatmapToggle = container.querySelector<HTMLButtonElement>(
      ".chrono-notes-heatmap-toggle",
    );
    await act(async () => monthHeatmapToggle?.click());
    expect(container.querySelectorAll(".chrono-notes-heatmap-legend span")).toHaveLength(5);
    expect(container.querySelector(".chrono-notes-heatmap-dimension")).not.toBeNull();
    expect(container.querySelector(".chrono-notes-heatmap-tools")?.getAttribute(
      "data-view-mode",
    )).toBe("month");

    const statisticSelect = container.querySelector<HTMLSelectElement>(
      ".chrono-notes-heatmap-dimension select",
    );
    if (statisticSelect === null) throw new Error("Expected heatmap statistic select");
    statisticSelect.value = "link-count";
    await act(async () => {
      statisticSelect.dispatchEvent(new Event("change", { bubbles: true }));
    });
    expect(setStatisticDimension).toHaveBeenCalledWith("link-count");

    const viewButtons = container.querySelectorAll<HTMLButtonElement>(
      ".chrono-notes-view-mode button",
    );
    await act(async () => viewButtons[0]?.click());
    expect(container.querySelector(".chrono-notes-heatmap-tools")).toBeNull();

    await act(async () => viewButtons[2]?.click());
    expect(container.querySelectorAll(".chrono-notes-heatmap-legend span")).toHaveLength(5);
    expect(container.querySelector<HTMLSelectElement>(
      ".chrono-notes-heatmap-dimension select",
    )?.value).toBe("word-count");
    expect(container.querySelector(".chrono-notes-heatmap-tools")?.getAttribute(
      "data-view-mode",
    )).toBe("year");

    await act(async () => root.unmount());
  });

  it("does not dismiss preview state for an unrelated note snapshot", async () => {
    let currentSnapshot = noteSnapshot;
    let sourceListener: (() => void) | null = null;
    const noteIndex = {
      subscribe: vi.fn((listener: () => void) => {
        sourceListener = listener;
        return () => undefined;
      }),
      getSnapshot: () => currentSnapshot,
    } as unknown as NoteIndex;
    const baseProps = createProps(() => () => undefined, () => () => undefined);
    const container = document.createElement("div");
    document.body.append(container);
    const root = createRoot(container);

    await act(async () => {
      root.render(createElement(CalendarApp, { ...baseProps, noteIndex }));
    });
    const dismissCount = preview.dismiss.mock.calls.length;
    expect(selectors.month).toHaveBeenCalledOnce();

    currentSnapshot = createParsedNoteIndexSnapshot({
      "Other/unrelated.md": "Unrelated content",
    }, 2);
    const notify = sourceListener as (() => void) | null;
    if (notify === null) throw new Error("Expected a NoteIndex subscription");
    await act(async () => notify());

    expect(selectors.month).toHaveBeenCalledOnce();
    expect(preview.dismiss).toHaveBeenCalledTimes(dismissCount);
    expect(container.querySelector(".chrono-notes-month-grid")).not.toBeNull();

    await act(async () => {
      root.unmount();
    });
  });

  it("cancels touch work when the app blurs or the page becomes hidden", async () => {
    const cancel = vi.spyOn(LongPressGesture.prototype, "cancel");
    const props = createProps(() => () => undefined, () => () => undefined);
    const container = document.createElement("div");
    document.body.append(container);
    const root = createRoot(container);

    await act(async () => root.render(createElement(CalendarApp, props)));
    const mountedCancelCount = cancel.mock.calls.length;

    window.dispatchEvent(new Event("blur"));
    expect(cancel).toHaveBeenCalledTimes(mountedCancelCount + 1);

    const visibilityState = vi.spyOn(document, "visibilityState", "get")
      .mockReturnValue("hidden");
    document.dispatchEvent(new Event("visibilitychange"));
    expect(cancel).toHaveBeenCalledTimes(mountedCancelCount + 2);

    visibilityState.mockReturnValue("visible");
    document.dispatchEvent(new Event("visibilitychange"));
    expect(cancel).toHaveBeenCalledTimes(mountedCancelCount + 2);

    await act(async () => root.unmount());
    window.dispatchEvent(new Event("blur"));
    document.dispatchEvent(new Event("visibilitychange"));
    expect(cancel).toHaveBeenCalledTimes(mountedCancelCount + 2);
  });
  it.each([
    ["century", 3, "Choose a century", "Select century C22 · 2101–2200", "C22 · 2101–2200"],
  ] as const)("selects a %s in its own picker without opening any note", async (_kind, index, label, target, heading) => {
    const container = document.createElement("div");
    document.body.append(container);
    const root = createRoot(container);
    const props = createProps(() => () => undefined, () => () => undefined);
    const open = vi.fn(async () => undefined);
    await act(async () => root.render(createElement(CalendarApp, { ...props, onOpenPeriodic: open })));
    const views = container.querySelectorAll<HTMLButtonElement>(".chrono-notes-view-mode button");
    await act(async () => views[index]?.click());
    const trigger = container.querySelector<HTMLButtonElement>(`[aria-label="${label}"]`);
    if (trigger === null) throw new Error("Expected the view's period picker trigger");
    await act(async () => { trigger.focus(); trigger.click(); });
    expect(container.querySelectorAll(".chrono-notes-long-period-picker-grid button")).toHaveLength(10);
    expect(container.querySelector(".chrono-notes-year-picker-grid")).toBeNull();
    await act(async () => container.querySelector<HTMLButtonElement>(`[aria-label="${target}"]`)
      ?.dispatchEvent(new MouseEvent("click", { bubbles: true, ctrlKey: true, detail: 2 })));
    expect(container.querySelector('[role="dialog"]')).toBeNull();
    expect(views[index]?.getAttribute("aria-pressed")).toBe("true");
    expect(trigger.textContent).toBe(heading);
    expect(trigger.getAttribute("aria-expanded")).toBe("false");
    expect(document.activeElement).toBe(trigger);
    expect(open).not.toHaveBeenCalled();
    await act(async () => root.unmount());
  });

  it("reveals the selected decade on entry and repeats This century without changing note settings", async () => {
    const scroll = vi.spyOn(HTMLElement.prototype, "scrollIntoView").mockImplementation(() => undefined);
    const frame = vi.spyOn(window, "requestAnimationFrame").mockImplementation((callback) => {
      callback(0);
      return 1;
    });
    const container = document.createElement("div");
    document.body.append(container);
    const root = createRoot(container);
    const props = createProps(() => () => undefined, () => () => undefined);
    const settings = JSON.stringify(props.getSettings());
    try {
      await act(async () => root.render(createElement(CalendarApp, {
        ...props, navigationRequest: {
          date: { year: 2067, month: 3, day: 4 }, noteType: "daily", mode: "jump", revision: 1,
        },
      })));
      const views = container.querySelectorAll<HTMLButtonElement>(".chrono-notes-view-mode button");
      await act(async () => views[3]?.click());
      const revealedDecade = () => (scroll.mock.contexts.at(-1) as HTMLElement).dataset.decadeYear;
      expect(revealedDecade()).toBe("2060");
      const count = scroll.mock.calls.length;
      await act(async () => container.querySelector<HTMLButtonElement>('[data-period-kind="year"][data-period-year="2055"]')?.click());
      expect(scroll).toHaveBeenCalledTimes(count);
      for (let repeat = 0; repeat < 2; repeat += 1) {
        await act(async () => container.querySelector<HTMLButtonElement>(".chrono-notes-today")?.click());
        expect(revealedDecade()).toBe("2020");
        expect(scroll).toHaveBeenCalledTimes(count + repeat + 1);
      }
      expect(JSON.stringify(props.getSettings())).toBe(settings);
    } finally {
      await act(async () => root.unmount());
      scroll.mockRestore();
      frame.mockRestore();
    }
  });

  it.each(["jump", "sync"] as const)("routes decade note %s requests into the century containing their anchor", async (mode) => {
    const container = document.createElement("div");
    document.body.append(container);
    const root = createRoot(container);
    const props = createProps(() => () => undefined, () => () => undefined);
    try {
      await act(async () => root.render(createElement(CalendarApp, {
        ...props, navigationRequest: {
          date: { year: 2000, month: 1, day: 1 }, noteType: "decadal", mode, revision: 1,
        },
      })));
      expect(container.querySelector('[data-view-mode="century"]')).not.toBeNull();
      expect(container.querySelector(".chrono-notes-calendar-picker-trigger")?.textContent).toBe("C20 · 1901–2000");
      expect(container.querySelector('[data-period-kind="decade"][data-period-year="2000"]')?.getAttribute("aria-pressed"))
        .toBe("true");
    } finally {
      await act(async () => root.unmount());
    }
  });

  it("browses and creates long-period notes directly in the right calendar", async () => {
    const container = document.createElement("div");
    document.body.append(container);
    const root = createRoot(container);
    const props = createProps(() => () => undefined, () => () => undefined);
    const settings = props.getSettings();
    settings.periodicNotes.century.enabled = true;
    settings.periodicNotes.decadal.enabled = true;
    const open = vi.fn(async () => undefined);
    await act(async () => root.render(createElement(CalendarApp, {
      ...props, onOpenPeriodic: open,
    })));
    const viewButtons = container.querySelectorAll<HTMLButtonElement>(".chrono-notes-view-mode button");
    expect([...viewButtons].map((button) => button.textContent)).toEqual(["Week", "Month", "Year", "Century"]);
    await act(async () => viewButtons[3]?.click());
    expect(container.textContent).toContain("C21 · 2001–2100");
    expect(container.querySelectorAll('.chrono-notes-long-period [data-period-kind="year"]')).toHaveLength(100);
    expect(container.querySelector(".chrono-notes-heatmap-tools")).toBeNull();
    await act(async () => container.querySelector<HTMLButtonElement>('.chrono-notes-long-period [data-period-kind="century"]')
      ?.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true })));
    expect(open).toHaveBeenLastCalledWith({ year: 2001, month: 1, day: 1 }, "century", "default");
    await act(async () => container.querySelector<HTMLButtonElement>(".chrono-notes-calendar-navigation > button")?.click());
    expect(container.textContent).toContain("C20 · 1901–2000");
    await act(async () => container.querySelector<HTMLButtonElement>(".chrono-notes-today")?.click());
    expect(container.textContent).toContain("C21 · 2001–2100");
    await act(async () => container.querySelector<HTMLButtonElement>('[data-period-kind="decade"][data-period-year="2020"]')
      ?.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true })));
    expect(open).toHaveBeenLastCalledWith({ year: 2020, month: 1, day: 1 }, "decadal", "default");
    expect(container.querySelectorAll('.chrono-notes-long-period [data-period-kind="year"]')).toHaveLength(100);
    await act(async () => container.querySelector<HTMLButtonElement>('[data-period-kind="year"][data-period-year="2020"]')?.click());
    expect(viewButtons[3]?.getAttribute("aria-pressed")).toBe("true");
    await act(async () => viewButtons[2]?.click());
    expect(container.querySelector(".chrono-notes-calendar-picker-trigger")?.textContent).toBe("2020");
    await act(async () => root.unmount());
  });

});

function createProps(
  noteSubscribe: (listener: () => void) => () => void,
  icsSubscribe: (listener: () => void) => () => void,
): CalendarAppProps {
  const settings = createDefaultSettings();
  const noteIndex = {
    subscribe: noteSubscribe,
    getSnapshot: () => noteSnapshot,
  } as unknown as NoteIndex;
  const icsEventIndex = {
    subscribe: icsSubscribe,
    getSnapshot: () => icsSnapshot,
  } as unknown as IcsEventIndex;
  return {
    noteIndex,
    icsEventIndex,
    getSettings: () => settings,
    getTranslator: () => createTranslator(settings.locale, "en"),
    bindPickerEscape: () => () => undefined,
    onOpenPeriodic: async () => undefined,
    onSetupDaily: () => undefined,
    onSetYearHeatmap: async () => undefined,
    onSetStatisticDimension: async () => undefined,
    onOpenPath: async () => undefined,
    onCreateRange: () => undefined,
    onToggleTask: async () => undefined,
    onRescheduleTask: async () => undefined,
    onOpenTaskSource: async () => undefined,
    onOpenDateContextMenu: () => undefined,
    navigationRequest: null,
  };
}
