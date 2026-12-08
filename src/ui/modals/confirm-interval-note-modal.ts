import { connectNativeSettingFields } from "../settings/native-setting-fields";
import { Modal, Setting, type App } from "obsidian";

import type { IntervalNoteSpec } from "../../core/note/interval-note-spec";
import {
  createNoteCreationConfirmationDecision,
  type NoteCreationConfirmationDecision,
} from "../../features/notes/note-creation-confirmation";
import type { Translator } from "../../shared/i18n";
import {
  formatIntervalSummary,
  getCreationModalMessages,
} from "./creation-modal-presentation";

export class ConfirmIntervalNoteModal extends Modal {
  private disconnectFields: (() => void) | null = null;
  private settled = false;
  private suppressFutureConfirmation = false;
  private resolveResult: ((decision: NoteCreationConfirmationDecision) => void) | null = null;
  private removeAbortListener: (() => void) | null = null;

  constructor(
    app: App,
    private readonly spec: IntervalNoteSpec,
    private readonly translator: Translator,
  ) {
    super(app);
  }

  confirm(signal?: AbortSignal): Promise<NoteCreationConfirmationDecision> {
    return new Promise((resolve) => {
      this.resolveResult = resolve;
      if (signal?.aborted) {
        this.finish(false);
        return;
      }
      const abort = () => this.finish(false);
      signal?.addEventListener("abort", abort, { once: true });
      this.removeAbortListener = () => signal?.removeEventListener("abort", abort);
      this.open();
    });
  }

  override onOpen(): void {
    this.modalEl.lang = this.translator.locale;
    this.modalEl.dir = this.translator.direction;
    const messages = getCreationModalMessages(this.translator.t);
    this.titleEl.setText(messages.confirmRangeTitle);
    this.contentEl.createEl("p", {
      text: formatIntervalSummary(this.spec.title, this.spec.dayCount, this.translator.t),
    });
    new Setting(this.contentEl).setName(messages.targetPath).setDesc(this.spec.path);
    new Setting(this.contentEl)
      .setName(messages.suppressFutureIntervalConfirmation)
      .addToggle((toggle) => {
        toggle.setValue(false).onChange((value) => {
          this.suppressFutureConfirmation = value;
        });
      });
    new Setting(this.contentEl)
      .addButton((button) => {
        button.setButtonText(messages.cancel).onClick(() => this.finish(false));
      })
      .addButton((button) => {
        button.setButtonText(messages.create).setCta().onClick(() => this.finish(true));
      });
    this.disconnectFields = connectNativeSettingFields(this.contentEl);
  }

  override onClose(): void {
    this.disconnectFields?.();
    this.disconnectFields = null;
    this.contentEl.empty();
    if (!this.settled) this.finish(false);
  }

  private finish(confirmed: boolean): void {
    if (this.settled) return;
    this.settled = true;
    this.removeAbortListener?.();
    this.removeAbortListener = null;
    this.resolveResult?.(createNoteCreationConfirmationDecision(
      confirmed,
      this.suppressFutureConfirmation,
    ));
    this.resolveResult = null;
    this.close();
  }
}
