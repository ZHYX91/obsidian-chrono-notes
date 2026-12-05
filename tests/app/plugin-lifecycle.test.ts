import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { LocalDate } from "../../src/core/periodic/periodic-date";

type MockEventCallback = (...args: unknown[]) => void;

const mocks = vi.hoisted(() => {
  interface Deferred<T> {
    readonly promise: Promise<T>;
    resolve(value: T): void;
    reject(error: unknown): void;
  }

  const createDeferred = <T>(): Deferred<T> => {
    let resolve!: (value: T) => void;
    let reject!: (error: unknown) => void;
    const promise = new Promise<T>((resolvePromise, rejectPromise) => {
      resolve = resolvePromise;
      reject = rejectPromise;
    });
    return { promise, resolve, reject };
  };

  const state = {
    notice: vi.fn<(message: string) => void>(),
    commands: [] as Array<{ readonly id: string; name: string }>,
    prefixCommands: false,
    removedCommands: [] as string[],
    ribbons: [] as string[],
    ribbonElements: [] as Array<{ readonly attributes: Map<string, string>; setAttribute(name: string, value: string): void }>,
    removedRibbons: [] as string[],
    views: [] as Array<{ readonly type: string; readonly creator: (leaf: unknown) => unknown }>,
    removedViews: [] as string[],
    settingTabs: [] as unknown[],
    removedSettingTabs: [] as unknown[],
    workspaceLeaves: [] as Array<{ readonly view: unknown }>,
    workspaceAllLeaves: [] as Array<{
      readonly view: { readonly containerEl: { readonly ownerDocument: Document } };
    }>,
    layoutReadyCallbacks: [] as Array<() => void>,
    workspaceCallbacks: new Map<string, Array<MockEventCallback>>(),
    vaultCallbacks: new Map<string, Array<MockEventCallback>>(),
    domCallbacks: new Map<string, Array<EventListener>>(),
    domEventUnsubscribes: [] as Array<ReturnType<typeof vi.fn>>,
    documentVisibilityState: "visible" as DocumentVisibilityState,
    appLanguage: "en",
    localTimeZone: "Asia/Shanghai",
    eventUnsubscribes: [] as Array<ReturnType<typeof vi.fn>>,
    noteSourceUnsubscribes: [] as Array<ReturnType<typeof vi.fn>>,
    noteEventListeners: [] as Array<(event: unknown) => void>,
    navbarInstances: [] as MockNoteNavbarManager[],
    propertiesDateDisplayInstances: [] as MockPropertiesDateDisplay[],
    propertiesDateDocumentInstances: [] as MockPropertiesDateDocuments[],
    propertiesDateDocumentFailure: null as Document | null,
    settingsTabInstances: [] as MockSettingsTab[],
    intervalModalHosts: [] as unknown[],
    firstUseGuideOpen: vi.fn(),
    firstUseGuideShown: null as (() => void) | null,
    loadData: vi.fn<() => Promise<unknown>>(),
    saveData: vi.fn<(data: unknown) => Promise<void>>(),
    noteListPaths: vi.fn<() => readonly string[]>(),
    noteRead: vi.fn<(path: string) => Promise<string>>(),
    icsRead: vi.fn<(source: string) => Promise<string>>(),
    activeFilePath: null as string | null,
    activeFileView: null as MockFileView | null,
    jumpToDateSelect: null as ((date: LocalDate) => Promise<void> | void) | null,
  };

  class MockPlugin {
    readonly app: unknown;
    readonly manifest: unknown;
    private readonly cleanups: Array<() => void> = [];
    private unloaded = false;

    constructor(app: unknown, manifest: unknown) {
      this.app = app;
      this.manifest = manifest;
    }

    onload(): void {}

    onunload(): void {}

    unload(): void {
      if (this.unloaded) return;
      this.unloaded = true;
      this.onunload();
      for (const cleanup of this.cleanups.reverse()) cleanup();
    }

    register(cleanup: () => void): void {
      this.cleanups.push(cleanup);
    }

    registerEvent(eventRef: { off(): void }): void {
      this.register(() => eventRef.off());
    }

    registerDomEvent(
      _target: EventTarget,
      type: string,
      listener: EventListener,
    ): void {
      const listeners = state.domCallbacks.get(type) ?? [];
      listeners.push(listener);
      state.domCallbacks.set(type, listeners);
      const unsubscribe = vi.fn(() => {
        const activeListeners = state.domCallbacks.get(type);
        if (activeListeners === undefined) return;
        const index = activeListeners.indexOf(listener);
        if (index >= 0) activeListeners.splice(index, 1);
      });
      state.domEventUnsubscribes.push(unsubscribe);
      this.register(unsubscribe);
    }

    registerInterval(id: number): number {
      this.register(() => clearInterval(id));
      return id;
    }

    registerView(type: string, creator: (leaf: unknown) => unknown): void {
      state.views.push({ type, creator });
      this.register(() => state.removedViews.push(type));
    }

    addCommand(command: { readonly id: string; name: string }): { readonly id: string; name: string } {
      const registered = state.prefixCommands
        ? { ...command, id: `chrono-notes:${command.id}`, name: `Chrono Notes: ${command.name}` }
        : command;
      state.commands.push(registered);
      this.register(() => state.removedCommands.push(registered.id));
      return registered;
    }

    addRibbonIcon(_icon: string, title: string): HTMLElement {
      state.ribbons.push(title);
      const element = {
        attributes: new Map<string, string>(),
        setAttribute(name: string, value: string) {
          this.attributes.set(name, value);
        },
      };
      state.ribbonElements.push(element);
      this.register(() => state.removedRibbons.push(title));
      return element as unknown as HTMLElement;
    }

    addSettingTab(tab: unknown): void {
      state.settingTabs.push(tab);
      this.register(() => state.removedSettingTabs.push(tab));
    }

    loadData(): Promise<unknown> {
      return state.loadData();
    }

    saveData(data: unknown): Promise<void> {
      return state.saveData(data);
    }
  }

  class MockTFolder {}

  class MockFileView {
    constructor(public file: { readonly path: string } | null) {}
  }

  class MockNotice {
    constructor(message: string) { state.notice(message); }
  }

  class MockNoteSource {
    listPaths(): readonly string[] {
      return state.noteListPaths();
    }

    listFiles(): readonly Readonly<{ path: string; mtime: number; size: number }>[] {
      return state.noteListPaths().map((path) => ({ path, mtime: 1, size: 1 }));
    }

    read(path: string): Promise<string> {
      return state.noteRead(path);
    }

    subscribe(listener: (event: unknown) => void): () => void {
      state.noteEventListeners.push(listener);
      const unsubscribe = vi.fn();
      state.noteSourceUnsubscribes.push(unsubscribe);
      return unsubscribe;
    }
  }

  class MockIcsSourceReader {
    read(source: string): Promise<string> {
      return state.icsRead(source);
    }
  }

  class MockNoteNavbarManager {
    readonly update = vi.fn();
    readonly unmount = vi.fn();
    readonly handleFileRename = vi.fn();

    constructor(_app: unknown, _host: unknown) {
      state.navbarInstances.push(this);
    }
  }

  class MockSettingsTab {
    readonly activate = vi.fn();
    readonly disposeOnUnload = vi.fn();

    constructor(_app: unknown, _host: unknown) {
      state.settingsTabInstances.push(this);
    }
  }

  class MockChronoNotesView {
    readonly refresh = vi.fn();
    readonly jumpToDate = vi.fn();
    readonly syncToPeriodicNote = vi.fn();

    constructor(
      readonly leaf: unknown,
      readonly host: unknown,
    ) {}
  }

  class MockIntervalNoteListModal {
    readonly open = vi.fn();

    constructor(_app: unknown, host: unknown) {
      state.intervalModalHosts.push(host);
    }
  }

  class MockFirstUseGuideModal {
    constructor(...args: unknown[]) {
      state.firstUseGuideShown = typeof args[3] === "function"
        ? args[3] as () => void
        : null;
    }

    open(): void {
      state.firstUseGuideOpen();
      state.firstUseGuideShown?.();
    }
  }

  class MockModal {
    readonly open = vi.fn();

    constructor(..._args: unknown[]) {}
  }

  class MockJumpToDateModal extends MockModal {
    constructor(
      _app: unknown,
      _date: unknown,
      _translator: unknown,
      onSelect: (date: LocalDate) => Promise<void> | void,
    ) {
      super();
      state.jumpToDateSelect = onSelect;
    }
  }

  class MockPropertiesDateInterceptor {
    readonly handleClick = vi.fn();

    constructor(_options: unknown) {}
  }

  class MockPropertiesDateDisplay {
    readonly addDocument = vi.fn();
    readonly removeDocument = vi.fn();
    readonly refreshAll = vi.fn();
    readonly setSettings = vi.fn();
    readonly dispose = vi.fn();

    constructor(readonly initialSettings: unknown) {
      state.propertiesDateDisplayInstances.push(this);
    }
  }

  class MockPropertiesDateDocuments {
    readonly addDocument = vi.fn((document: Document) => {
      this.display.addDocument(document);
      if (document === state.propertiesDateDocumentFailure) {
        throw new Error("injected Properties document setup failure");
      }
    });
    readonly removeDocument = vi.fn(
      (document: Document) => this.display.removeDocument(document),
    );
    readonly dispose = vi.fn(() => this.display.dispose());

    constructor(
      readonly display: MockPropertiesDateDisplay,
      readonly interceptor: MockPropertiesDateInterceptor,
    ) {
      state.propertiesDateDocumentInstances.push(this);
    }
  }

  const createEventRef = (): { off(): void } => {
    const off = vi.fn();
    state.eventUnsubscribes.push(off);
    return { off };
  };

  return {
    createDeferred,
    createEventRef,
    state,
    MockPlugin,
    MockTFolder,
    MockFileView,
    MockNotice,
    MockNoteSource,
    MockIcsSourceReader,
    MockNoteNavbarManager,
    MockSettingsTab,
    MockChronoNotesView,
    MockIntervalNoteListModal,
    MockFirstUseGuideModal,
    MockModal,
    MockJumpToDateModal,
    MockPropertiesDateInterceptor,
    MockPropertiesDateDisplay,
    MockPropertiesDateDocuments,
  };
});

vi.mock("obsidian", () => ({
  FileView: mocks.MockFileView,
  getLanguage: () => mocks.state.appLanguage,
  moment: vi.fn(),
  Notice: mocks.MockNotice,
  Plugin: mocks.MockPlugin,
  TFolder: mocks.MockTFolder,
}));

vi.mock("../../src/adapters/obsidian/obsidian-note-source", () => ({
  ObsidianNoteSource: mocks.MockNoteSource,
}));

vi.mock("../../src/adapters/obsidian/obsidian-ics-source-reader", () => ({
  ObsidianIcsSourceReader: mocks.MockIcsSourceReader,
}));

vi.mock("../../src/adapters/obsidian/obsidian-properties-date-interceptor", () => ({
  ObsidianPropertiesDateInterceptor: mocks.MockPropertiesDateInterceptor,
}));

vi.mock("../../src/adapters/obsidian/obsidian-properties-date-display", () => ({
  ObsidianPropertiesDateDisplay: mocks.MockPropertiesDateDisplay,
}));

vi.mock("../../src/adapters/obsidian/obsidian-properties-date-documents", () => ({
  ObsidianPropertiesDateDocuments: mocks.MockPropertiesDateDocuments,
}));

vi.mock("../../src/adapters/obsidian/obsidian-plugin-settings", () => ({
  openObsidianPluginSettings: vi.fn(),
}));

vi.mock("../../src/adapters/obsidian/obsidian-date-context-menu", () => ({
  showObsidianDateContextMenu: vi.fn(),
}));

vi.mock("../../src/ui/note-navbar/note-navbar", () => ({
  NoteNavbarManager: mocks.MockNoteNavbarManager,
}));

vi.mock("../../src/ui/settings/settings-tab", () => ({
  ChronoNotesSettingTab: mocks.MockSettingsTab,
}));

vi.mock("../../src/ui/calendar/chrono-notes-view", () => ({
  CHRONO_NOTES_VIEW_TYPE: "chrono-notes-calendar",
  ChronoNotesView: mocks.MockChronoNotesView,
}));

vi.mock("../../src/ui/modals/interval-note-list-modal", () => ({
  IntervalNoteListModal: mocks.MockIntervalNoteListModal,
}));

vi.mock("../../src/ui/modals/ics-event-list-modal", () => ({
  IcsEventListModal: mocks.MockModal,
}));

vi.mock("../../src/ui/modals/first-use-guide-modal", () => ({
  FirstUseGuideModal: mocks.MockFirstUseGuideModal,
}));

vi.mock("../../src/ui/modals/confirm-periodic-note-modal", () => ({
  ConfirmPeriodicNoteModal: mocks.MockModal,
}));

vi.mock("../../src/ui/modals/setup-daily-note-modal", () => ({
  SetupDailyNoteModal: mocks.MockModal,
}));

vi.mock("../../src/ui/modals/confirm-interval-note-modal", () => ({
  ConfirmIntervalNoteModal: mocks.MockModal,
}));

vi.mock("../../src/ui/modals/create-interval-note-modal", () => ({
  CreateIntervalNoteModal: mocks.MockModal,
}));

vi.mock("../../src/ui/modals/jump-to-date-modal", () => ({
  JumpToDateModal: mocks.MockJumpToDateModal,
}));

vi.mock("../../src/ui/modals/mini-calendar-modal", () => ({
  MiniCalendarModal: mocks.MockModal,
}));

import type { App, PluginManifest } from "obsidian";

import { openObsidianPluginSettings } from "../../src/adapters/obsidian/obsidian-plugin-settings";
import type { ChronoRuntime } from "../../src/app/chrono-runtime";
import ChronoNotesPlugin from "../../src/app/plugin";
import { selectCalendarDay } from "../../src/features/calendar/calendar-day-query";
import { getCalendarOptionsForLanguage } from "../../src/features/calendar/calendar-language-preferences";
import { createDefaultSettings, SETTINGS_SCHEMA_VERSION } from "../../src/shared/settings";
import { createTemplaterLifecycle } from "../support/templater-lifecycle";

describe("ChronoNotesPlugin lifecycle composition", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    resetCollections();
    mocks.state.appLanguage = "en";
    mocks.state.loadData.mockResolvedValue({
      ...createDefaultSettings(),
      firstUseGuideSeen: true,
    });
    mocks.state.saveData.mockResolvedValue(undefined);
    mocks.state.noteListPaths.mockReturnValue([]);
    mocks.state.noteRead.mockResolvedValue("");
    mocks.state.icsRead.mockResolvedValue("BEGIN:VCALENDAR\r\nEND:VCALENDAR\r\n");
    vi.stubGlobal("navigator", { language: "en-US" });
    vi.stubGlobal("document", {
      get visibilityState() {
        return mocks.state.documentVisibilityState;
      },
    });
    vi.stubGlobal("window", {
      setTimeout: globalThis.setTimeout.bind(globalThis),
      clearTimeout: globalThis.clearTimeout.bind(globalThis),
    });
    vi.spyOn(Intl.DateTimeFormat.prototype, "resolvedOptions").mockImplementation(() => ({
      locale: "en-US",
      calendar: "gregory",
      numberingSystem: "latn",
      timeZone: mocks.state.localTimeZone,
    }));
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it.each(["navigate", "toggle", "reschedule"] as const)("retires pending week task %s when the plugin unloads", async (action) => {
    const plugin = createPlugin();
    const task = { path: "Tasks.md", line: 0, text: "review", completed: false, dueDate: "2026-05-18",
      scheduledDate: null, startDate: null, doneDate: null };
    const file = { path: task.path, extension: "md" };
    const initial = "- [ ] review 📅 2026-05-18";
    let stored = initial;
    const parked = mocks.createDeferred<void>();
    const revealLeaf = vi.fn(() => parked.promise);
    const editor = { setCursor: vi.fn(), scrollIntoView: vi.fn() };
    const processFile = vi.fn(async (_file: unknown, update: (content: string) => string) => {
      await parked.promise;
      stored = update(stored);
      return stored;
    });
    Object.assign(plugin.app.vault, { getAbstractFileByPath: () => file, process: processFile });
    Object.assign(plugin.app.workspace, {
      getLeaf: () => ({ view: { file, editor } }), iterateRootLeaves: vi.fn(), revealLeaf,
      getLeavesOfType: () => [], setActiveLeaf: vi.fn(),
    });
    await plugin.onload();
    const host = plugin as unknown as {
      openTaskSource(input: typeof task, target: "tab"): Promise<void>;
      toggleTask(input: typeof task): Promise<unknown>;
      rescheduleTask(input: typeof task, date: { year: number; month: number; day: number }): Promise<unknown>;
    };
    const pending = action === "navigate" ? host.openTaskSource(task, "tab")
      : action === "toggle" ? host.toggleTask(task) : host.rescheduleTask(task, { year: 2026, month: 5, day: 19 });
    expect(action === "navigate" ? revealLeaf : processFile).toHaveBeenCalledOnce();
    plugin.unload();
    parked.resolve();
    await pending;
    expect(stored).toBe(initial);
    expect(plugin.app.workspace.setActiveLeaf).not.toHaveBeenCalled();
    expect(editor.setCursor).not.toHaveBeenCalled();
    expect(editor.scrollIntoView).not.toHaveBeenCalled();
  });

  it("invalidates creation commands and queued confirmation saves when the runtime unloads", async () => {
    const plugin = createPlugin();
    await plugin.onload();
    const runtime = (plugin as unknown as { runtime: ChronoRuntime }).runtime;
    const save = mocks.createDeferred<void>();
    mocks.state.saveData.mockReturnValueOnce(save.promise);
    const preceding = plugin.saveSettings();
    await Promise.resolve();
    const callsBefore = mocks.state.saveData.mock.calls.length;
    const queued = expect(plugin.saveSettings(runtime.noteCreationSignal)).rejects.toMatchObject({
      details: { code: "noteCreationStopped" },
    });
    plugin.unload();
    expect(runtime.noteCreationSignal.aborted).toBe(true);
    save.resolve();
    await Promise.all([preceding, queued]);
    expect(mocks.state.saveData).toHaveBeenCalledTimes(callsBefore);
    await expect(runtime.periodicNoteCommands.openOrCreate({
      date: { year: 2026, month: 5, day: 18 }, noteType: "daily",
    }, plugin.settings)).rejects.toMatchObject({ details: { code: "noteCreationStopped" } });
    await expect(runtime.intervalNoteCommands.openOrCreate({
      start: { year: 2026, month: 5, day: 18 }, end: { year: 2026, month: 5, day: 20 }, folder: "Ranges",
    }, { locale: "en", templateEngine: "builtin", templatePath: "" }))
      .rejects.toMatchObject({ details: { code: "noteCreationStopped" } });
    const freshPlugin = createPlugin();
    await freshPlugin.onload();
    expect((freshPlugin as unknown as { runtime: ChronoRuntime }).runtime.noteCreationSignal.aborted).toBe(false);
    freshPlugin.unload();
  });

  it.each(["periodic", "interval"] as const)(
    "stops a real runtime's pending %s template before any later write or open",
    async (kind) => {
      const plugin = createPlugin();
      const templatePath = "Template.md";
      const files = new Map<string, { path: string; extension?: string }>([
        [templatePath, { path: templatePath, extension: "md" }],
      ]);
      const contents = new Map<string, string>([[templatePath, "template"]]);
      const rendered = mocks.createDeferred<string>();
      const lifecycle = createTemplaterLifecycle();
      const templater = {
        ...lifecycle,
        create_running_config: vi.fn(() => ({})),
        parse_template: vi.fn(async () => "# rendered").mockReturnValueOnce(rendered.promise),
      };
      Object.assign(plugin.app, { plugins: { getPlugin: () => ({ templater }) } });
      const create = vi.fn(async (path: string, content: string) => {
        const file = { path, extension: "md" };
        files.set(path, file);
        contents.set(path, content);
        return file;
      });
      const process = vi.fn(async (file: { path: string }, update: (content: string) => string) => {
        const next = update(contents.get(file.path) ?? "");
        contents.set(file.path, next);
        return next;
      });
      Object.assign(plugin.app.vault, {
        getAbstractFileByPath: (path: string) => files.get(path) ?? null,
        cachedRead: vi.fn(async (file: { path: string }) => contents.get(file.path) ?? ""),
        createFolder: vi.fn(async (path: string) => { files.set(path, { path }); }),
        create, process,
      });
      const view: { file?: { path: string } } = {};
      const openFile = vi.fn(async (file: { path: string }) => { view.file = file; });
      Object.assign(plugin.app.workspace, {
        getLeaf: vi.fn(() => ({ view, openFile })),
        iterateRootLeaves: vi.fn(),
        setActiveLeaf: vi.fn(),
      });
      await plugin.onload();
      plugin.settings.templateEngine = "templater";
      plugin.settings.periodicNotes.daily = {
        enabled: true, pattern: "[Ranges]/YYYY-MM-DD[ - 2026-05-20]", templatePath,
      };
      plugin.settings.periodicNotes.weekly.enabled = true;
      const runtime = (plugin as unknown as { runtime: ChronoRuntime }).runtime;
      const creation = kind === "periodic"
        ? runtime.periodicNoteCommands.openOrCreate({
            date: { year: 2026, month: 5, day: 18 }, noteType: "daily", cascade: true,
          }, plugin.settings)
        : runtime.intervalNoteCommands.openOrCreate({
            start: { year: 2026, month: 5, day: 18 },
            end: { year: 2026, month: 5, day: 20 }, folder: "Ranges",
          }, { locale: "en", templateEngine: "templater", templatePath });
      const stopped = expect(creation).rejects.toMatchObject({ retainedCreatedNote: true });
      await vi.waitFor(() => expect(templater.parse_template).toHaveBeenCalledOnce());
      const createdPath = create.mock.calls[0]![0];
      const initial = contents.get(createdPath);
      // The other command targets the same path after Vault.create but before render completes.
      const joining = kind === "periodic"
        ? runtime.intervalNoteCommands.openOrCreate({
            start: { year: 2026, month: 5, day: 18 },
            end: { year: 2026, month: 5, day: 20 }, folder: "Ranges",
          }, { locale: "en", templateEngine: "templater", templatePath })
        : runtime.periodicNoteCommands.openOrCreate({
            date: { year: 2026, month: 5, day: 18 }, noteType: "daily",
          }, plugin.settings);
      const joined = joining.then(() => "opened", () => "stopped");
      plugin.unload();
      rendered.resolve("# stale output");
      await stopped;
      expect(await joined).toBe("stopped");
      expect(contents.get(createdPath)).toBe(initial);
      expect(files.has(createdPath)).toBe(true);
      expect(create).toHaveBeenCalledOnce();
      expect(process).not.toHaveBeenCalled();
      expect(openFile).not.toHaveBeenCalled();
      expect(plugin.app.workspace.revealLeaf).not.toHaveBeenCalled();
      expect(plugin.app.workspace.setActiveLeaf).not.toHaveBeenCalled();
      expect(lifecycle.files_with_pending_templates.size).toBe(0);
      expect(lifecycle.end_templater_task).toHaveBeenCalledExactlyOnceWith(createdPath);

      const freshPlugin = new ChronoNotesPlugin(plugin.app, plugin.manifest);
      await freshPlugin.onload();
      const freshRuntime = (freshPlugin as unknown as { runtime: ChronoRuntime }).runtime;
      const freshCreation = kind === "periodic"
        ? freshRuntime.periodicNoteCommands.openOrCreate({
            date: { year: 2026, month: 5, day: 19 }, noteType: "daily",
          }, plugin.settings)
        : freshRuntime.intervalNoteCommands.openOrCreate({
            start: { year: 2026, month: 5, day: 19 },
            end: { year: 2026, month: 5, day: 21 }, folder: "Ranges",
          }, { locale: "en", templateEngine: "templater", templatePath });
      await expect(freshCreation).resolves.toMatchObject({ status: "opened", created: true });
      expect(process).toHaveBeenCalledOnce();
      expect(openFile).toHaveBeenCalledOnce();
      expect(contents.get(createdPath)).toBe(initial);
      freshPlugin.unload();
    },
  );

  it("registers the composition root and releases every registered runtime resource", async () => {
    const existingPopoutDocument = {} as Document;
    mocks.state.workspaceAllLeaves.push({
      view: { containerEl: { ownerDocument: existingPopoutDocument } },
    });
    const plugin = createPlugin();
    await plugin.onload();

    expect(mocks.state.commands.map(({ id }) => id).sort()).toEqual([
      "jump-to-date",
      "open-calendar",
      "open-century-note",
      "open-daily-note",
      "open-decadal-note",
      "open-mini-calendar",
      "open-monthly-note",
      "open-quarterly-note",
      "open-range-note-list",
      "open-weekly-note",
      "open-yearly-note",
    ]);
    expect(mocks.state.views).toHaveLength(1);
    expect(mocks.state.ribbons).toHaveLength(1);
    expect(mocks.state.settingTabs).toHaveLength(1);
    expect(mocks.state.navbarInstances).toHaveLength(1);
    expect(mocks.state.propertiesDateDisplayInstances).toHaveLength(1);
    expect(mocks.state.propertiesDateDocumentInstances).toHaveLength(1);
    expect(mocks.state.propertiesDateDisplayInstances[0]).toMatchObject({
      initialSettings: {
        locale: "en",
        dateFormat: "system",
        timeFormat: "system",
        dateCustomFormat: "YYYY-MM-DD dddd",
        timeCustomFormat: "HH:mm",
      },
    });
    expect(mocks.state.propertiesDateDisplayInstances[0]?.addDocument).toHaveBeenCalledTimes(2);
    expect(mocks.state.propertiesDateDisplayInstances[0]?.addDocument)
      .toHaveBeenCalledWith(existingPopoutDocument);
    const openedPopoutDocument = {} as Document;
    mocks.state.workspaceCallbacks.get("window-open")?.[0]?.(
      undefined,
      { document: openedPopoutDocument },
    );
    expect(mocks.state.propertiesDateDocumentInstances[0]?.addDocument)
      .toHaveBeenCalledWith(openedPopoutDocument);
    mocks.state.workspaceCallbacks.get("window-close")?.[0]?.(
      undefined,
      { document: openedPopoutDocument },
    );
    expect(mocks.state.propertiesDateDocumentInstances[0]?.removeDocument)
      .toHaveBeenCalledWith(openedPopoutDocument);
    mocks.state.workspaceCallbacks.get("css-change")?.[0]?.();
    expect(mocks.state.propertiesDateDisplayInstances[0]?.refreshAll).toHaveBeenCalledOnce();
    expect(plugin.noteIndex).not.toBeNull();
    expect(plugin.icsEventIndex).not.toBeNull();

    const noteIndex = plugin.noteIndex;
    const icsEventIndex = plugin.icsEventIndex;
    if (noteIndex === null || icsEventIndex === null) {
      throw new Error("Expected both indexes to be composed.");
    }
    const stopNotes = vi.spyOn(noteIndex, "stop");
    const stopIcs = vi.spyOn(icsEventIndex, "stop");
    const navbar = mocks.state.navbarInstances[0];
    if (navbar === undefined) throw new Error("Expected the navbar to be composed.");

    mocks.state.layoutReadyCallbacks[0]?.();
    mocks.state.workspaceCallbacks.get("active-leaf-change")?.[0]?.();
    expect(navbar.update).toHaveBeenCalledTimes(2);
    expect(mocks.state.noteListPaths).not.toHaveBeenCalled();
    plugin.openIntervalNoteList();

    plugin.unload();

    expect(mocks.state.settingsTabInstances[0]?.disposeOnUnload)
      .toHaveBeenCalledOnce();
    expect(stopNotes).toHaveBeenCalledOnce();
    expect(stopIcs).toHaveBeenCalledOnce();
    expect(navbar.unmount).toHaveBeenCalledOnce();
    expect(mocks.state.propertiesDateDisplayInstances[0]?.dispose).toHaveBeenCalledOnce();
    expect(mocks.state.propertiesDateDocumentInstances[0]?.dispose).toHaveBeenCalledOnce();
    expect(mocks.state.noteSourceUnsubscribes[0]).toHaveBeenCalledOnce();
    expect(mocks.state.removedViews).toEqual(["chrono-notes-calendar"]);
    expect(mocks.state.removedCommands).toHaveLength(mocks.state.commands.length);
    expect(mocks.state.removedRibbons).toHaveLength(1);
    expect(mocks.state.removedSettingTabs).toEqual(mocks.state.settingTabs);
    expect(mocks.state.eventUnsubscribes.every((unsubscribe) =>
      unsubscribe.mock.calls.length === 1)).toBe(true);
    expect(plugin.noteIndex).toBeNull();
    expect(plugin.icsEventIndex).toBeNull();

    mocks.state.layoutReadyCallbacks.forEach((callback) => callback());
    mocks.state.workspaceCallbacks.get("active-leaf-change")?.forEach((callback) => callback());
    mocks.state.vaultCallbacks.get("rename")?.forEach((callback) => callback());
    expect(navbar.update).toHaveBeenCalledTimes(2);
    expect(navbar.handleFileRename).not.toHaveBeenCalled();
  });

  it("opens the plugin settings root without claiming a nested range-page deep link", async () => {
    const plugin = createPlugin();
    await plugin.onload();
    plugin.openIntervalNoteList();
    const modalHost = mocks.state.intervalModalHosts[0] as {
      openRangeSettings(): void;
    } | undefined;
    if (modalHost === undefined) throw new Error("Expected the interval modal host.");

    modalHost.openRangeSettings();

    expect(mocks.state.settingsTabInstances[0]?.activate).not.toHaveBeenCalled();
    expect(openObsidianPluginSettings).toHaveBeenCalledWith(
      plugin.app,
      "chrono-notes",
    );
    plugin.unload();
  });

  it("rolls back already attached Properties documents when a later leaf fails", async () => {
    const failingDocument = {} as Document;
    mocks.state.propertiesDateDocumentFailure = failingDocument;
    mocks.state.workspaceAllLeaves.push({
      view: { containerEl: { ownerDocument: failingDocument } },
    });
    const plugin = createPlugin();

    await expect(plugin.onload()).rejects.toThrow(
      "injected Properties document setup failure",
    );

    const documents = mocks.state.propertiesDateDocumentInstances[0];
    const display = mocks.state.propertiesDateDisplayInstances[0];
    expect(documents?.addDocument).toHaveBeenCalledTimes(2);
    expect(documents?.dispose).toHaveBeenCalledOnce();
    expect(display?.dispose).toHaveBeenCalledOnce();
    expect(plugin.noteIndex).toBeNull();
    expect(plugin.icsEventIndex).toBeNull();
  });

  it("reveals the calendar once when a newer request finishes first", async () => {
    const plugin = createPlugin();
    await plugin.onload();
    const first = mocks.createDeferred<void>();
    const second = mocks.createDeferred<void>();
    const leaf = {
      getViewState: () => ({ type: "chrono-notes-calendar" }),
      setViewState: vi.fn().mockReturnValueOnce(first.promise).mockReturnValueOnce(second.promise),
    };
    Object.assign(plugin.app.workspace, { getRightLeaf: () => leaf });
    const command = mocks.state.commands.find(({ id }) => id === "open-calendar") as {
      id: string; name: string; callback(): void;
    };
    command.callback();
    command.callback();
    second.resolve();
    await second.promise;
    expect(plugin.app.workspace.revealLeaf).toHaveBeenCalledExactlyOnceWith(leaf);
    first.resolve();
    await first.promise;
    expect(plugin.app.workspace.revealLeaf).toHaveBeenCalledTimes(1);
    plugin.unload();
  });

  it("does not migrate settings from a delayed load after unload", async () => {
    const pending = mocks.createDeferred<unknown>();
    mocks.state.loadData.mockReturnValue(pending.promise);
    const plugin = createPlugin();
    const loading = plugin.onload();
    plugin.unload();
    pending.resolve({ schemaVersion: 15, firstUseGuideSeen: true });
    await loading;
    expect(mocks.state.saveData).not.toHaveBeenCalled();
    expect(mocks.state.views).toHaveLength(0);
  });

  it.each(["unload", "repurpose"] as const)(
    "does not reveal a stale calendar tab after %s while its view is opening", async (reason) => {
      const plugin = createPlugin();
      await plugin.onload();
      const opening = mocks.createDeferred<void>();
      let type = "chrono-notes-calendar";
      const setViewState = vi.fn(() => opening.promise);
      const leaf = { getViewState: () => ({ type }), setViewState };
      Object.assign(plugin.app.workspace, { getRightLeaf: () => leaf });
      const command = mocks.state.commands.find(({ id }) => id === "open-calendar") as { id: string; name: string; callback(): void };
      command.callback();
      expect(setViewState).toHaveBeenCalledOnce();
      if (reason === "unload") plugin.unload();
      else type = "markdown";
      opening.resolve();
      await opening.promise;
      expect(plugin.app.workspace.revealLeaf).not.toHaveBeenCalled();
      plugin.unload();
    },
  );

  it("persists a migrated released configuration before composing the runtime", async () => {
    mocks.state.loadData.mockResolvedValue({
      schemaVersion: 15,
      firstUseGuideSeen: true,
      calendarOverlays: ["persian", "islamic-umalqura"],
      todoAnnotationMode: "hole",
      periodicNotes: {
        daily: {
          enabled: true,
          pattern: "'Daily'/yyyy-MM-dd/yyyy-MM-dd",
          templatePath: "",
        },
      },
    });
    const plugin = createPlugin();

    await plugin.onload();

    expect(mocks.state.saveData).toHaveBeenCalledOnce();
    expect(mocks.state.saveData).toHaveBeenCalledWith(expect.objectContaining({
      schemaVersion: SETTINGS_SCHEMA_VERSION,
      createMissingPeriodicNotesFromLinks: true,
      calendarExtensions: ["persian", "islamic-umalqura"],
      showTaskProgress: true,
      periodicNotes: expect.objectContaining({
        daily: expect.objectContaining({
          pattern: "[Daily]/YYYY-MM-DD/YYYY-MM-DD",
        }),
      }),
    }));
    plugin.unload();
  });

  it("writes first-install selections once, then preserves cleared slots across language changes and reloads", async () => {
    mocks.state.loadData.mockResolvedValue(null);
    mocks.state.appLanguage = "zh-HK";
    const plugin = createPlugin();
    await plugin.onload();
    expect(mocks.state.saveData).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({
      calendarExtensions: ["chinese-lunar"], holidayRegions: [],
    }));

    plugin.settings.calendarExtensions = [];
    await plugin.saveSettings();
    const stored = mocks.state.saveData.mock.lastCall?.[0];
    plugin.unload();

    mocks.state.appLanguage = "zh";
    mocks.state.loadData.mockResolvedValue(stored);
    const reopened = createPlugin();
    await reopened.onload();
    expect(reopened.settings.calendarExtensions).toEqual([]);
    expect(mocks.state.saveData).toHaveBeenCalledTimes(2);
    reopened.unload();
  });

  it("shows kyureki and a Japanese holiday on first use, then keeps both cleared on a different-language host", async () => {
    let data: string | null = null;
    mocks.state.loadData.mockImplementation(async () => data === null ? null : JSON.parse(data));
    mocks.state.saveData.mockImplementation(async (settings) => { data = JSON.stringify(settings); });
    mocks.state.appLanguage = "ja";

    const dayInVault = (plugin: ChronoNotesPlugin) => {
      const notes = plugin.noteIndex?.getSnapshot();
      const ics = plugin.getIcsSnapshot();
      if (!notes || !ics) throw new Error("Calendar indexes were not initialized");
      return selectCalendarDay({ year: 2026, month: 9, day: 22 }, notes, ics, {
        ...plugin.settings,
        locale: plugin.getTranslator().locale,
        daily: plugin.settings.periodicNotes.daily,
        heatmap: null,
      });
    };
    const japanese = createPlugin();
    await japanese.onload();
    expect(mocks.state.saveData).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({
      calendarExtensions: ["japanese-lunisolar"], holidayRegions: ["jp"],
    }));
    expect(dayInVault(japanese)).toMatchObject({
      calendarExtensions: [{ id: "japanese-lunisolar", dateText: "12" }],
      holidays: [{ region: "jp", name: "国民の休日" }],
      regionalMarker: { kind: "holiday", region: "jp" },
    });

    japanese.settings.calendarExtensions = [];
    japanese.settings.holidayRegions = [];
    await japanese.saveSettings();
    japanese.unload();
    mocks.state.appLanguage = "zh-MO";
    const reopened = createPlugin();
    await reopened.onload();
    expect(dayInVault(reopened)).toMatchObject({
      calendarExtensions: [], holidays: [], regionalMarker: null,
    });
    expect(mocks.state.saveData).toHaveBeenCalledTimes(2);
    reopened.unload();
  });

  it.each([
    ["zh-MO", ["mo", "tw", "hk"]],
    ["zh-HK", ["hk", "tw", "mo"]],
    ["zh-TW", ["tw", "hk", "mo"]],
  ] as const)("orders Traditional Chinese region choices using the host's raw %s tag", async (hostLocale, expected) => {
    mocks.state.appLanguage = hostLocale;
    const plugin = createPlugin();
    await plugin.onload();
    const translator = plugin.getTranslator();
    expect(translator.locale).toBe("zh-TW");
    expect(getCalendarOptionsForLanguage(translator.languageTag).regions.slice(0, 3).map(({ id }) => id))
      .toEqual(expected);
    plugin.unload();
  });

  it.each([
    { calendarExtensions: [], holidayRegions: [] },
    { calendarExtensions: ["chinese-lunar"], holidayRegions: ["cn", "sg"] },
    { calendarExtensions: ["hebrew", "persian"], holidayRegions: ["sg"] },
  ])("preserves saved schema 20 selections without reapplying recommendations: %j", async (choices) => {
    mocks.state.appLanguage = "ja";
    mocks.state.loadData.mockResolvedValue({ schemaVersion: 20, ...choices });
    const plugin = createPlugin();
    await plugin.onload();
    expect(plugin.settings).toMatchObject(choices);
    expect(mocks.state.saveData).toHaveBeenCalledExactlyOnceWith(expect.objectContaining(choices));
    plugin.unload();
  });

  it("keeps migrated runtime settings usable when persistence fails", async () => {
    mocks.state.loadData.mockResolvedValue({
      schemaVersion: 16,
      firstUseGuideSeen: true,
      periodicNotes: {
        weekly: {
          enabled: true,
          pattern: "'Weekly'/kkkk-'W'WW",
          templatePath: "",
        },
      },
    });
    mocks.state.saveData.mockRejectedValue(new Error("disk full"));
    const error = vi.spyOn(console, "error").mockImplementation(() => undefined);
    const plugin = createPlugin();

    await expect(plugin.onload()).resolves.toBeUndefined();

    expect(plugin.settings.schemaVersion).toBe(SETTINGS_SCHEMA_VERSION);
    expect(plugin.settings.periodicNotes.weekly.pattern).toBe("[Weekly]/GGGG-[W]WW");
    expect(error).toHaveBeenCalledWith(
      "Chrono Notes: failed to persist initialized settings",
      expect.any(Error),
    );
    plugin.unload();
  });

  it("refreshes command and ribbon labels when the interface language changes", async () => {
    const plugin = createPlugin();
    await plugin.onload();

    const command = mocks.state.commands.find(({ id }) => id === "open-calendar");
    expect(command?.name).toBe("Open calendar");
    expect(mocks.state.ribbons).toEqual(["Open Chrono Notes"]);

    plugin.settings.locale = "zh-CN";
    await plugin.saveSettings();

    expect(command?.name).toBe("打开日历");
    expect(mocks.state.ribbonElements[0]?.attributes.get("aria-label"))
      .toBe("打开 Chrono Notes");
    expect(mocks.state.ribbonElements[0]?.attributes.get("title"))
      .toBe("打开 Chrono Notes");
  });

  it("refreshes prefixed host commands in place across language round trips", async () => {
    mocks.state.prefixCommands = true;
    const plugin = createPlugin();
    await plugin.onload();
    const commands = [...mocks.state.commands];
    const initialNames = commands.map(({ name }) => name);
    const initialIds = commands.map(({ id }) => id);
    expect(commands).toHaveLength(11);
    expect(initialNames.every((name) => name.startsWith("Chrono Notes: "))).toBe(true);

    plugin.settings.locale = "zh-CN";
    await plugin.saveSettings();
    expect(commands.every((command, index) => command.name !== initialNames[index])).toBe(true);
    expect(commands.find(({ id }) => id === "chrono-notes:open-calendar")?.name)
      .toBe("Chrono Notes: 打开日历");

    plugin.settings.locale = "en";
    await plugin.saveSettings();
    expect(commands.map(({ name }) => name)).toEqual(initialNames);
    expect(mocks.state.commands.map(({ id }) => id)).toEqual(initialIds);
    expect(mocks.state.commands).toHaveLength(commands.length);
    for (const [index, command] of commands.entries()) {
      expect(mocks.state.commands[index]).toBe(command);
    }
    expect(mocks.state.ribbonElements[0]?.attributes.get("aria-label"))
      .toBe("Open Chrono Notes");
    plugin.unload();
  });

  it("resolves Auto from Obsidian's configured language instead of the system locale", async () => {
    mocks.state.appLanguage = "ar";
    vi.stubGlobal("navigator", { language: "zh-CN" });
    const plugin = createPlugin();

    await plugin.onload();

    expect(plugin.getTranslator()).toMatchObject({
      locale: "ar",
      direction: "rtl",
    });
    plugin.unload();
  });

  it("starts indexing only on demand and reports a startup failure without blocking UI", async () => {
    const plugin = createPlugin();
    mocks.state.noteListPaths.mockImplementation(() => {
      throw new Error("list failed");
    });
    const error = vi.spyOn(console, "error").mockImplementation(() => undefined);

    await plugin.onload();
    expect(mocks.state.noteListPaths).not.toHaveBeenCalled();
    expect(mocks.state.views).toHaveLength(1);
    expect(mocks.state.commands).not.toHaveLength(0);

    mocks.state.layoutReadyCallbacks[0]?.();
    await Promise.resolve();
    expect(mocks.state.noteListPaths).not.toHaveBeenCalled();
    expect(plugin.getNoteIndexStatus()?.active).toBe(false);

    plugin.openIntervalNoteList();
    plugin.openIntervalNoteList();
    await vi.waitFor(() => expect(mocks.state.noteListPaths).toHaveBeenCalledOnce());
    expect(mocks.state.noteSourceUnsubscribes[0]).toHaveBeenCalledOnce();
    await vi.waitFor(() => expect(error).toHaveBeenCalledWith(
      "Chrono Notes: deferred indexing failed",
      expect.any(Error),
    ));
    expect(plugin.noteIndex).not.toBeNull();
    expect(plugin.icsEventIndex).not.toBeNull();

    plugin.unload();
    error.mockRestore();
  });

  it("rebuilds and indexes new files while a read from the stopped index is still pending", async () => {
    const obsolete = mocks.createDeferred<string>();
    mocks.state.noteListPaths.mockReturnValue(["A.md"]);
    mocks.state.noteRead.mockReturnValueOnce(obsolete.promise).mockResolvedValue("current");
    const plugin = createPlugin();
    await plugin.onload();
    const index = plugin.noteIndex!;
    const start = vi.spyOn(index, "start");
    plugin.openIntervalNoteList();
    await vi.waitFor(() => expect(mocks.state.noteRead).toHaveBeenCalledOnce());
    const firstStart = start.mock.results[0]!.value;
    try {
      await plugin.rebuildNoteIndexCache();
      expect(index.get("A.md")).toMatchObject({ note: { preview: "current" } });

      mocks.state.noteListPaths.mockReturnValue(["A.md", "B.md"]);
      mocks.state.noteEventListeners.at(-1)?.({ type: "create", path: "B.md" });
      await vi.waitFor(() => expect(index.getStatus()).toMatchObject({
        readiness: "ready", noteCount: 2, errorCount: 0,
      }));
      const current = index.getSnapshot();
      obsolete.resolve("obsolete");
      await firstStart;
      expect(index.getSnapshot()).toBe(current);
    } finally {
      obsolete.resolve("obsolete");
      plugin.unload();
    }
  });

  it("serializes a current-Vault cache clear with a full note-index rebuild", async () => {
    mocks.state.noteListPaths.mockReturnValue(["ready.md"]);
    mocks.state.noteRead.mockResolvedValue("# Ready");
    const plugin = createPlugin();
    await plugin.onload();
    plugin.openIntervalNoteList();
    const index = plugin.noteIndex;
    if (index === null) throw new Error("Expected a NoteIndex.");
    await vi.waitFor(() => expect(index.getSnapshot().readiness).toBe("ready"));
    const stop = vi.spyOn(index, "stop");
    const clearCache = vi.spyOn(index, "clearCacheWhileStopped");
    const start = vi.spyOn(index, "start");
    const persist = vi.spyOn(index, "persistCacheNow");
    const listener = vi.fn();
    const rebuildStates: boolean[] = [];
    plugin.subscribeNoteIndex(() => {
      rebuildStates.push(plugin.getNoteIndexStatus()?.rebuildingCache ?? false);
      listener();
    });

    const first = plugin.rebuildNoteIndexCache();
    const second = plugin.rebuildNoteIndexCache();
    await Promise.all([first, second]);
    await plugin.rebuildNoteIndexCache();

    expect(stop).toHaveBeenCalledTimes(2);
    expect(clearCache).toHaveBeenCalledTimes(2);
    expect(start).toHaveBeenCalledTimes(2);
    expect(persist).toHaveBeenCalledTimes(2);
    expect(listener).toHaveBeenCalled();
    expect(rebuildStates).toContain(true);
    expect(rebuildStates.at(-1)).toBe(false);
    expect(mocks.state.noteSourceUnsubscribes).toHaveLength(3);
    expect(mocks.state.noteSourceUnsubscribes.slice(0, 2).every(
      (unsubscribe) => unsubscribe.mock.calls.length === 1,
    )).toBe(true);
    expect(index.getSnapshot().readiness).toBe("ready");
    plugin.unload();
  });

  it("runs periodic-note navigation before the deferred note index is ready", async () => {
    const plugin = createPlugin();
    await plugin.onload();
    const noteIndex = plugin.noteIndex;
    const runtime = (plugin as unknown as { runtime: ChronoRuntime | null }).runtime;
    if (noteIndex === null || runtime === null) {
      throw new Error("Expected the runtime and note index to be composed.");
    }
    expect(noteIndex.getSnapshot().readiness).toBe("indexing");
    const openOrCreate = vi.spyOn(runtime.periodicNoteCommands, "openOrCreate")
      .mockResolvedValue({
        status: "opened",
        path: "Daily/2026-08-28.md",
        created: false,
        cascade: [],
      });
    const openPeriodicNote = (
      plugin as unknown as {
        openPeriodicNote(
          date: { year: number; month: number; day: number },
          noteType: "daily",
          target: "default",
        ): Promise<void>;
      }
    ).openPeriodicNote.bind(plugin);

    await openPeriodicNote(
      { year: 2026, month: 8, day: 28 },
      "daily",
      "default",
    );

    expect(openOrCreate).toHaveBeenCalledOnce();
    expect(openOrCreate).toHaveBeenCalledWith(
      expect.objectContaining({
        date: { year: 2026, month: 8, day: 28 },
        noteType: "daily",
        target: "default",
      }),
      expect.objectContaining({
        periodicNotes: plugin.settings.periodicNotes,
      }),
    );
    expect(mocks.state.noteListPaths).not.toHaveBeenCalled();
    plugin.unload();
  });

  it("allows an explicit cache rebuild before any feature starts the index", async () => {
    const plugin = createPlugin();
    await plugin.onload();
    expect(plugin.getNoteIndexStatus()?.active).toBe(false);

    await plugin.rebuildNoteIndexCache();

    expect(mocks.state.noteListPaths).toHaveBeenCalledOnce();
    expect(plugin.getNoteIndexStatus()).toMatchObject({
      active: true, readiness: "ready", rebuildingCache: false,
    });
    plugin.unload();
  });

  it("restores the source subscription when clearing the cache fails", async () => {
    const plugin = createPlugin();
    await plugin.onload();
    plugin.openIntervalNoteList();
    const index = plugin.noteIndex;
    if (index === null) throw new Error("Expected a NoteIndex.");
    await vi.waitFor(() => expect(index.getSnapshot().readiness).toBe("ready"));
    const cacheError = new Error("clear failed");
    vi.spyOn(index, "clearCacheWhileStopped").mockRejectedValueOnce(cacheError);
    const start = vi.spyOn(index, "start");
    const persist = vi.spyOn(index, "persistCacheNow");

    await expect(plugin.rebuildNoteIndexCache()).rejects.toBe(cacheError);

    expect(start).toHaveBeenCalledOnce();
    expect(persist).not.toHaveBeenCalled();
    expect(index.getStatus().active).toBe(true);
    expect(index.getSnapshot().readiness).toBe("ready");
    expect(mocks.state.noteSourceUnsubscribes).toHaveLength(2);
    expect(mocks.state.noteSourceUnsubscribes[0]).toHaveBeenCalledOnce();
    plugin.unload();
  });

  it("normalizes a non-Error cache failure while restoring the index", async () => {
    const plugin = createPlugin();
    await plugin.onload();
    plugin.openIntervalNoteList();
    const index = plugin.noteIndex;
    if (index === null) throw new Error("Expected a NoteIndex.");
    await vi.waitFor(() => expect(index.getSnapshot().readiness).toBe("ready"));
    vi.spyOn(index, "clearCacheWhileStopped").mockRejectedValueOnce("clear failed");

    await expect(plugin.rebuildNoteIndexCache()).rejects.toMatchObject({
      message: "Failed to clear NoteIndex cache",
      cause: "clear failed",
    });

    expect(index.getStatus().active).toBe(true);
    expect(mocks.state.noteSourceUnsubscribes).toHaveLength(2);
    plugin.unload();
  });

  it("retries one failed rebuild start and restores the source subscription", async () => {
    const plugin = createPlugin();
    await plugin.onload();
    plugin.openIntervalNoteList();
    const index = plugin.noteIndex;
    if (index === null) throw new Error("Expected a NoteIndex.");
    await vi.waitFor(() => expect(index.getSnapshot().readiness).toBe("ready"));
    const startError = new Error("transient start failure");
    const start = vi.spyOn(index, "start").mockRejectedValueOnce(startError);
    const persist = vi.spyOn(index, "persistCacheNow");
    const consoleError = vi.spyOn(console, "error").mockImplementation(() => undefined);

    await expect(plugin.rebuildNoteIndexCache()).resolves.toBeUndefined();

    expect(start).toHaveBeenCalledTimes(2);
    expect(persist).toHaveBeenCalledOnce();
    expect(index.getStatus().active).toBe(true);
    expect(index.getSnapshot().readiness).toBe("ready");
    expect(mocks.state.noteSourceUnsubscribes).toHaveLength(2);
    expect(consoleError).toHaveBeenCalledWith(
      "Chrono Notes: recovered a failed NoteIndex cache rebuild start",
      startError,
    );
    plugin.unload();
    consoleError.mockRestore();
  });

  it("keeps the rebuilt index active while surfacing an immediate cache-save failure", async () => {
    const plugin = createPlugin();
    await plugin.onload();
    plugin.openIntervalNoteList();
    const index = plugin.noteIndex;
    if (index === null) throw new Error("Expected a NoteIndex.");
    await vi.waitFor(() => expect(index.getSnapshot().readiness).toBe("ready"));
    const saveError = new Error("save failed");
    vi.spyOn(index, "persistCacheNow").mockRejectedValueOnce(saveError);

    await expect(plugin.rebuildNoteIndexCache()).rejects.toBe(saveError);

    expect(index.getStatus().active).toBe(true);
    expect(index.getSnapshot().readiness).toBe("ready");
    plugin.unload();
  });

  it("does not restart a cache rebuild after plugin unload", async () => {
    const plugin = createPlugin();
    await plugin.onload();
    plugin.openIntervalNoteList();
    const index = plugin.noteIndex;
    if (index === null) throw new Error("Expected a NoteIndex.");
    await vi.waitFor(() => expect(index.getSnapshot().readiness).toBe("ready"));
    const clearing = mocks.createDeferred<void>();
    vi.spyOn(index, "clearCacheWhileStopped").mockReturnValue(clearing.promise);
    const start = vi.spyOn(index, "start");

    const rebuilding = plugin.rebuildNoteIndexCache();
    await vi.waitFor(() => expect(index.getStatus().active).toBe(false));
    plugin.unload();
    clearing.resolve(undefined);
    await rebuilding;

    expect(start).not.toHaveBeenCalled();
    expect(plugin.noteIndex).toBeNull();
  });

  it("synchronizes open calendar views to the active periodic note", async () => {
    const plugin = createPlugin();
    await plugin.onload();
    plugin.settings.periodicNotes.daily = {
      enabled: true,
      pattern: "[Daily]/YYYY-MM-DD",
      templatePath: "",
    };
    plugin.settings.periodicNotes.monthly = {
      enabled: true,
      pattern: "[Monthly]/YYYY-MM",
      templatePath: "",
    };
    const registration = mocks.state.views[0];
    if (registration === undefined) throw new Error("Expected calendar view");
    mocks.state.activeFilePath = "Daily/2026-07-22.md";
    const view = registration.creator({}) as InstanceType<
      typeof mocks.MockChronoNotesView
    >;
    expect((view.host as { getActivePeriodicNote(): unknown }).getActivePeriodicNote()).toMatchObject({
      date: { year: 2026, month: 7, day: 22 },
      noteType: "daily",
    });
    expect(view.syncToPeriodicNote).not.toHaveBeenCalled();
    mocks.state.workspaceLeaves.push({ view });

    mocks.state.workspaceCallbacks.get("file-open")?.[0]?.({
      path: "Daily/2026-07-16.md",
    });
    expect(view.syncToPeriodicNote).toHaveBeenLastCalledWith(
      { year: 2026, month: 7, day: 16 },
      "daily",
    );

    const monthly = new mocks.MockFileView({ path: "Monthly/2026-04.md" });
    mocks.state.activeFileView = monthly;
    mocks.state.workspaceCallbacks.get("active-leaf-change")?.[0]?.({ view: monthly });
    expect(view.syncToPeriodicNote).toHaveBeenLastCalledWith(
      { year: 2026, month: 4, day: 1 },
      "monthly",
    );

    mocks.state.activeFilePath = "Other/note.md";
    mocks.state.workspaceCallbacks.get("file-open")?.[0]?.({
      path: "Other/note.md",
    });
    expect(view.syncToPeriodicNote).toHaveBeenCalledTimes(2);
    plugin.unload();
  });

  it("keeps an explicit calendar jump when a non-file leaf activates with a recent-file fallback", async () => {
    const plugin = createPlugin();
    await plugin.onload();
    plugin.settings.periodicNotes.decadal = {
      enabled: true,
      pattern: "[Decades]/DEC[s]",
      templatePath: "",
    };
    const registration = mocks.state.views[0];
    if (registration === undefined) throw new Error("Expected calendar view");
    mocks.state.activeFilePath = "Decades/0000s.md";
    const decade = new mocks.MockFileView({ path: "Decades/0000s.md" });
    mocks.state.activeFileView = decade;
    const view = registration.creator({}) as InstanceType<typeof mocks.MockChronoNotesView>;
    const calendarLeaf = { view, getViewState: () => ({ type: registration.type }) };
    mocks.state.workspaceLeaves.push(calendarLeaf);
    expect((view.host as { getActivePeriodicNote(): unknown }).getActivePeriodicNote()).toMatchObject({
      date: { year: 0, month: 1, day: 1 },
      noteType: "decadal",
    });
    expect(view.syncToPeriodicNote).not.toHaveBeenCalled();

    const command = mocks.state.commands.find(({ id }) => id === "jump-to-date") as {
      id: string; name: string; callback(): void;
    };
    command.callback();
    const onSelect = mocks.state.jumpToDateSelect;
    if (onSelect === null) throw new Error("Expected Jump to date modal");
    await onSelect({ year: 9999, month: 12, day: 31 });
    expect(view.jumpToDate).toHaveBeenCalledExactlyOnceWith({ year: 9999, month: 12, day: 31 });

    mocks.state.activeFileView = null;
    expect(plugin.app.workspace.getActiveFile()?.path).toBe("Decades/0000s.md");
    mocks.state.workspaceCallbacks.get("active-leaf-change")?.[0]?.(calendarLeaf);
    expect(view.syncToPeriodicNote).not.toHaveBeenCalled();
    plugin.unload();
  });

  it("coalesces workspace file notifications until the file view or file changes", async () => {
    const plugin = createPlugin();
    await plugin.onload();
    plugin.settings.periodicNotes.daily = {
      enabled: true,
      pattern: "[Daily]/YYYY-MM-DD",
      templatePath: "",
    };
    const registration = mocks.state.views[0];
    if (registration === undefined) throw new Error("Expected calendar view");
    const view = registration.creator({}) as InstanceType<typeof mocks.MockChronoNotesView>;
    const calendarLeaf = { view };
    mocks.state.workspaceLeaves.push(calendarLeaf);
    const onLeaf = mocks.state.workspaceCallbacks.get("active-leaf-change")?.[0];
    const onFile = mocks.state.workspaceCallbacks.get("file-open")?.[0];
    if (onLeaf === undefined || onFile === undefined) throw new Error("Expected workspace events");

    const note = { path: "Daily/2026-07-16.md" };
    const noteView = new mocks.MockFileView(note);
    const noteLeaf = { view: noteView };
    mocks.state.activeFileView = noteView;
    onLeaf(noteLeaf);
    onFile(note);
    onFile(note);
    expect(view.syncToPeriodicNote).toHaveBeenCalledExactlyOnceWith(
      { year: 2026, month: 7, day: 16 }, "daily",
    );

    mocks.state.activeFileView = null;
    onLeaf(calendarLeaf);
    mocks.state.activeFileView = noteView;
    onLeaf(noteLeaf);
    expect(view.syncToPeriodicNote).toHaveBeenCalledTimes(2);
    expect(view.syncToPeriodicNote).toHaveBeenLastCalledWith(
      { year: 2026, month: 7, day: 16 }, "daily",
    );

    const nextNote = { path: "Daily/2026-07-17.md" };
    noteView.file = nextNote;
    onFile(nextNote);
    onLeaf(noteLeaf);
    expect(view.syncToPeriodicNote).toHaveBeenCalledTimes(3);
    expect(view.syncToPeriodicNote).toHaveBeenLastCalledWith(
      { year: 2026, month: 7, day: 17 }, "daily",
    );

    const embeddedNote = { path: "Daily/2026-07-18.md" };
    onFile(embeddedNote);
    onLeaf(noteLeaf);
    expect(view.syncToPeriodicNote).toHaveBeenCalledTimes(4);
    expect(view.syncToPeriodicNote).toHaveBeenLastCalledWith(
      { year: 2026, month: 7, day: 18 }, "daily",
    );

    mocks.state.activeFileView = null;
    mocks.state.activeFilePath = nextNote.path;
    onLeaf({ view: {} });
    onFile({ path: "Daily/2026-07-19.md" });
    expect(view.syncToPeriodicNote).toHaveBeenCalledTimes(5);
    expect(view.syncToPeriodicNote).toHaveBeenLastCalledWith(
      { year: 2026, month: 7, day: 19 }, "daily",
    );
    plugin.unload();
  });

  it("keeps deferred initial note reads stopped when they settle after unload", async () => {
    const read = mocks.createDeferred<string>();
    mocks.state.noteListPaths.mockReturnValue(["slow.md"]);
    mocks.state.noteRead.mockReturnValue(read.promise);
    const plugin = createPlugin();

    await plugin.onload();
    expect(mocks.state.noteRead).not.toHaveBeenCalled();
    plugin.openIntervalNoteList();
    await vi.waitFor(() => expect(mocks.state.noteRead).toHaveBeenCalledWith("slow.md"));
    plugin.unload();
    read.resolve("# Late note");
    await Promise.resolve();
    await Promise.resolve();

    expect(plugin.noteIndex).toBeNull();
    expect(plugin.icsEventIndex).toBeNull();
    expect(mocks.state.removedViews).toEqual(["chrono-notes-calendar"]);
    expect(mocks.state.removedCommands).toHaveLength(mocks.state.commands.length);
    expect(mocks.state.removedSettingTabs).toEqual(mocks.state.settingTabs);
  });

  it("only reports the ICS refresh that owns the final result", async () => {
    const settings = createDefaultSettings();
    settings.ics = { enabled: true, sources: ["test.ics"] };
    mocks.state.loadData.mockResolvedValue(settings);
    const first = mocks.createDeferred<string>();
    const second = mocks.createDeferred<string>();
    mocks.state.icsRead.mockReturnValueOnce(first.promise).mockReturnValueOnce(second.promise);
    const plugin = createPlugin();
    await plugin.onload();
    const before = mocks.state.notice.mock.calls.length;
    const manual = plugin.refreshIcs();
    await vi.waitFor(() => expect(mocks.state.icsRead).toHaveBeenCalledTimes(1));
    const replacement = plugin.refreshIcs();
    await manual;
    expect(mocks.state.notice.mock.calls.slice(before)).toEqual([]);
    first.resolve("BEGIN:VCALENDAR\r\nEND:VCALENDAR\r\n");
    second.resolve("BEGIN:VCALENDAR\r\nEND:VCALENDAR\r\n");
    await replacement;
    expect(mocks.state.notice.mock.calls.slice(before)).toHaveLength(1);
    plugin.unload();
  });

  it("keeps a late ICS refresh stopped after unload", async () => {
    const read = mocks.createDeferred<string>();
    const settings = createDefaultSettings();
    settings.firstUseGuideSeen = true;
    settings.ics = { enabled: true, sources: ["late.ics"] };
    mocks.state.loadData.mockResolvedValue(settings);
    mocks.state.icsRead.mockReturnValue(read.promise);
    const plugin = createPlugin();
    await plugin.onload();

    mocks.state.layoutReadyCallbacks[0]?.();
    await vi.waitFor(() => expect(mocks.state.icsRead).toHaveBeenCalledWith("late.ics"));
    const index = plugin.icsEventIndex;
    if (index === null) throw new Error("Expected the ICS index to be composed.");
    const listener = vi.fn();
    index.subscribe(listener);
    const versionBeforeUnload = index.getSnapshot().version;

    plugin.unload();
    read.resolve("BEGIN:VCALENDAR\r\nEND:VCALENDAR\r\n");
    await Promise.resolve();
    await Promise.resolve();

    expect(index.getSnapshot().version).toBe(versionBeforeUnload + 1);
    expect(index.getSnapshot()).toMatchObject({
      state: "disabled",
      enabled: false,
      eventCount: 0,
    });
    expect(listener).not.toHaveBeenCalled();
    expect(plugin.icsEventIndex).toBeNull();
  });

  it("refreshes ICS once when the app resumes in a different system time zone", async () => {
    const settings = createDefaultSettings();
    settings.firstUseGuideSeen = true;
    settings.ics = { enabled: true, sources: ["mobile.ics"] };
    mocks.state.loadData.mockResolvedValue(settings);
    const plugin = createPlugin();
    await plugin.onload();
    mocks.state.layoutReadyCallbacks[0]?.();
    const index = plugin.icsEventIndex;
    if (index === null) throw new Error("Expected the ICS index to be composed.");
    await vi.waitFor(() => expect(index.getSnapshot().state).toBe("ready"));
    const refresh = vi.spyOn(index, "refresh");
    const visibilityChange = mocks.state.domCallbacks.get("visibilitychange")?.[0];
    if (visibilityChange === undefined) {
      throw new Error("Expected an ICS visibility-change listener.");
    }

    mocks.state.documentVisibilityState = "hidden";
    mocks.state.localTimeZone = "America/Los_Angeles";
    visibilityChange({ type: "visibilitychange" } as Event);
    expect(refresh).not.toHaveBeenCalled();

    mocks.state.documentVisibilityState = "visible";
    visibilityChange({ type: "visibilitychange" } as Event);
    visibilityChange({ type: "visibilitychange" } as Event);
    await vi.waitFor(() => expect(refresh).toHaveBeenCalledOnce());
    expect(refresh).toHaveBeenCalledWith({
      enabled: true,
      sources: ["mobile.ics"],
      displayZone: "America/Los_Angeles",
    });

    visibilityChange({ type: "visibilitychange" } as Event);
    expect(refresh).toHaveBeenCalledOnce();

    plugin.unload();
    expect(mocks.state.domEventUnsubscribes).toHaveLength(1);
    expect(mocks.state.domEventUnsubscribes.every((unsubscribe) =>
      unsubscribe.mock.calls.length === 1)).toBe(true);
    expect(mocks.state.domCallbacks.get("visibilitychange")).toEqual([]);

    mocks.state.localTimeZone = "Europe/London";
    visibilityChange({ type: "visibilitychange" } as Event);
    expect(refresh).toHaveBeenCalledOnce();
  });

  it("routes each successful settings impact only to its affected consumers", async () => {
    const plugin = createPlugin();
    await plugin.onload();
    plugin.openIntervalNoteList();
    const modalHost = mocks.state.intervalModalHosts[0] as {
      getSettingsRevision(): number;
      subscribeSettings(listener: () => void): () => void;
    } | undefined;
    if (modalHost === undefined) throw new Error("Expected the interval modal host.");

    const view = new mocks.MockChronoNotesView({}, {});
    mocks.state.workspaceLeaves.push({ view });
    const remainingListener = vi.fn();
    modalHost.subscribeSettings(() => {
      throw new Error("listener failed");
    });
    modalHost.subscribeSettings(remainingListener);
    const reportError = vi.spyOn(console, "error").mockImplementation(() => undefined);
    const navbar = mocks.state.navbarInstances[0];
    if (navbar === undefined) throw new Error("Expected the navbar to be composed.");
    const refreshIcs = vi.spyOn(plugin, "refreshIcs");
    const propertiesDateDisplay = mocks.state.propertiesDateDisplayInstances[0];
    if (propertiesDateDisplay === undefined) {
      throw new Error("Expected the Properties date display adapter to be composed.");
    }

    try {
      expect(modalHost.getSettingsRevision()).toBe(0);
      plugin.settings.confirmPeriodicNoteCreation = false;
      await plugin.saveSettings();
      expect(view.refresh).not.toHaveBeenCalled();
      expect(remainingListener).not.toHaveBeenCalled();
      expect(navbar.update).not.toHaveBeenCalled();
      expect(refreshIcs).not.toHaveBeenCalled();
      expect(modalHost.getSettingsRevision()).toBe(0);
      expect(propertiesDateDisplay.setSettings).not.toHaveBeenCalled();

      plugin.settings.propertyDateDisplayFormat = "dmy-slash";
      await plugin.saveSettings();
      expect(propertiesDateDisplay.setSettings).toHaveBeenCalledOnce();
      expect(propertiesDateDisplay.setSettings).toHaveBeenCalledWith({
        locale: "en",
        dateFormat: "dmy-slash",
        timeFormat: "system",
        dateCustomFormat: "YYYY-MM-DD dddd",
        timeCustomFormat: "HH:mm",
      });
      expect(view.refresh).not.toHaveBeenCalled();
      expect(remainingListener).not.toHaveBeenCalled();
      expect(navbar.update).not.toHaveBeenCalled();

      plugin.settings.showTaskProgress = false;
      await plugin.saveSettings();
      expect(view.refresh).toHaveBeenCalledOnce();
      expect(remainingListener).not.toHaveBeenCalled();
      expect(navbar.update).not.toHaveBeenCalled();
      expect(modalHost.getSettingsRevision()).toBe(0);

      plugin.settings.showNoteNavbar = false;
      await plugin.saveSettings();
      expect(view.refresh).toHaveBeenCalledOnce();
      expect(remainingListener).not.toHaveBeenCalled();
      expect(navbar.update).toHaveBeenCalledOnce();
      expect(modalHost.getSettingsRevision()).toBe(0);

      plugin.settings.rangeNotes.customFolder = "Projects";
      await plugin.saveSettings();
      expect(view.refresh).toHaveBeenCalledTimes(2);
      expect(remainingListener).toHaveBeenCalledOnce();
      expect(navbar.update).toHaveBeenCalledTimes(2);
      expect(modalHost.getSettingsRevision()).toBe(1);
      expect(reportError).toHaveBeenCalledWith(
        "Chrono Notes: listener notification failed",
        expect.any(Error),
      );

      plugin.settings.ics = { enabled: true, sources: ["team.ics"] };
      await plugin.saveSettings();
      expect(refreshIcs).toHaveBeenCalledOnce();
      expect(refreshIcs).toHaveBeenCalledWith(
        false,
        expect.objectContaining({
          ics: { enabled: true, sources: ["team.ics"] },
        }),
      );
      expect(view.refresh).toHaveBeenCalledTimes(2);
      expect(remainingListener).toHaveBeenCalledOnce();
      expect(navbar.update).toHaveBeenCalledTimes(2);
      expect(modalHost.getSettingsRevision()).toBe(1);
    } finally {
      refreshIcs.mockRestore();
      reportError.mockRestore();
      plugin.unload();
    }
  });

  it("serializes failed and succeeding saves against the last persisted snapshot", async () => {
    const plugin = createPlugin();
    await plugin.onload();
    const failedSave = mocks.createDeferred<void>();
    const successfulSave = mocks.createDeferred<void>();
    mocks.state.saveData.mockReset();
    mocks.state.saveData
      .mockReturnValueOnce(failedSave.promise)
      .mockReturnValueOnce(successfulSave.promise);
    const view = new mocks.MockChronoNotesView({}, {});
    mocks.state.workspaceLeaves.push({ view });
    const navbar = mocks.state.navbarInstances[0];
    if (navbar === undefined) throw new Error("Expected the navbar to be composed.");

    plugin.settings.showTaskProgress = false;
    const first = plugin.saveSettings();
    plugin.settings.showNoteNavbar = false;
    const second = plugin.saveSettings();
    await Promise.resolve();
    expect(mocks.state.saveData).toHaveBeenCalledOnce();

    failedSave.reject(new Error("disk full"));
    await expect(first).rejects.toThrow("disk full");
    await vi.waitFor(() => expect(mocks.state.saveData).toHaveBeenCalledTimes(2));
    expect(view.refresh).not.toHaveBeenCalled();
    expect(navbar.update).not.toHaveBeenCalled();

    successfulSave.resolve(undefined);
    await second;

    expect(view.refresh).toHaveBeenCalledOnce();
    expect(navbar.update).toHaveBeenCalledOnce();
    plugin.unload();
  });

  it("loads a replacement runtime after every previously accepted settings save settles", async () => {
    let stored = { ...createDefaultSettings(), firstUseGuideSeen: true };
    mocks.state.loadData.mockImplementation(async () => stored);
    const app = createApp() as unknown as App;
    const manifest = { id: "chrono-notes", name: "Chrono Notes" } as PluginManifest;
    const previous = new ChronoNotesPlugin(app, manifest);
    await previous.onload();
    const pendingWrite = mocks.createDeferred<void>();
    mocks.state.saveData.mockImplementationOnce(async (data: unknown) => {
      await pendingWrite.promise;
      stored = data as typeof stored;
    }).mockImplementation(async (data: unknown) => { stored = data as typeof stored; });

    previous.settings.showTaskProgress = false;
    const first = previous.saveSettings();
    await vi.waitFor(() => expect(mocks.state.saveData).toHaveBeenCalledOnce());
    previous.settings.showNoteNavbar = false;
    const second = previous.saveSettings();
    previous.unload();

    vi.resetModules();
    const { default: ReloadedPlugin } = await import("../../src/app/plugin");
    const replacement = new ReloadedPlugin(app, manifest);
    const loading = replacement.onload();
    await Promise.resolve();
    await Promise.resolve();
    const readsBeforeCompletion = mocks.state.loadData.mock.calls.length;
    pendingWrite.resolve(undefined);
    await Promise.all([first, second, loading]);
    try {
      expect(readsBeforeCompletion).toBe(1);
      expect(replacement.settings.showTaskProgress).toBe(false);
      expect(replacement.settings.showNoteNavbar).toBe(false);
      expect(replacement.settings).toEqual(stored);
    } finally {
      replacement.unload();
    }
  });

  it("rejects a settings save requested after runtime disposal", async () => {
    const plugin = createPlugin();
    await plugin.onload();
    plugin.unload();
    plugin.settings.showTaskProgress = false;
    await expect(plugin.saveSettings()).rejects.toThrow("after plugin unload");
    expect(mocks.state.saveData).not.toHaveBeenCalled();
  });

  it("marks the first-use guide seen only after the modal is shown", async () => {
    let show!: () => void;
    vi.stubGlobal("window", {
      setTimeout: vi.fn((callback: () => void) => {
        show = callback;
        return 1;
      }),
      clearTimeout: vi.fn(),
    });
    mocks.state.loadData.mockResolvedValue({
      ...createDefaultSettings(),
      firstUseGuideSeen: false,
    });
    const plugin = createPlugin();
    await plugin.onload();
    const firstUseCallback = mocks.state.layoutReadyCallbacks[0];
    if (firstUseCallback === undefined) {
      throw new Error("Expected a first-use layout-ready callback.");
    }

    firstUseCallback();
    expect(plugin.settings.firstUseGuideSeen).toBe(false);
    expect(mocks.state.saveData).not.toHaveBeenCalled();
    show();
    await vi.waitFor(() => expect(mocks.state.saveData).toHaveBeenCalledOnce());

    expect(mocks.state.firstUseGuideOpen).toHaveBeenCalledOnce();
    expect(plugin.settings.firstUseGuideSeen).toBe(true);
    expect(mocks.state.saveData).toHaveBeenCalledOnce();
    plugin.unload();
  });

  it("does not mark or show the first-use guide if unloaded before display", async () => {
    let show!: () => void;
    vi.stubGlobal("window", {
      setTimeout: vi.fn((callback: () => void) => {
        show = callback;
        return 1;
      }),
      clearTimeout: vi.fn(),
    });
    mocks.state.loadData.mockResolvedValue({
      ...createDefaultSettings(),
      firstUseGuideSeen: false,
    });
    const plugin = createPlugin();
    await plugin.onload();
    const firstUseCallback = mocks.state.layoutReadyCallbacks[0];
    if (firstUseCallback === undefined) throw new Error("Expected layout-ready callback.");

    firstUseCallback();
    plugin.unload();
    show();

    expect(mocks.state.firstUseGuideOpen).not.toHaveBeenCalled();
    expect(plugin.settings.firstUseGuideSeen).toBe(false);
    expect(mocks.state.saveData).not.toHaveBeenCalled();
  });

  it("keeps the guide unseen when persisting after display fails", async () => {
    let show!: () => void;
    vi.stubGlobal("window", {
      setTimeout: vi.fn((callback: () => void) => {
        show = callback;
        return 1;
      }),
      clearTimeout: vi.fn(),
    });
    mocks.state.loadData.mockResolvedValue({
      ...createDefaultSettings(),
      firstUseGuideSeen: false,
    });
    mocks.state.saveData.mockRejectedValue(new Error("disk full"));
    const error = vi.spyOn(console, "error").mockImplementation(() => undefined);
    const plugin = createPlugin();
    await plugin.onload();
    const firstUseCallback = mocks.state.layoutReadyCallbacks[0];
    if (firstUseCallback === undefined) {
      throw new Error("Expected a first-use layout-ready callback.");
    }

    firstUseCallback();
    show();
    await vi.waitFor(() => expect(mocks.state.saveData).toHaveBeenCalledOnce());

    expect(mocks.state.firstUseGuideOpen).toHaveBeenCalledOnce();
    expect(plugin.settings.firstUseGuideSeen).toBe(false);
    expect(error).toHaveBeenCalledWith(
      "Chrono Notes: failed to persist first-use guide state",
      expect.any(Error),
    );
    plugin.unload();
  });

  it("loads future-schema settings for runtime use but refuses every write", async () => {
    mocks.state.loadData.mockResolvedValue({
      ...createDefaultSettings(),
      schemaVersion: createDefaultSettings().schemaVersion + 1,
      locale: "zh-CN",
      futureSetting: { preserve: true },
    });
    const plugin = createPlugin();
    await plugin.onload();

    expect(plugin.settings.locale).toBe("zh-CN");
    expect(plugin.isSettingsReadOnly()).toBe(true);
    expect(mocks.state.saveData).not.toHaveBeenCalled();
    plugin.settings.locale = "en";
    await expect(plugin.saveSettings()).rejects.toThrow(
      "created by a newer plugin version and are read-only",
    );
    expect(mocks.state.saveData).not.toHaveBeenCalled();
    plugin.unload();
  });
});

function createPlugin(): ChronoNotesPlugin {
  return new ChronoNotesPlugin(
    createApp() as unknown as App,
    { id: "chrono-notes", name: "Chrono Notes" } as PluginManifest,
  );
}

function createApp(): Record<string, unknown> {
  const addCallback = (
    callbacks: Map<string, Array<MockEventCallback>>,
    event: string,
    callback: MockEventCallback,
  ): { off(): void } => {
    const listeners = callbacks.get(event) ?? [];
    listeners.push(callback);
    callbacks.set(event, listeners);
    return mocks.createEventRef();
  };

  const workspace = {
    containerEl: { ownerDocument: document },
    openLinkText: vi.fn(async () => {}),
    offref: (ref: { off(): void }) => ref.off(),
    onLayoutReady: (callback: () => void) => {
      mocks.state.layoutReadyCallbacks.push(callback);
    },
    on: (event: string, callback: MockEventCallback) =>
      addCallback(mocks.state.workspaceCallbacks, event, callback),
    iterateAllLeaves: (
      callback: (leaf: {
        readonly view: { readonly containerEl: { readonly ownerDocument: Document } };
      }) => void,
    ) => {
      for (const leaf of mocks.state.workspaceAllLeaves) callback(leaf);
    },
    getLeavesOfType: () => mocks.state.workspaceLeaves,
    getRightLeaf: () => null,
    getLeaf: () => ({ setViewState: vi.fn() }),
    revealLeaf: vi.fn(),
    getActiveFile: () => mocks.state.activeFileView !== null
      ? mocks.state.activeFileView.file
      : mocks.state.activeFilePath === null ? null : { path: mocks.state.activeFilePath },
    getActiveViewOfType: (type: typeof mocks.MockFileView) =>
      mocks.state.activeFileView instanceof type ? mocks.state.activeFileView : null,
  };
  const vault = {
    adapter: {
      getResourcePath: () => "app://vault/.obsidian",
    },
    configDir: ".obsidian",
    getName: () => "Test Vault",
    on: (event: string, callback: MockEventCallback) =>
      addCallback(mocks.state.vaultCallbacks, event, callback),
    getAbstractFileByPath: () => null,
  };
  return { vault, workspace };
}

function resetCollections(): void {
  mocks.state.prefixCommands = false;
  mocks.state.commands.length = 0;
  mocks.state.removedCommands.length = 0;
  mocks.state.ribbons.length = 0;
  mocks.state.ribbonElements.length = 0;
  mocks.state.removedRibbons.length = 0;
  mocks.state.views.length = 0;
  mocks.state.removedViews.length = 0;
  mocks.state.settingTabs.length = 0;
  mocks.state.removedSettingTabs.length = 0;
  mocks.state.workspaceLeaves.length = 0;
  mocks.state.workspaceAllLeaves.length = 0;
  mocks.state.layoutReadyCallbacks.length = 0;
  mocks.state.workspaceCallbacks.clear();
  mocks.state.vaultCallbacks.clear();
  mocks.state.domCallbacks.clear();
  mocks.state.domEventUnsubscribes.length = 0;
  mocks.state.documentVisibilityState = "visible";
  mocks.state.appLanguage = "en";
  mocks.state.localTimeZone = "Asia/Shanghai";
  mocks.state.activeFilePath = null;
  mocks.state.activeFileView = null;
  mocks.state.jumpToDateSelect = null;
  mocks.state.eventUnsubscribes.length = 0;
  mocks.state.noteSourceUnsubscribes.length = 0;
  mocks.state.noteEventListeners.length = 0;
  mocks.state.navbarInstances.length = 0;
  mocks.state.propertiesDateDisplayInstances.length = 0;
  mocks.state.propertiesDateDocumentInstances.length = 0;
  mocks.state.propertiesDateDocumentFailure = null;
  mocks.state.settingsTabInstances.length = 0;
  mocks.state.intervalModalHosts.length = 0;
  mocks.state.firstUseGuideShown = null;
}
