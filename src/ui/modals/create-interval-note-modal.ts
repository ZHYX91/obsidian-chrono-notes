import { connectNativeSettingFields } from "../settings/native-setting-fields";
import { Modal, Notice, Setting, type App } from "obsidian";

import {
  formatLocalDateKey,
  parseLocalDateKey,
  shiftPeriod,
  toDateTime,
  type LocalDate,
} from "../../core/periodic/periodic-date";
import { isInteractiveCalendarDate } from "../../features/calendar/date-picker";
import type { Translator } from "../../shared/i18n";
import { getCreationModalMessages } from "./creation-modal-presentation";

export class CreateIntervalNoteModal extends Modal {
  private disconnectFields: (() => void) | null = null;
  private startValue: string;
  private endValue: string;
  private settled = false;
  private readonly abort = () => this.close();

  constructor(
    app: App,
    initialDate: LocalDate,
    private readonly translator: Translator,
    private readonly onSubmit: (start: LocalDate, end: LocalDate) => void,
    private readonly onCancel?: () => void,
    initialEndDate?: LocalDate,
    private readonly signal?: AbortSignal,
  ) {
    super(app);
    const end = initialEndDate ?? shiftPeriod(initialDate, "daily", 1, "monday");
    if (initialEndDate === undefined && !isInteractiveCalendarDate(end)) {
      this.startValue = formatLocalDateKey(shiftPeriod(initialDate, "daily", -1, "monday"));
      this.endValue = formatLocalDateKey(initialDate);
    } else {
      this.startValue = formatLocalDateKey(initialDate);
      this.endValue = formatLocalDateKey(end);
    }
  }

  override onOpen(): void {
    if (this.signal?.aborted) {
      this.close();
      return;
    }
    this.signal?.addEventListener("abort", this.abort, { once: true });
    this.modalEl.lang = this.translator.locale;
    this.modalEl.dir = this.translator.direction;
    const messages = getCreationModalMessages(this.translator.t);
    this.titleEl.setText(messages.createRangeTitle);
    this.contentEl.createEl("p", {
      text: messages.rangeInstructions,
    });
    new Setting(this.contentEl).setName(messages.startDate).addText((text) => {
      text.setPlaceholder("2026-07-04").setValue(this.startValue).onChange((value) => {
        this.startValue = value.trim();
      });
    });
    new Setting(this.contentEl).setName(messages.endDate).addText((text) => {
      text.setPlaceholder("2026-07-10").setValue(this.endValue).onChange((value) => {
        this.endValue = value.trim();
      });
    });
    new Setting(this.contentEl)
      .addButton((button) => button.setButtonText(messages.cancel).onClick(() => this.close()))
      .addButton((button) => {
        button.setButtonText(messages.continue).setCta().onClick(() => this.submit());
      });
    this.disconnectFields = connectNativeSettingFields(this.contentEl);
  }

  override onClose(): void {
    this.disconnectFields?.();
    this.disconnectFields = null;
    this.signal?.removeEventListener("abort", this.abort);
    this.contentEl.empty();
    if (this.settled) return;
    this.settled = true;
    this.onCancel?.();
  }

  private submit(): void {
    if (this.settled || this.signal?.aborted) return;
    const start = parseLocalDateKey(this.startValue);
    const end = parseLocalDateKey(this.endValue);
    if (start === null || end === null || !isInteractiveCalendarDate(start) ||
      !isInteractiveCalendarDate(end) || toDateTime(start).equals(toDateTime(end))) {
      new Notice(getCreationModalMessages(this.translator.t).invalidRange);
      return;
    }
    this.settled = true;
    this.close();
    this.onSubmit(start, end);
  }
}
