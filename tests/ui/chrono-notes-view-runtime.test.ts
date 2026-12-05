import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  createRoot: vi.fn(),
  render: vi.fn(),
  unmount: vi.fn(),
  onWindowMigrated: vi.fn(),
  calendarApp: vi.fn(),
  requestSaveLayout: vi.fn(),
}));

vi.mock("obsidian", () => ({
  ItemView: class {
    readonly app = { workspace: { layoutReady: true, requestSaveLayout: mocks.requestSaveLayout } };
    readonly contentEl = {
      ownerDocument: { name: "main" },
      onWindowMigrated: mocks.onWindowMigrated,
      empty: vi.fn(),
      addClass: vi.fn(),
    };

    constructor(readonly leaf: unknown) {}

    getState(): Record<string, unknown> { return {}; }
    setState(): Promise<void> { return Promise.resolve(); }
    onPaneMenu(): void {}
  },
}));

vi.mock("react-dom/client", () => ({
  createRoot: mocks.createRoot,
}));

vi.mock("../../src/ui/modals/calendar-picker-modal-host", () => ({
  createCalendarPickerModalHost: vi.fn(() => ({ open: vi.fn() })),
}));

vi.mock("../../src/ui/calendar/calendar-app", () => ({
  CalendarApp: mocks.calendarApp,
}));

import type { Menu, WorkspaceLeaf } from "obsidian";

import { createTranslator } from "../../src/shared/i18n";
import { ChronoNotesView } from "../../src/ui/calendar/chrono-notes-view";

describe("ChronoNotesView React root lifecycle", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.onWindowMigrated.mockReturnValue(() => undefined);
    mocks.createRoot.mockReturnValue({
      render: mocks.render,
      unmount: mocks.unmount,
    });
  });

  it("rebinds the existing calendar to a moved leaf and unregisters on close", async () => {
    let migrate: (() => void) | undefined;
    const unsubscribe = vi.fn();
    mocks.onWindowMigrated.mockImplementation((callback: () => void) => {
      migrate = callback;
      return unsubscribe;
    });
    const view = new ChronoNotesView(createLeaf(), createHost());
    await view.onOpen();
    view.jumpToDate({ year: 2026, month: 7, day: 20 });
    const navigation = getNavigationRequest();
    const popupDocument = { name: "popout" };
    Object.defineProperty(view.contentEl, "ownerDocument", { value: popupDocument });
    migrate?.();
    expect(mocks.render.mock.lastCall?.[0].props.document).toBe(popupDocument);
    expect(getNavigationRequest()).toBe(navigation);
    expect(mocks.createRoot).toHaveBeenCalledOnce();
    await view.onClose();
    expect(unsubscribe).toHaveBeenCalledOnce();
  });

  it("mounts one root, renders navigation updates, and never renders after close", async () => {
    const view = new ChronoNotesView(createLeaf(), createHost());

    await view.setState({}, { history: false });
    await view.onOpen();
    expect(mocks.createRoot).toHaveBeenCalledOnce();
    expect(mocks.render).toHaveBeenCalledOnce();

    view.jumpToDate({ year: 2026, month: 7, day: 20 });
    expect(mocks.render).toHaveBeenCalledTimes(2);
    expect(getNavigationRequest()).toEqual({
      revision: 1,
      date: { year: 2026, month: 7, day: 20 },
      noteType: "daily",
      mode: "jump",
    });

    view.syncToPeriodicNote(
      { year: 2026, month: 4, day: 18 },
      "quarterly",
    );
    expect(mocks.render).toHaveBeenCalledTimes(3);
    expect(getNavigationRequest()).toEqual({
      revision: 2,
      date: { year: 2026, month: 4, day: 18 },
      noteType: "quarterly",
      mode: "sync",
    });

    await view.onClose();
    expect(mocks.unmount).toHaveBeenCalledOnce();

    view.refresh();
    view.jumpToDate({ year: 2026, month: 7, day: 21 });
    view.syncToPeriodicNote({ year: 2026, month: 7, day: 1 }, "monthly");
    expect(mocks.render).toHaveBeenCalledTimes(3);
    expect(mocks.unmount).toHaveBeenCalledOnce();
  });

  it("restores following separately for each pane and resynchronizes only the pane that enables it", async () => {
    const current = { date: { year: 2026, month: 7, day: 16 }, noteType: "daily" } as const;
    const next = { date: { year: 2026, month: 7, day: 17 }, noteType: "daily" } as const;
    const host = createHost(() => current);
    const following = new ChronoNotesView(createLeaf(), host);
    const browsing = new ChronoNotesView(createLeaf(), host);

    await following.setState({}, { history: false });
    await following.onOpen();
    expect(getNavigationRequest()).toMatchObject(current);
    expect(openPaneMenu(following).setChecked).toHaveBeenCalledWith(true);

    browsing.syncToPeriodicNote(current.date, current.noteType);
    await browsing.setState({ followActiveNote: false }, { history: false });
    await browsing.onOpen();
    expect(getNavigationRequest()).toBeNull();
    browsing.syncToPeriodicNote(next.date, next.noteType);
    expect(getNavigationRequest()).toBeNull();

    const menu = openPaneMenu(browsing);
    expect(menu.setChecked).toHaveBeenCalledWith(false);
    menu.onClick.mock.lastCall?.[0]();
    expect(mocks.requestSaveLayout).toHaveBeenCalledOnce();
    expect(browsing.getState()).toEqual({ followActiveNote: true });
    expect(getNavigationRequest()).toMatchObject(current);

    openPaneMenu(browsing).onClick.mock.lastCall?.[0]();
    expect(browsing.getState()).toEqual({ followActiveNote: false });
    expect(following.getState()).toEqual({ followActiveNote: true });
    browsing.syncToPeriodicNote(next.date, next.noteType);
    expect(getNavigationRequest()).toMatchObject(current);
  });

  it("pauses automatic following in a pinned pane while allowing direct date jumps", async () => {
    const date = { year: 2026, month: 7, day: 16 };
    const view = new ChronoNotesView(createLeaf(true), createHost(() => ({ date, noteType: "daily" })));
    await view.setState({}, { history: false });
    await view.onOpen();
    expect(getNavigationRequest()).toBeNull();
    view.syncToPeriodicNote(date, "daily");
    expect(getNavigationRequest()).toBeNull();
    const menu = openPaneMenu(view);
    expect(menu.setChecked).toHaveBeenCalledWith(false);
    expect(menu.setDisabled).toHaveBeenCalledWith(true);
    view.jumpToDate(date);
    expect(getNavigationRequest()).toMatchObject({ date, mode: "jump" });
  });

  it("follows periodic notes in a mounted legacy pane without saved view state", async () => {
    const date = { year: 2026, month: 7, day: 16 };
    const view = new ChronoNotesView(createLeaf(), createHost());
    view.syncToPeriodicNote(date, "daily");
    await view.onOpen();
    expect(getNavigationRequest()).toBeNull();
    view.syncToPeriodicNote(date, "daily");
    expect(getNavigationRequest()).toMatchObject({ date, mode: "sync" });
  });
});

function getNavigationRequest(): unknown {
  const provider = mocks.render.mock.calls.at(-1)?.[0] as
    | {
        readonly props?: {
          readonly children?: {
            readonly props?: { readonly navigationRequest?: unknown };
          };
        };
      }
    | undefined;
  return provider?.props?.children?.props?.navigationRequest;
}

function createLeaf(pinned = false): WorkspaceLeaf {
  return { getViewState: () => ({ type: "chrono-notes-calendar", pinned }) } as WorkspaceLeaf;
}

function openPaneMenu(view: ChronoNotesView) {
  const item = {
    setTitle: vi.fn().mockReturnThis(),
    setChecked: vi.fn().mockReturnThis(),
    setDisabled: vi.fn().mockReturnThis(),
    onClick: vi.fn(),
  };
  const menu = { addItem: (populate: (entry: typeof item) => void) => populate(item) };
  view.onPaneMenu(menu as unknown as Menu, "more-options");
  return item;
}

function createHost(
  getActivePeriodicNote: ConstructorParameters<typeof ChronoNotesView>[1]["getActivePeriodicNote"] = () => null,
): ConstructorParameters<typeof ChronoNotesView>[1] {
  return {
    noteIndex: {} as never,
    requestNoteIndex: vi.fn(),
    icsEventIndex: {} as never,
    getActivePeriodicNote,
    getSettings: vi.fn(),
    getTranslator: () => createTranslator("en", "en"),
    bindPickerEscape: vi.fn(() => () => undefined),
    openPeriodic: vi.fn(),
    setupDaily: vi.fn(),
    setYearHeatmap: vi.fn(),
    setStatisticDimension: vi.fn(),
    openPath: vi.fn(),
    createRange: vi.fn(),
    toggleTask: vi.fn(),
    rescheduleTask: vi.fn(),
    openTaskSource: vi.fn(),
    openDateContextMenu: vi.fn(),
  };
}
