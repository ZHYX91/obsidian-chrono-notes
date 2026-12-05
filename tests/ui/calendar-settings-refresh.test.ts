// @vitest-environment happy-dom

import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { formatPeriodicNotePath } from "../../src/core/periodic/periodic-note-path";
import { IcsEventIndex } from "../../src/features/calendar/ics-event-index";
import type { NoteIndexSnapshot } from "../../src/features/notes/note-index";
import { createTranslator } from "../../src/shared/i18n";
import { createDefaultSettings, type ChronoNotesSettings } from "../../src/shared/settings";
import { CalendarApp, type CalendarAppProps } from "../../src/ui/calendar/calendar-app";
import { CalendarWeekPickerPopover } from "../../src/ui/calendar/calendar-week-picker-popover";
import {
  createNoteIndexSnapshot,
  createParsedNoteIndexSnapshot,
} from "../support/note-index-snapshot";

vi.mock("../../src/ui/use-local-today", () => ({
  useLocalToday: () => TODAY,
}));
const TODAY = Object.freeze({ year: 2026, month: 10, day: 17 });

describe("calendar settings refresh", () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
    container = document.createElement("div");
    document.body.append(container);
    root = createRoot(container);
  });

  afterEach(async () => {
    await act(async () => root.unmount());
    container.remove();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("waits to request body indexing until the active view needs note content", async () => {
    const settings = createDefaultSettings();
    settings.rangeNotes.showInCalendar = false;
    const requestNoteIndex = vi.fn();
    const props = { ...getProps(settings, {}), requestNoteIndex };
    await render(props);
    expect(container.querySelector(".chrono-notes-day")).not.toBeNull();
    expect(requestNoteIndex).not.toHaveBeenCalled();

    await render({ ...props, navigationRequest: {
      revision: 1, date: { year: 2026, month: 12, day: 5 }, noteType: "daily", mode: "jump",
    } });
    expect(requestNoteIndex).not.toHaveBeenCalled();

    const week = [...container.querySelectorAll<HTMLButtonElement>(".chrono-notes-view-mode button")]
      .find((button) => button.textContent === props.getTranslator().t("calendar.view.week"));
    expect(week).toBeDefined();
    await act(async () => week!.click());
    expect(requestNoteIndex).toHaveBeenCalledOnce();

    // An earlier start may have failed. A different consumer can request it
    // again without polling or tying requests to incoming index updates.
    settings.rangeNotes.showInCalendar = true;
    await render(props);
    expect(requestNoteIndex).toHaveBeenCalledOnce();
    const month = [...container.querySelectorAll<HTMLButtonElement>(".chrono-notes-view-mode button")]
      .find((button) => button.textContent === props.getTranslator().t("calendar.view.month"));
    expect(month).toBeDefined();
    await act(async () => month!.click());
    expect(requestNoteIndex).toHaveBeenCalledTimes(2);
  });

  it("shows weekly agenda progress and keeps partial tasks until index readiness is known", async () => {
    const settings = createDefaultSettings();
    settings.locale = "en";
    const listeners = new Set<() => void>();
    let snapshot = createNoteIndexSnapshot({}, 1, "indexing");
    const noteIndex = {
      getSnapshot: () => snapshot,
      subscribe: (listener: () => void) => {
        listeners.add(listener);
        return () => listeners.delete(listener);
      },
    } as unknown as CalendarAppProps["noteIndex"];
    const props = { ...getProps(settings, {}), noteIndex };
    const agenda = () => container.querySelector(".chrono-notes-week-tasks");
    const count = () => agenda()?.querySelector("header > span");
    const publish = async (next: NoteIndexSnapshot) => act(async () => {
      snapshot = next;
      for (const listener of listeners) listener();
    });

    await render(props);
    const week = [...container.querySelectorAll<HTMLButtonElement>(".chrono-notes-view-mode button")]
      .find((button) => button.textContent === props.getTranslator().t("calendar.view.week"));
    expect(week).toBeDefined();
    await act(async () => week!.click());
    expect(agenda()?.querySelector('[role="status"]')?.textContent).toBe("Indexing notes…");
    expect(agenda()?.textContent).not.toContain("No dated tasks this week");
    expect(count()).toBeNull();

    const taskNote = { "Projects/Agenda.md": "- [ ] Check the agenda 📅 2026-10-17" };
    const ready = createParsedNoteIndexSnapshot(taskNote, 3);
    await publish({ ...ready, version: 2, readiness: "indexing" });
    expect(agenda()?.querySelector(".chrono-notes-week-task-source")?.textContent).toBe("Check the agenda");
    expect(agenda()?.querySelector('[role="status"]')?.textContent).toBe("Indexing notes…");
    expect(count()).toBeNull();

    await publish(ready);
    expect(agenda()?.querySelector('[role="status"]')).toBeNull();
    expect(count()?.textContent).toBe("1");

    await publish(createNoteIndexSnapshot({}, 4));
    expect(agenda()?.textContent).toContain("No dated tasks this week");
    expect(count()?.textContent).toBe("0");
  });

  it("keeps a manually browsed date when a settings refresh retains an older follow request", async () => {
    const settings = createDefaultSettings();
    settings.periodicNotes.weekly.weekStartDay = "monday";
    const props = getProps(settings, {});
    const followed: CalendarAppProps = { ...props, navigationRequest: {
      revision: 1, date: { year: 2026, month: 12, day: 7 }, noteType: "weekly", mode: "sync",
    } };
    await render(followed);
    const browsed = container.querySelector<HTMLButtonElement>(
      '.chrono-notes-day[aria-labelledby$="-2026-12-18-label"]',
    );
    expect(browsed).not.toBeNull();
    await act(async () => browsed!.click());

    const selectedDate = () => container.querySelector('.chrono-notes-day[aria-selected="true"]')
      ?.getAttribute("aria-labelledby") ?? "";
    expect(selectedDate()).toContain("2026-12-18");

    // A pane that stops following retains the last request until the next explicit jump.
    settings.periodicNotes.weekly.weekStartDay = "sunday";
    await render(followed);
    expect(selectedDate()).toContain("2026-12-18");

    await render({ ...props, navigationRequest: {
      revision: 2, date: { year: 2027, month: 1, day: 5 }, noteType: "daily", mode: "jump",
    } });
    expect(selectedDate()).toContain("2027-01-05");
  });

  it.each([
    ["month", "daily", "[Daily]/YYYY-MMMM-DD", ".chrono-notes-day[aria-labelledby$='-2026-10-17-label']"],
    ["week", "daily", "[Daily]/YYYY-MMMM-DD", ".chrono-notes-week-day[aria-labelledby$='-2026-10-17-label']"],
    ["year", "monthly", "[Monthly]/YYYY-MMMM", '[data-period-kind="month"][data-period-month="10"]'],
    ["century", "yearly", "[Yearly]/YYYY-MMMM", '[data-period-kind="year"][data-period-year="2026"]'],
  ] as const)("refreshes %s note state when only %s path language changes", async (
    mode, noteType, pattern, selector,
  ) => {
    const settings = createDefaultSettings();
    settings.locale = "en";
    settings.yearViewHeatmap = false;
    settings.periodicNotes[noteType] = {
      enabled: true, pattern, templatePath: "", pathLocale: "en",
    };
    const rule = { noteType, ...settings.periodicNotes[noteType] };
    const options = { locale: "en", weekStartDay: settings.weekStartDay };
    const englishPath = formatPeriodicNotePath(TODAY, rule, options);
    const chinesePath = formatPeriodicNotePath(TODAY, { ...rule, pathLocale: "zh-CN" }, options);
    expect(englishPath).not.toBeNull();
    expect(chinesePath).not.toBeNull();
    expect(chinesePath).not.toBe(englishPath);
    const props = getProps(settings, { [englishPath!]: "# Existing note\nBody" });
    await render(props);
    if (mode !== "month") {
      const button = [...container.querySelectorAll<HTMLButtonElement>(".chrono-notes-view-mode button")]
        .find((item) => item.textContent === props.getTranslator().t(`calendar.view.${mode}`));
      expect(button).toBeDefined();
      await act(async () => button!.click());
    }
    const getState = () => container.querySelector(selector)?.getAttribute("data-note-state");
    expect(getState()).toBe("has-body");

    settings.periodicNotes[noteType].pathLocale = "zh-CN";
    await render({ ...props, getSettings: () => settings });
    expect(getState()).toBe("missing");

    settings.periodicNotes[noteType].pathLocale = "en";
    await render({ ...props, getSettings: () => settings });
    expect(getState()).toBe("has-body");
  });

  it.each(["ar", "fa", "he"] as const)("moves to the visual right neighbor in %s", async (locale) => {
    const settings = createDefaultSettings();
    settings.locale = locale;
    await render(getProps(settings, {}));
    const day = container.querySelector<HTMLButtonElement>(
      '.chrono-notes-day[aria-labelledby$="-2026-10-15-label"]',
    )!;
    expect(container.querySelector(".chrono-notes-calendar")?.getAttribute("dir")).toBe("rtl");
    await act(async () => day.click());
    await act(async () => {
      day.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowRight", bubbles: true }));
    });
    expect(container.querySelector('.chrono-notes-day[aria-selected="true"]')
      ?.getAttribute("aria-labelledby")).toContain("2026-10-14");
  });

  it.each(["ar", "fa", "he"] as const)("moves week picker focus visually in %s", async (locale) => {
    await act(async () => root.render(createElement(CalendarWeekPickerPopover, {
      kind: "week", weekYear: 2026, weekNumber: 21, weekStartDay: "monday", today: TODAY,
      anchorRef: { current: null }, translator: createTranslator(locale, "en"),
      onSelectWeekYear: () => undefined, onSelectWeek: () => undefined, onClose: () => undefined,
    })));
    const current = container.querySelector<HTMLButtonElement>('[data-week-index="20"]')!;
    expect(container.querySelector('[role="dialog"]')?.getAttribute("dir")).toBe("rtl");
    expect(document.activeElement).toBe(current);
    await act(async () => {
      current.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowRight", bubbles: true }));
    });
    expect(document.activeElement?.getAttribute("data-week-index")).toBe("19");
    await act(async () => {
      document.activeElement!.dispatchEvent(new KeyboardEvent("keydown", {
        key: "ArrowLeft", bubbles: true,
      }));
    });
    expect(document.activeElement).toBe(current);
  });

  it("shows one coverage notice for missing regions and visible civil years", async () => {
    const settings = createDefaultSettings();
    settings.locale = "en";
    settings.weekStartDay = "monday";
    settings.holidayRegions = ["jp", "sg"];
    const props = getProps(settings, {});
    const notice = () => container.querySelector(".chrono-notes-holiday-coverage");
    const jump = async (year: number, month: number, day: number, revision: number) => {
      await render({ ...props, navigationRequest: {
        date: { year, month, day }, revision, noteType: "daily", mode: "jump",
      } });
    };
    await jump(2027, 1, 4, 1);
    expect(notice()).toBeNull();
    await jump(2027, 12, 31, 2);
    expect(notice()?.textContent).toBe("Complete holiday schedules are unavailable for 2028 in Japan, Singapore.");
    const modes = container.querySelectorAll<HTMLButtonElement>(".chrono-notes-view-mode button");
    await act(async () => modes[0]!.click());
    expect(notice()?.textContent).toContain("2028 in Japan, Singapore");
    await act(async () => modes[2]!.click());
    expect(notice()).toBeNull();
    settings.holidayRegions = [];
    await jump(2028, 1, 1, 3);
    expect(notice()).toBeNull();
  });

  async function render(props: CalendarAppProps): Promise<void> {
    await act(async () => root.render(createElement(CalendarApp, props)));
  }
});

function getProps(settings: ChronoNotesSettings, contents: Record<string, string>): CalendarAppProps {
  const snapshot = createParsedNoteIndexSnapshot(contents, 1);
  return {
    noteIndex: {
      getSnapshot: () => snapshot,
      subscribe: () => () => undefined,
    } as unknown as CalendarAppProps["noteIndex"],
    icsEventIndex: new IcsEventIndex({ read: async () => "" }),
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
