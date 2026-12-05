import type { TaskUiFeedback } from "../../features/tasks/task-write-feedback";
import { ItemView, type Menu, type ViewStateResult, type WorkspaceLeaf } from "obsidian";
import { createRoot, type Root } from "react-dom/client";

import type { LocalDate, PeriodicNoteType } from "../../core/periodic/periodic-date";
import type { StatisticDisplayDimension } from "../../core/statistics/heatmap";
import type { NoteTask } from "../../core/note/note-tasks";
import type { IcsEventIndex } from "../../features/calendar/ics-event-index";
import type { NoteIndex } from "../../features/notes/note-index";
import type { NoteOpenTarget } from "../../features/periodic/periodic-note-commands";
import type { ChronoNotesSettings } from "../../shared/settings";
import type { Translator } from "../../shared/i18n";
import { HostEnvironmentProvider } from "../host-environment";
import { createCalendarPickerModalHost } from "../modals/calendar-picker-modal-host";
import { CalendarApp, type CalendarNavigationRequest } from "./calendar-app";
import type { CalendarPickerModalHost } from "./calendar-picker-layer";

export const CHRONO_NOTES_VIEW_TYPE = "chrono-notes-calendar";

export interface ChronoNotesViewHost {
  readonly noteIndex: NoteIndex;
  requestNoteIndex(this: void): void;
  readonly icsEventIndex: IcsEventIndex;
  getActivePeriodicNote(): { readonly date: LocalDate; readonly noteType: PeriodicNoteType } | null;
  getSettings(): ChronoNotesSettings;
  getTranslator(): Translator;
  bindPickerEscape(this: void, anchor: HTMLElement, dismiss: () => void): () => void;
  openPeriodic(
    date: LocalDate,
    noteType: PeriodicNoteType,
    target: NoteOpenTarget,
  ): Promise<void>;
  setupDaily(date: LocalDate): void;
  setYearHeatmap(enabled: boolean): Promise<void>;
  setStatisticDimension(dimension: StatisticDisplayDimension): Promise<void>;
  openPath(path: string, target: NoteOpenTarget): Promise<void>;
  createRange(initialDate: LocalDate, initialEndDate?: LocalDate): void;
  toggleTask(task: NoteTask): Promise<TaskUiFeedback | void>;
  rescheduleTask(task: NoteTask, nextDueDate: LocalDate): Promise<TaskUiFeedback | void>;
  openTaskSource(task: NoteTask, target: NoteOpenTarget): Promise<void>;
  openDateContextMenu(
    date: LocalDate,
    configured: boolean,
    noteExists: boolean | null,
    event: MouseEvent,
  ): void;
}

export class ChronoNotesView extends ItemView {
  private root: Root | null = null;
  private stopWatchingWindow: (() => void) | null = null;
  private readonly pickerModalHost: CalendarPickerModalHost;
  private navigationRequest: CalendarNavigationRequest | null = null;
  private navigationRevision = 0;
  private followActiveNote = true;
  private stateInitialized = false;

  constructor(leaf: WorkspaceLeaf, private readonly host: ChronoNotesViewHost) {
    super(leaf);
    this.pickerModalHost = createCalendarPickerModalHost(this.app);
  }

  getViewType(): string {
    return CHRONO_NOTES_VIEW_TYPE;
  }

  getDisplayText(): string {
    return "Chrono Notes";
  }

  getIcon(): string {
    return "calendar-days";
  }

  override getState(): Record<string, unknown> {
    return { ...super.getState(), followActiveNote: this.followActiveNote };
  }

  override async setState(state: unknown, result: ViewStateResult): Promise<void> {
    this.followActiveNote = !(
      state !== null && typeof state === "object" &&
      "followActiveNote" in state && state.followActiveNote === false
    );
    await super.setState(state, result);
    if (this.stateInitialized) return;
    this.stateInitialized = true;
    // Restore the pane's preference before any automatic navigation.
    if (this.navigationRequest === null) this.followCurrentNote();
  }

  override onPaneMenu(menu: Menu, source: string): void {
    super.onPaneMenu(menu, source);
    const pinned = this.leaf.getViewState().pinned === true;
    menu.addItem((item) => item
      .setTitle(this.host.getTranslator().t("calendar.followActiveNote"))
      .setChecked(this.followActiveNote && !pinned)
      .setDisabled(pinned)
      .onClick(() => {
        if (this.leaf.getViewState().pinned) return;
        this.followActiveNote = !this.followActiveNote;
        this.app.workspace.requestSaveLayout();
        if (this.followActiveNote) this.followCurrentNote();
      }));
  }

  override async onOpen(): Promise<void> {
    this.contentEl.empty();
    this.contentEl.addClass("chrono-notes-view");
    this.root = createRoot(this.contentEl);
    this.stopWatchingWindow = this.contentEl.onWindowMigrated(() => this.refresh());
    this.refresh();
  }

  refresh(): void {
    if (this.root === null) return;
    this.root.render(
      <HostEnvironmentProvider document={this.contentEl.ownerDocument}>
        <CalendarApp
          pickerModalHost={this.pickerModalHost}
          bindPickerEscape={this.host.bindPickerEscape}
          noteIndex={this.host.noteIndex}
          requestNoteIndex={this.host.requestNoteIndex}
          icsEventIndex={this.host.icsEventIndex}
          getSettings={() => this.host.getSettings()}
          getTranslator={() => this.host.getTranslator()}
          onOpenPeriodic={(date, noteType, target) =>
            this.host.openPeriodic(date, noteType, target)}
          onSetupDaily={(date) => this.host.setupDaily(date)}
          onSetYearHeatmap={(enabled) => this.host.setYearHeatmap(enabled)}
          onSetStatisticDimension={(dimension) =>
            this.host.setStatisticDimension(dimension)}
          onOpenPath={(path, target) => this.host.openPath(path, target)}
          onCreateRange={(initialDate, initialEndDate) =>
            this.host.createRange(initialDate, initialEndDate)}
          onToggleTask={(task) => this.host.toggleTask(task)}
          onRescheduleTask={(task, nextDueDate) =>
            this.host.rescheduleTask(task, nextDueDate)}
          onOpenTaskSource={(task, target) =>
            this.host.openTaskSource(task, target)}
          onOpenDateContextMenu={(date, configured, noteExists, event) =>
            this.host.openDateContextMenu(date, configured, noteExists, event)}
          navigationRequest={this.navigationRequest}
        />
      </HostEnvironmentProvider>,
    );
  }

  jumpToDate(date: LocalDate): void {
    this.navigationRevision += 1;
    this.navigationRequest = Object.freeze({
      revision: this.navigationRevision,
      date: Object.freeze({ year: date.year, month: date.month, day: date.day }),
      noteType: "daily",
      mode: "jump",
    });
    this.refresh();
  }

  syncToPeriodicNote(date: LocalDate, noteType: PeriodicNoteType): void {
    // Older layouts can restore a pane without a saved view-state payload.
    const ready = this.stateInitialized || (this.root !== null && this.app.workspace.layoutReady);
    if (!ready || !this.followActiveNote || this.leaf.getViewState().pinned) return;
    this.navigationRevision += 1;
    this.navigationRequest = Object.freeze({
      revision: this.navigationRevision,
      date: Object.freeze({ year: date.year, month: date.month, day: date.day }),
      noteType,
      mode: "sync",
    });
    this.refresh();
  }

  private followCurrentNote(): void {
    const match = this.host.getActivePeriodicNote();
    if (match !== null) this.syncToPeriodicNote(match.date, match.noteType);
  }

  override async onClose(): Promise<void> {
    this.stopWatchingWindow?.();
    this.stopWatchingWindow = null;
    this.root?.unmount();
    this.root = null;
  }
}
