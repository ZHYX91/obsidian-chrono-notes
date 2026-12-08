import { Modal, Setting, type App, type ButtonComponent } from "obsidian";

import type { Translator } from "../../shared/i18n";
import { formatOperationError } from "../../shared/operation-error";
import { connectNativeSettingFields } from "../settings/native-setting-fields";
import { preparePathInput } from "../settings/path-input";
import { PeriodicNoteFolderSuggest, VaultPathSuggestionCatalog } from "../settings/vault-path-suggest";

type DailyNotePathPreview =
  | Readonly<{ path: string }>
  | Readonly<{ path: null; message: string }>;

interface DailyNoteSetupOptions {
  readonly initialPattern: string;
  readonly signal: AbortSignal;
  readonly preview: (pattern: string) => DailyNotePathPreview;
  readonly onSave: (pattern: string, path: string) => Promise<void>;
  readonly onClosed: () => void;
}

const DEFAULT_DAILY_NOTE_PATTERN = "[Daily]/YYYY-MM-DD";
const PREVIEW_ID = "chrono-notes-daily-setup-preview";

export class SetupDailyNoteModal extends Modal {
  private readonly paths: VaultPathSuggestionCatalog;
  private suggest: PeriodicNoteFolderSuggest | null = null;
  private disconnectFields: (() => void) | null = null;
  private closed = false;

  constructor(
    app: App,
    private readonly translator: Translator,
    private readonly options: DailyNoteSetupOptions,
  ) {
    super(app);
    this.paths = new VaultPathSuggestionCatalog(app);
  }

  override onOpen(): void {
    if (this.options.signal.aborted) {
      this.close();
      return;
    }
    this.options.signal.addEventListener("abort", this.closeForAbort, { once: true });
    const { t } = this.translator;
    this.titleEl.setText(t("dailySetup.title"));
    this.modalEl.lang = this.translator.locale;
    this.modalEl.dir = this.translator.direction;
    this.contentEl.createEl("p", { text: t("dailySetup.description") });
    const field = this.contentEl.createDiv({ cls: "chrono-notes-wide-input-setting" });
    field.createEl("label", {
      text: t("settings.periodic.pathPattern"),
      attr: { for: "chrono-notes-daily-setup-pattern" },
    });
    const input = field.createEl("input", {
      attr: {
        id: "chrono-notes-daily-setup-pattern",
        type: "text",
        "aria-describedby": PREVIEW_ID,
        "aria-required": "true",
      },
    });
    input.value = this.options.initialPattern || DEFAULT_DAILY_NOTE_PATTERN;
    preparePathInput(input);
    const preview = field.createEl("p", { attr: { id: PREVIEW_ID, "aria-live": "polite" } });
    const error = this.contentEl.createEl("p", { attr: { role: "alert" } });
    let saveButton: ButtonComponent;
    let saving = false;
    const showPreview = (): void => {
      const rendered = this.options.preview(input.value.trim());
      const invalid = rendered.path === null;
      preview.textContent = invalid ? rendered.message : `${t("settings.periodic.pathPreviewLabel")} ${rendered.path}`;
      preview.classList.toggle("mod-warning", invalid);
      input.setAttribute("aria-invalid", String(invalid));
      saveButton.setDisabled(saving || invalid);
    };
    new Setting(this.contentEl)
      .addButton((button) => button.setButtonText(t("creationModal.cancel")).onClick(() => this.close()))
      .addButton((button) => {
        saveButton = button.setButtonText(t("dailySetup.save")).setCta();
        saveButton.onClick(async () => {
          if (saving || this.closed || this.options.signal.aborted) return;
          const pattern = input.value.trim();
          const rendered = this.options.preview(pattern);
          if (rendered.path === null) {
            showPreview();
            return;
          }
          saving = true;
          input.disabled = true;
          this.suggest?.close();
          saveButton.setDisabled(true);
          error.textContent = "";
          try {
            await this.options.onSave(pattern, rendered.path);
            if (!this.closed) this.close();
          } catch (reason) {
            if (this.closed) return;
            error.textContent = formatOperationError(reason, t);
            saving = false;
            input.disabled = false;
            showPreview();
          }
        });
      });
    input.addEventListener("input", showPreview);
    this.paths.start();
    this.suggest = new PeriodicNoteFolderSuggest(this.app, input, "daily", this.paths);
    this.disconnectFields = connectNativeSettingFields(this.contentEl);
    showPreview();
  }

  override onClose(): void {
    if (this.closed) return;
    this.closed = true;
    this.options.signal.removeEventListener("abort", this.closeForAbort);
    this.suggest?.close();
    this.paths.dispose();
    this.disconnectFields?.();
    this.contentEl.empty();
    this.options.onClosed();
  }

  private readonly closeForAbort = (): void => this.close();
}
