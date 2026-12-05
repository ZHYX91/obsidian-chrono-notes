import { FileView, getLanguage, Notice, Plugin, TFolder, type Command } from "obsidian";

import { openObsidianPluginSettings } from "../adapters/obsidian/obsidian-plugin-settings";
import { showObsidianDateContextMenu } from "../adapters/obsidian/obsidian-date-context-menu";
import { bindObsidianPickerEscape } from "../adapters/obsidian/obsidian-picker-escape";
import {
  formatLocalDateKey,
  type LocalDate,
  type PeriodicNoteType,
  PERIODIC_NOTE_TYPES,
} from "../core/periodic/periodic-date";
import {
  findPeriodicNotePathMatch,
  getEnabledPeriodicNotePathRules,
} from "../core/periodic/periodic-note-path";
import { normalizeIntervalNoteFolder } from "../core/note/interval-note-spec";
import type { NoteTask } from "../core/note/note-tasks";
import { IcsEventIndex, type IcsEventIndexSnapshot } from "../features/calendar/ics-event-index";
import { createFirstInstallSettings } from "../features/calendar/calendar-language-preferences";
import { notifyListeners } from "../features/notify-listeners";
import { resolveNoteCreationConfirmation } from "../features/notes/note-creation-confirmation";
import { assertNoteCreationActive } from "../features/notes/note-creation-lifecycle";
import type {
  NoteIndex,
  NoteIndexDiagnosticsSnapshot,
  NoteIndexStatus,
} from "../features/notes/note-index";
import type { NoteIndexCacheStorageStatus } from "../features/notes/note-index-cache";
import type { PeriodicNoteDestination } from "../features/periodic/periodic-note-commands";
import { getSettingsChangeImpact } from "../features/settings/settings-change-impact";
import type { TaskCommandResult } from "../features/tasks/task-commands";
import { TaskWriteError, type TaskUiFeedback } from "../features/tasks/task-write-feedback";
import { FirstUseGuideGate } from "../features/onboarding/first-use-guide";
import { createTranslator, type Translator } from "../shared/i18n";
import { getCurrentLocalDate } from "../shared/local-date-clock";
import {
  createDefaultSettings,
  isFutureSettingsSchema,
  isSettingsMigrationRequired,
  migrateSettings,
  normalizeSettings,
  type ChronoNotesSettings,
} from "../shared/settings";
import { ChronoNotesSettingTab } from "../ui/settings/settings-tab";
import { createPeriodicNotePathPreview } from "../ui/settings/periodic-note-settings-presentation";
import { ConfirmPeriodicNoteModal } from "../ui/modals/confirm-periodic-note-modal";
import { SetupDailyNoteModal } from "../ui/modals/setup-daily-note-modal";
import { ConfirmIntervalNoteModal } from "../ui/modals/confirm-interval-note-modal";
import { CreateIntervalNoteModal } from "../ui/modals/create-interval-note-modal";
import { IntervalNoteListModal } from "../ui/modals/interval-note-list-modal";
import { IcsEventListModal } from "../ui/modals/ics-event-list-modal";
import { JumpToDateModal } from "../ui/modals/jump-to-date-modal";
import { FirstUseGuideModal } from "../ui/modals/first-use-guide-modal";
import { MiniCalendarModal } from "../ui/modals/mini-calendar-modal";
import {
  CHRONO_NOTES_VIEW_TYPE,
  ChronoNotesView,
} from "../ui/calendar/chrono-notes-view";
import {
  ChronoRuntime,
  createChronoRuntime,
  getPropertyDateDisplaySettings,
  type ChronoRuntimeHost,
} from "./chrono-runtime";
import {
  formatIcsRefreshNotice,
  formatPeriodicCascadeNotice,
  formatPeriodicNotConfiguredNotice,
  formatPluginErrorNotice,
  getInvalidRangeNotice,
  getPluginCommandMessages,
  getRangeNotConfiguredNotice,
  getTaskCommandNotice,
  type PluginCommandMessages,
} from "./plugin-presentation";
import { runSettingsStorageTask } from "./settings-storage-queue";

export default class ChronoNotesPlugin extends Plugin {
  settings: ChronoNotesSettings = createDefaultSettings();
  private runtime: ChronoRuntime | null = null;
  private settingsTab: ChronoNotesSettingTab | null = null;
  private dailyNoteSetup: SetupDailyNoteModal | null = null;
  private readonly localizedCommands: Command[] = [];
  private ribbonElement: HTMLElement | null = null;
  private noteIndexCacheRebuild: Promise<void> | null = null;
  private readonly noteIndexStatusListeners = new Set<() => void>();
  private readonly settingsListeners = new Set<() => void>();
  private readonly firstUseGuideGate = new FirstUseGuideGate();
  private persistedSettings: ChronoNotesSettings = createDefaultSettings();
  private settingsReadOnly = false;
  private intervalSettingsRevision = 0;
  private runtimeRevision = 0;
  private runtimeActive = false;
  private calendarRequest = 0;
  private followedCalendarFile: { readonly view: FileView; readonly path: string } | null = null;
  private icsRefreshRequest = 0;
  private lastIcsDisplayZone: string | null = null;

  get noteIndex(): NoteIndex | null {
    return this.runtime?.noteIndex ?? null;
  }

  get icsEventIndex(): IcsEventIndex | null {
    return this.runtime?.icsEventIndex ?? null;
  }

  override async onload(): Promise<void> {
    const runtimeRevision = this.beginRuntime();
    try {
      await this.loadSettings(runtimeRevision);
      if (!this.isRuntimeCurrent(runtimeRevision)) return;

      const runtime = createChronoRuntime(this.createChronoRuntimeHost());
      this.runtime = runtime;

      const commandMessages = getPluginCommandMessages(this.getTranslator().t);
      this.registerCalendarView(commandMessages);
      this.registerPeriodicNoteCommands(commandMessages);
      this.addLocalizedCommand({
        id: "open-range-note-list",
        name: commandMessages.openRangeList,
        callback: () => this.openIntervalNoteList(),
      });
      this.addLocalizedCommand({
        id: "open-mini-calendar",
        name: commandMessages.openMiniCalendar,
        callback: () => this.showMiniCalendar(
          this.getMiniCalendarInitialDate(),
          (date) => this.activateCalendarView(date),
        ),
      });
      this.addLocalizedCommand({
        id: "jump-to-date",
        name: commandMessages.jumpToDate,
        callback: () => this.showJumpToDate(),
      });
      this.settingsTab = new ChronoNotesSettingTab(this.app, this);
      this.addSettingTab(this.settingsTab);
      this.app.workspace.onLayoutReady(() => {
        if (!this.isRuntimeCurrent(runtimeRevision)) return;
        runtime.noteNavbar.update();
        const workspace = this.app.workspace;
        this.syncCalendarSelectionToPath(
          workspace.getActiveFile()?.path, workspace.getActiveViewOfType(FileView),
        );
        if (!this.settingsReadOnly && this.settings.calendarSelectionNeedsReview) {
          new Notice(this.getTranslator().t("settings.extensions.calendarMigrationNotice"));
        }
        void this.refreshIcs(false);
        void this.showFirstUseGuideOnce(runtimeRevision);
      });
      this.registerWorkspaceNoteSync(runtimeRevision);
      this.registerIcsDisplayZoneRefresh(runtimeRevision);
    } catch (error) {
      if (this.isRuntimeCurrent(runtimeRevision)) this.endRuntime();
      throw error;
    }
  }

  override onunload(): void {
    this.settingsTab?.disposeOnUnload();
    this.localizedCommands.length = 0;
    this.ribbonElement = null;
    this.endRuntime();
  }

  private loadSettings(runtimeRevision: number): Promise<void> {
    return runSettingsStorageTask(this.app, () => this.loadSettingsFromStorage(runtimeRevision));
  }

  private async loadSettingsFromStorage(runtimeRevision: number): Promise<void> {
    if (!this.isRuntimeCurrent(runtimeRevision)) return;
    const loaded: unknown = await this.loadData();
    if (!this.isRuntimeCurrent(runtimeRevision)) return;
    this.settingsReadOnly = isFutureSettingsSchema(loaded);
    const firstInstall = loaded == null;
    const hostLanguage = getLanguage();
    this.settings = firstInstall
      ? createFirstInstallSettings(hostLanguage)
      : normalizeSettings(migrateSettings(loaded, createTranslator("auto", hostLanguage).locale));
    this.persistedSettings = normalizeSettings(this.settings);
    if (!firstInstall && !isSettingsMigrationRequired(loaded)) return;
    try {
      await this.saveData(this.persistedSettings);
    } catch (error) {
      console.error("Chrono Notes: failed to persist initialized settings", error);
    }
  }

  async saveSettings(signal?: AbortSignal): Promise<void> {
    assertNoteCreationActive(signal);
    if (!this.runtimeActive) {
      throw new Error("Chrono Notes settings cannot be saved after plugin unload.");
    }
    if (this.settingsReadOnly) {
      throw new Error(
        "Chrono Notes settings were created by a newer plugin version and are read-only.",
      );
    }
    const runtimeRevision = this.runtimeRevision;
    const snapshot = normalizeSettings(this.settings);
    await runSettingsStorageTask(this.app, async () => {
      assertNoteCreationActive(signal);
      await this.saveData(snapshot);
      const previousLocale = this.persistedSettings.locale;
      const impact = getSettingsChangeImpact(this.persistedSettings, snapshot);
      this.persistedSettings = snapshot;
      if (!this.isRuntimeCurrent(runtimeRevision) || !impact.changed) return;

      if (previousLocale !== snapshot.locale) {
        this.refreshLocalizedChrome(snapshot.locale);
      }

      this.runtime?.periodicLinkNavigation.setEnabled(snapshot.createMissingPeriodicNotesFromLinks);
      if (impact.propertiesDateDisplay) {
        this.runtime?.propertiesDateDisplay.setSettings(getPropertyDateDisplaySettings(
          snapshot,
          createTranslator(snapshot.locale, getLanguage()).locale,
        ));
      }

      if (impact.calendar) {
        const viewRefreshListeners: Array<() => void> = [];
        for (const leaf of this.app.workspace.getLeavesOfType(CHRONO_NOTES_VIEW_TYPE)) {
          const { view } = leaf;
          if (view instanceof ChronoNotesView) {
            viewRefreshListeners.push(() => view.refresh());
          }
        }
        notifyListeners(viewRefreshListeners);
      }
      if (impact.intervalList) {
        this.intervalSettingsRevision += 1;
        notifyListeners(this.settingsListeners);
      }
      if (impact.navbar) notifyListeners([() => this.runtime?.noteNavbar.update()]);
      if (impact.ics) void this.refreshIcs(false, snapshot);
    });
  }

  private registerWorkspaceNoteSync(runtimeRevision: number): void {
    const workspace = this.app.workspace;
    this.registerEvent(workspace.on("active-leaf-change", (leaf) => {
      if (!this.isRuntimeCurrent(runtimeRevision)) return;
      this.runtime?.noteNavbar.update();
      const view = leaf?.view;
      if (view instanceof FileView) {
        this.syncCalendarSelectionToPath(view.file?.path, view);
      } else {
        // The most recent file stays available when a non-file leaf takes focus.
        this.followedCalendarFile = null;
      }
    }));
    this.registerEvent(workspace.on("layout-change", () => {
      if (this.isRuntimeCurrent(runtimeRevision)) this.runtime?.noteNavbar.update();
    }));
    this.registerEvent(workspace.on("file-open", (file) => {
      if (!this.isRuntimeCurrent(runtimeRevision)) return;
      this.runtime?.noteNavbar.update();
      this.syncCalendarSelectionToPath(file?.path, workspace.getActiveViewOfType(FileView));
    }));
    this.registerEvent(this.app.vault.on("rename", () => {
      if (this.isRuntimeCurrent(runtimeRevision)) this.runtime?.noteNavbar.handleFileRename();
    }));
  }

  private createChronoRuntimeHost(): ChronoRuntimeHost {
    return {
      app: this.app,
      vault: this.app.vault,
      workspace: this.app.workspace,
      requestNoteIndex: () => this.requestNoteIndex(),
      getSettings: () => this.settings,
      getTranslator: () => this.getTranslator(),
      openPeriodicNote: (date, noteType, target) =>
        this.openPeriodicNote(date, noteType, target),
      activateCalendarView: (date) => this.activateCalendarView(date),
      openIndexedNote: (path, target) => this.openIndexedNote(path, target),
      showMiniCalendar: (initialDate, onSelect) =>
        this.showMiniCalendar(initialDate, onSelect),
      showCreateIntervalNote: (initialDate, initialEndDate, onSettled) =>
        this.showCreateIntervalNote(initialDate, initialEndDate, onSettled),
      toggleTask: (task) => this.toggleTask(task),
      rescheduleTask: (task, nextDueDate) => this.rescheduleTask(task, nextDueDate),
      openTaskSource: (task, target) => this.openTaskSource(task, target),
      saveSettings: () => this.saveSettings(),
      setRelatedIntervalNotesCollapsed: async (collapsed) => {
        this.settings.relatedIntervalNotesCollapsed = collapsed;
        await this.saveSettings();
      },
      registerEvent: (eventRef) => this.registerEvent(eventRef),
    };
  }

  private addLocalizedCommand(command: Command): void {
    this.localizedCommands.push(this.addCommand(command));
  }

  private refreshLocalizedChrome(locale: ChronoNotesSettings["locale"] = this.settings.locale): void {
    const messages = getPluginCommandMessages(createTranslator(locale, getLanguage()).t);
    const names: Record<string, string> = {
      "open-calendar": messages.openCalendar,
      "open-range-note-list": messages.openRangeList,
      "open-mini-calendar": messages.openMiniCalendar,
      "jump-to-date": messages.jumpToDate,
    };
    for (const noteType of PERIODIC_NOTE_TYPES) {
      names[`open-${noteType}-note`] = messages.openPeriodic(noteType);
    }

    const idPrefix = `${this.manifest.id}:`;
    const namePrefix = `${this.manifest.name}: `;
    for (const command of this.localizedCommands) {
      const localId = command.id.startsWith(idPrefix) ? command.id.slice(idPrefix.length) : command.id;
      const localizedName = names[localId];
      if (localizedName === undefined) continue;
      command.name = command.name.startsWith(namePrefix)
        ? `${namePrefix}${localizedName}`
        : localizedName;
    }

    this.ribbonElement?.setAttribute("aria-label", messages.ribbonCalendar);
    this.ribbonElement?.setAttribute("title", messages.ribbonCalendar);
  }

  private registerPeriodicNoteCommands(messages: PluginCommandMessages): void {
    for (const noteType of PERIODIC_NOTE_TYPES) {
      this.addLocalizedCommand({
        id: `open-${noteType}-note`,
        name: messages.openPeriodic(noteType),
        callback: () => {
          void this.openCurrentPeriodicNote(noteType);
        },
      });
    }
  }

  private registerCalendarView(messages: PluginCommandMessages): void {
    const noteIndex = this.noteIndex;
    const icsEventIndex = this.icsEventIndex;
    if (noteIndex === null || icsEventIndex === null) return;
    this.registerView(
      CHRONO_NOTES_VIEW_TYPE,
      (leaf) => {
        const view = new ChronoNotesView(leaf, {
          noteIndex,
          icsEventIndex,
          requestNoteIndex: () => this.requestNoteIndex(noteIndex),
          getSettings: () => this.settings,
          getTranslator: () => this.getTranslator(),
          getActivePeriodicNote: () => this.getActivePeriodicNoteMatch(),
          bindPickerEscape: (anchor, dismiss) => bindObsidianPickerEscape(this.app, anchor, dismiss),
          openPeriodic: (date, noteType, target) =>
            this.openPeriodicNote(date, noteType, target),
          setupDaily: (date) => this.openDailyNoteSetup(date),
          setYearHeatmap: async (enabled) => {
            this.settings.yearViewHeatmap = enabled;
            await this.saveSettings();
          },
          setStatisticDimension: async (dimension) => {
            this.settings.statisticDisplayDimension = dimension;
            await this.saveSettings();
          },
          openPath: (path, target) => this.openIndexedNote(path, target),
          createRange: (initialDate, initialEndDate) =>
            this.showCreateIntervalNote(initialDate, initialEndDate),
          toggleTask: (task) => this.toggleTask(task),
          rescheduleTask: (task, nextDueDate) => this.rescheduleTask(task, nextDueDate),
          openTaskSource: (task, target) => this.openTaskSource(task, target),
          openDateContextMenu: (date, configured, noteExists, event) => {
            const icsEvents = this.runtime?.icsEventIndex.getSnapshot()
              .eventsByDate[formatLocalDateKey(date)] ?? [];
            showObsidianDateContextMenu({
              date,
              configured,
              noteExists,
              hasIcsEvents: icsEvents.length > 0,
              rangeConfigured:
                normalizeIntervalNoteFolder(this.settings.rangeNotes.folder).length > 0,
              translator: this.getTranslator(),
              event,
              onOpenDaily: (target) => this.openPeriodicNote(date, "daily", target),
              onShowIcsEvents: () => {
                new IcsEventListModal(
                  this.app,
                  date,
                  icsEvents,
                  this.getTranslator(),
                ).open();
              },
              onCreateRange: () => {
                this.showCreateIntervalNote(date);
              },
            });
          },
        });
        return view;
      },
    );
    this.ribbonElement = this.addRibbonIcon("calendar-days", messages.ribbonCalendar, () => {
      void this.activateCalendarView();
    });
    this.addLocalizedCommand({
      id: "open-calendar",
      name: messages.openCalendar,
      callback: () => {
        void this.activateCalendarView();
      },
    });
  }

  private async activateCalendarView(date?: LocalDate): Promise<void> {
    const runtime = this.runtime;
    if (runtime === null) return;
    const request = ++this.calendarRequest;
    const current = () => this.runtime === runtime && this.calendarRequest === request;
    const workspace = this.app.workspace;
    try {
      const existing = workspace.getLeavesOfType(CHRONO_NOTES_VIEW_TYPE)[0];
      const leaf = existing ?? workspace.getRightLeaf(false) ?? workspace.getLeaf("tab");
      if (existing === undefined) {
        await leaf.setViewState({ type: CHRONO_NOTES_VIEW_TYPE, active: true, state: {} });
      }
      // Deferred calendar views are resolved by revealLeaf. Check the host's
      // view type first, then check the concrete view before changing its date.
      if (!current() || leaf.getViewState().type !== CHRONO_NOTES_VIEW_TYPE) return;
      await workspace.revealLeaf(leaf);
      if (current() && date !== undefined && leaf.view instanceof ChronoNotesView) {
        leaf.view.jumpToDate(date);
      }
    } catch (error) {
      if (current()) new Notice(formatPluginErrorNotice(error, this.getTranslator().t));
    }
  }

  private async openCurrentPeriodicNote(noteType: PeriodicNoteType): Promise<void> {
    await this.openPeriodicNote(getCurrentLocalDate(), noteType, "default");
  }

  private openDailyNoteSetup(date: LocalDate): void {
    const runtime = this.runtime;
    if (runtime === null || this.dailyNoteSetup !== null) return;
    const translator = this.getTranslator();
    const { t } = translator;
    if (this.settingsReadOnly) {
      new Notice(t("settings.readOnly.futureSchema"));
      return;
    }
    const initial = { ...this.settings.periodicNotes.daily };
    const preview = (pattern: string) => {
      const rendered = createPeriodicNotePathPreview(date, "daily", pattern, {
        locale: this.getTranslator().locale,
        pathLocale: this.settings.periodicNotes.daily.pathLocale,
        weekStartDay: this.settings.weekStartDay,
        periodicRules: getEnabledPeriodicNotePathRules(this.settings.periodicNotes),
      });
      if (rendered.status === "valid") return { path: rendered.path };
      if (rendered.status === "conflict") {
        return { path: null, message: t("operationError.periodicPathConflict", { path: rendered.path }) };
      }
      return {
        path: null,
        message: t(rendered.status === "empty" ? "settings.periodic.pathPatternEmpty" : "settings.periodic.pathPatternInvalid"),
      };
    };
    const modal = new SetupDailyNoteModal(this.app, translator, {
      initialPattern: initial.pattern,
      signal: runtime.noteCreationSignal,
      preview,
      onSave: async (pattern, path) => {
        assertNoteCreationActive(runtime.noteCreationSignal);
        const current = this.settings.periodicNotes.daily;
        if (current.enabled !== initial.enabled || current.pattern !== initial.pattern ||
          current.pathLocale !== initial.pathLocale || preview(pattern).path !== path) {
          throw new Error(t("dailySetup.settingsChanged"));
        }
        const next = { ...current, enabled: true, pattern };
        this.settings.periodicNotes.daily = next;
        try {
          await this.saveSettings(runtime.noteCreationSignal);
        } catch (error) {
          if (this.settings.periodicNotes.daily === next && next.enabled && next.pattern === pattern) {
            next.enabled = current.enabled;
            next.pattern = current.pattern;
          }
          throw error;
        }
      },
      onClosed: () => {
        if (this.dailyNoteSetup === modal) this.dailyNoteSetup = null;
      },
    });
    this.dailyNoteSetup = modal;
    modal.open();
  }

  private async openPeriodicNote(
    date: LocalDate,
    noteType: PeriodicNoteType,
    target: PeriodicNoteDestination,
  ): Promise<void> {
    const runtime = this.runtime;
    if (runtime === null) return;
    try {
      const result = await runtime.periodicNoteCommands.openOrCreate(
        {
          date,
          noteType,
          target,
          cascade: this.settings.cascadeLargerNotes,
          ...(this.settings.confirmPeriodicNoteCreation
            ? {
                confirmCreate: ({ path, cascade }) =>
                  resolveNoteCreationConfirmation(
                    () => new ConfirmPeriodicNoteModal(
                      this.app,
                      path,
                      this.getTranslator(),
                      cascade,
                    ).confirm(runtime.noteCreationSignal),
                    async () => {
                      this.settings.confirmPeriodicNoteCreation = false;
                      await this.saveSettings(runtime.noteCreationSignal);
                    },
                    runtime.noteCreationSignal,
                  ),
              }
            : {}),
        },
        {
          locale: this.getTranslator().locale,
          weekStartDay: this.settings.weekStartDay,
          periodicNotes: this.settings.periodicNotes,
          templateEngine: this.settings.templateEngine,
        },
      );
      if (result.status === "not-configured") {
        new Notice(formatPeriodicNotConfiguredNotice(noteType, this.getTranslator().t));
      } else if (result.status === "opened") {
        const notice = formatPeriodicCascadeNotice(result, this.getTranslator().t);
        if (notice !== null) new Notice(notice, 12000);
      }
    } catch (error) {
      new Notice(formatPluginErrorNotice(error, this.getTranslator().t));
    }
  }

  private async openIntervalNote(start: LocalDate, end: LocalDate): Promise<void> {
    const runtime = this.runtime;
    if (runtime === null) return;
    try {
      const result = await runtime.intervalNoteCommands.openOrCreate(
        {
          start,
          end,
          folder: this.settings.rangeNotes.folder,
          ...(this.settings.confirmIntervalNoteCreation
            ? {
                confirmCreate: (spec) => resolveNoteCreationConfirmation(
                  () => new ConfirmIntervalNoteModal(
                    this.app,
                    spec,
                    this.getTranslator(),
                  ).confirm(runtime.noteCreationSignal),
                  async () => {
                    this.settings.confirmIntervalNoteCreation = false;
                    await this.saveSettings(runtime.noteCreationSignal);
                  },
                  runtime.noteCreationSignal,
                ),
              }
            : {}),
        },
        {
          locale: this.getTranslator().locale,
          templateEngine: this.settings.templateEngine,
          templatePath: this.settings.rangeNotes.templatePath,
        },
      );
      if (result.status === "not-configured") {
        new Notice(getRangeNotConfiguredNotice(this.getTranslator().t));
      } else if (result.status === "invalid-range") {
        new Notice(getInvalidRangeNotice(this.getTranslator().t));
      }
    } catch (error) {
      new Notice(formatPluginErrorNotice(error, this.getTranslator().t));
    }
  }

  private async openIndexedNote(path: string, target: "default" | "tab"): Promise<void> {
    const runtime = this.runtime;
    if (runtime === null) return;
    try {
      await runtime.noteWorkspace.open(path, target);
    } catch (error) {
      if (runtime === this.runtime) new Notice(formatPluginErrorNotice(error, this.getTranslator().t));
    }
  }

  private async toggleTask(task: NoteTask): Promise<TaskUiFeedback | void> {
    const runtime = this.runtime;
    if (runtime === null) return;
    try {
      const result = await runtime.taskCommands.toggle(task);
      if (runtime === this.runtime) return this.showTaskCommandResult(result);
    } catch (error) {
      if (runtime === this.runtime) return this.showTaskCommandError(error);
    }
  }

  private async rescheduleTask(task: NoteTask, nextDueDate: LocalDate): Promise<TaskUiFeedback | void> {
    const runtime = this.runtime;
    if (runtime === null) return;
    try {
      const result = await runtime.taskCommands.rescheduleDue(task, nextDueDate);
      if (runtime === this.runtime) return this.showTaskCommandResult(result);
    } catch (error) {
      if (runtime === this.runtime) return this.showTaskCommandError(error);
    }
  }

  private async openTaskSource(task: NoteTask, target: "default" | "tab"): Promise<void> {
    const runtime = this.runtime;
    if (runtime === null) return;
    try {
      await runtime.taskCommands.openSource(task, target);
    } catch (error) {
      if (runtime === this.runtime) this.showTaskCommandError(error);
    }
  }

  private showTaskCommandResult(result: TaskCommandResult): TaskUiFeedback {
    const { t } = this.getTranslator();
    const warning = result.status === "updated" ? result.warning : undefined;
    const message = warning === undefined ? getTaskCommandNotice(result.status, t)
      : t(warning === "save-not-confirmed" ? "pluginNotice.taskSaveWarning" : "pluginNotice.taskEditorWarning");
    if (message !== null) new Notice(formatPluginErrorNotice(message, t));
    return { message, level: message === null ? null : warning === undefined ? "error" : "warning" };
  }

  private showTaskCommandError(error: unknown): TaskUiFeedback {
    const { t } = this.getTranslator();
    const message = error instanceof TaskWriteError
      ? t(error.outputState === "not-applied" ? "pluginNotice.taskNotApplied" : "pluginNotice.taskUnconfirmed")
      : formatPluginErrorNotice(error, t);
    new Notice(message);
    return { message, level: "error" };
  }

  openIntervalNoteList(): void {
    const runtime = this.runtime;
    if (runtime === null) return;
    this.requestNoteIndex(runtime.noteIndex);
    new IntervalNoteListModal(
      this.app,
      {
        noteIndex: runtime.noteIndex,
        getSettings: () => this.settings,
        getSettingsRevision: () => this.intervalSettingsRevision,
        subscribeSettings: (listener) => {
          this.settingsListeners.add(listener);
          return () => this.settingsListeners.delete(listener);
        },
        openPath: (path, target) => this.openIndexedNote(path, target),
        createRange: (initialDate) => this.showCreateIntervalNote(
          initialDate,
          undefined,
          () => this.openIntervalNoteList(),
        ),
        folderExists: (path) =>
          this.app.vault.getAbstractFileByPath(path) instanceof TFolder,
        openRangeSettings: () => {
          openObsidianPluginSettings(this.app, this.manifest.id);
        },
      },
      this.getTranslator(),
    ).open();
  }

  openFirstUseGuide(onShown?: () => void): void {
    new FirstUseGuideModal(
      this.app,
      this.getTranslator(),
      () => {
        openObsidianPluginSettings(this.app, this.manifest.id);
      },
      onShown,
    ).open();
  }

  getIcsSnapshot(): IcsEventIndexSnapshot | null {
    return this.icsEventIndex?.getSnapshot() ?? null;
  }

  subscribeIcs(listener: () => void): () => void {
    return this.icsEventIndex?.subscribe(listener) ?? (() => undefined);
  }

  getNoteIndexStatus(): (NoteIndexStatus & Readonly<{ rebuildingCache: boolean }>) | null {
    const status = this.noteIndex?.getStatus();
    return status === undefined
      ? null
      : Object.freeze({
        ...status,
        rebuildingCache: this.noteIndexCacheRebuild !== null,
      });
  }

  subscribeNoteIndex(listener: () => void): () => void {
    const unsubscribeIndex = this.noteIndex?.subscribe(listener) ?? (() => undefined);
    this.noteIndexStatusListeners.add(listener);
    return () => {
      unsubscribeIndex();
      this.noteIndexStatusListeners.delete(listener);
    };
  }

  getNoteIndexDiagnostics(): NoteIndexDiagnosticsSnapshot | null {
    return this.noteIndex?.getDiagnostics() ?? null;
  }

  subscribeNoteIndexDiagnostics(listener: () => void): () => void {
    return this.noteIndex?.subscribeDiagnostics(listener) ?? (() => undefined);
  }

  async getNoteIndexCacheStatus(): Promise<NoteIndexCacheStorageStatus> {
    return this.runtime?.noteIndexCache.getStatus()
      ?? Object.freeze({ state: "unavailable" });
  }

  async rebuildNoteIndexCache(): Promise<void> {
    if (this.noteIndexCacheRebuild !== null) {
      await this.noteIndexCacheRebuild;
      return;
    }
    const noteIndex = this.noteIndex;
    if (noteIndex === null) {
      throw new Error("NoteIndex is unavailable");
    }
    const runtimeRevision = this.runtimeRevision;
    const rebuild = Promise.resolve().then(() =>
      this.performNoteIndexCacheRebuild(noteIndex, runtimeRevision));
    this.noteIndexCacheRebuild = rebuild;
    notifyListeners(this.noteIndexStatusListeners);
    try {
      await rebuild;
    } finally {
      if (this.noteIndexCacheRebuild === rebuild) {
        this.noteIndexCacheRebuild = null;
        notifyListeners(this.noteIndexStatusListeners);
      }
    }
  }

  async refreshIcs(
    showNotice = true,
    settings: Readonly<ChronoNotesSettings> = this.settings,
  ): Promise<void> {
    const runtimeRevision = this.runtimeRevision;
    await this.refreshIcsForDisplayZone(
      showNotice,
      settings,
      getLocalTimeZone(),
      runtimeRevision,
    );
  }

  private async refreshIcsForDisplayZone(
    showNotice: boolean,
    settings: Readonly<ChronoNotesSettings>,
    displayZone: string,
    runtimeRevision: number,
  ): Promise<void> {
    if (!this.isRuntimeCurrent(runtimeRevision)) return;
    const index = this.icsEventIndex;
    if (index === null) return;
    const request = ++this.icsRefreshRequest;
    const current = () => this.isRuntimeCurrent(runtimeRevision) && this.icsRefreshRequest === request;
    this.lastIcsDisplayZone = displayZone;
    try {
      await index.refresh({
        enabled: settings.ics.enabled,
        sources: settings.ics.sources,
        displayZone,
      });
      if (!current()) return;
      if (showNotice) new Notice(formatIcsRefreshNotice(index.getSnapshot(), this.getTranslator().t));
    } catch (error) {
      if (!current()) return;
      console.error("Chrono Notes: ICS refresh failed", error);
      if (showNotice) new Notice(formatPluginErrorNotice(error, this.getTranslator().t));
    }
  }

  private registerIcsDisplayZoneRefresh(runtimeRevision: number): void {
    const ownerDocument = this.app.workspace.containerEl.ownerDocument;
    this.registerDomEvent(ownerDocument, "visibilitychange", () => {
      if (ownerDocument.visibilityState !== "visible" || !this.isRuntimeCurrent(runtimeRevision)) {
        return;
      }
      const displayZone = getLocalTimeZone();
      if (displayZone === this.lastIcsDisplayZone) return;
      void this.refreshIcsForDisplayZone(
        false,
        this.settings,
        displayZone,
        runtimeRevision,
      );
    });
  }

  private requestNoteIndex(noteIndex = this.noteIndex): void {
    if (noteIndex === null || noteIndex !== this.noteIndex ||
      this.noteIndexCacheRebuild !== null || noteIndex.getStatus().active) return;

    void noteIndex.start().catch((error: unknown) => {
      if (noteIndex !== this.noteIndex || this.noteIndexCacheRebuild !== null) return;
      console.error("Chrono Notes: deferred indexing failed", error);
      new Notice(formatPluginErrorNotice(error, this.getTranslator().t));
      notifyListeners(this.noteIndexStatusListeners);
    });
    notifyListeners(this.noteIndexStatusListeners);
  }

  private async performNoteIndexCacheRebuild(
    noteIndex: NoteIndex,
    runtimeRevision: number,
  ): Promise<void> {
    noteIndex.stop();
    let cacheError: Error | null = null;
    try {
      await noteIndex.clearCacheWhileStopped();
    } catch (error) {
      cacheError = error instanceof Error
        ? error
        : new Error("Failed to clear NoteIndex cache", { cause: error });
    }
    if (!this.isRuntimeCurrent(runtimeRevision) || this.noteIndex !== noteIndex) {
      if (cacheError !== null) throw cacheError;
      return;
    }
    try {
      await noteIndex.start();
    } catch (error) {
      if (!this.isRuntimeCurrent(runtimeRevision) || this.noteIndex !== noteIndex) {
        throw error;
      }
      try {
        await noteIndex.start();
      } catch (recoveryError) {
        if (cacheError !== null) {
          console.error("Chrono Notes: failed to clear NoteIndex cache", cacheError);
        }
        console.error(
          "Chrono Notes: initial NoteIndex cache rebuild start failed",
          error,
        );
        throw recoveryError;
      }
      console.error(
        "Chrono Notes: recovered a failed NoteIndex cache rebuild start",
        error,
      );
    }
    if (cacheError !== null) throw cacheError;
    await noteIndex.persistCacheNow();
  }

  private showCreateIntervalNote(
    initialDate: LocalDate,
    initialEndDate?: LocalDate,
    onSettled?: () => void,
  ): void {
    const runtime = this.runtime;
    if (runtime === null) return;
    const settle = () => {
      if (this.runtime === runtime && !runtime.noteCreationSignal.aborted) onSettled?.();
    };
    new CreateIntervalNoteModal(
      this.app,
      initialDate,
      this.getTranslator(),
      (start, end) => {
        if (this.runtime !== runtime || runtime.noteCreationSignal.aborted) return;
        void this.openIntervalNote(start, end).finally(settle);
      },
      settle,
      initialEndDate,
      runtime.noteCreationSignal,
    ).open();
  }

  private showMiniCalendar(
    initialDate: LocalDate,
    onSelect: (date: LocalDate) => void | Promise<void>,
  ): void {
    new MiniCalendarModal(this.app, {
      initialDate,
      today: getCurrentLocalDate(),
      weekStartDay: this.settings.weekStartDay,
      translator: this.getTranslator(),
      onSelect,
    }).open();
  }

  private showJumpToDate(): void {
    new JumpToDateModal(
      this.app,
      getCurrentLocalDate(),
      this.getTranslator(),
      (date) => this.activateCalendarView(date),
    ).open();
  }

  private async showFirstUseGuideOnce(runtimeRevision: number): Promise<void> {
    if (!this.firstUseGuideGate.trySchedule(this.settings.firstUseGuideSeen)) return;
    if (!this.isRuntimeCurrent(runtimeRevision)) return;
    this.registerInterval(window.setTimeout(() => {
      if (!this.isRuntimeCurrent(runtimeRevision)) return;
      this.openFirstUseGuide(() => {
        if (!this.isRuntimeCurrent(runtimeRevision) || this.settings.firstUseGuideSeen) return;
        this.settings.firstUseGuideSeen = true;
        void this.saveSettings().catch((error: unknown) => {
          this.settings.firstUseGuideSeen = false;
          console.error("Chrono Notes: failed to persist first-use guide state", error);
        });
      });
    }, 0));
  }

  private beginRuntime(): number {
    this.runtimeRevision += 1;
    this.runtimeActive = true;
    return this.runtimeRevision;
  }

  private endRuntime(): void {
    if (this.runtimeActive) {
      this.runtimeActive = false;
      this.runtimeRevision += 1;
    }
    const runtime = this.runtime;
    this.runtime = null;
    runtime?.dispose();
    this.settingsTab = null;
    this.noteIndexCacheRebuild = null;
    this.noteIndexStatusListeners.clear();
    this.settingsListeners.clear();
    this.followedCalendarFile = null;
    this.lastIcsDisplayZone = null;
  }

  private isRuntimeCurrent(runtimeRevision: number): boolean {
    return this.runtimeActive && this.runtimeRevision === runtimeRevision;
  }

  private getMiniCalendarInitialDate(): LocalDate {
    return this.getActivePeriodicNoteMatch()?.date ?? getCurrentLocalDate();
  }

  private getActivePeriodicNoteMatch(): ReturnType<
    typeof findPeriodicNotePathMatch
  > {
    return this.getPeriodicNoteMatch(this.app.workspace.getActiveFile()?.path);
  }

  private getPeriodicNoteMatch(path: string | undefined): ReturnType<
    typeof findPeriodicNotePathMatch
  > {
    if (path === undefined) return null;
    return findPeriodicNotePathMatch(
      path,
      getEnabledPeriodicNotePathRules(this.settings.periodicNotes),
      {
        locale: this.getTranslator().locale,
        weekStartDay: this.settings.weekStartDay,
      },
    );
  }

  private syncCalendarSelectionToPath(path: string | undefined, fileView: FileView | null): void {
    // An embedded file-open can report a file other than the active FileView's own file.
    if (fileView !== null && path === fileView.file?.path) {
      if (this.followedCalendarFile?.view === fileView && this.followedCalendarFile.path === path) return;
      this.followedCalendarFile = path === undefined ? null : { view: fileView, path };
    }
    const match = this.getPeriodicNoteMatch(path);
    if (match === null) return;
    for (const leaf of this.app.workspace.getLeavesOfType(CHRONO_NOTES_VIEW_TYPE)) {
      if (leaf.view instanceof ChronoNotesView) {
        leaf.view.syncToPeriodicNote(match.date, match.noteType);
      }
    }
  }

  getTranslator(): Translator {
    return createTranslator(this.settings.locale, getLanguage());
  }

  isSettingsReadOnly(): boolean {
    return this.settingsReadOnly;
  }
}

function getLocalTimeZone(): string {
  return Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
}
