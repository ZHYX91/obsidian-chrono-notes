import { renderNoteTemplateGuide } from "./template-guide";
import { renderDateFormatGuide } from "./date-format-guide";
import { Setting } from "obsidian";

import {
  PERIODIC_NOTE_TYPES,
  type PeriodicNoteType,
} from "../../core/periodic/periodic-date";
import { getCurrentLocalDate } from "../../shared/local-date-clock";
import { PLUGIN_LANGUAGE_OPTIONS } from "../../shared/plugin-languages";
import { isFixedPluginLocale, isWeekStartDay } from "../../shared/settings";
import { getEnabledPeriodicNotePathRules } from "../../core/periodic/periodic-note-path";
import {
  createPeriodicNotePathPreview,
  getPeriodicNotePathExample,
  getPeriodicNoteTemplatePathExample,
} from "./periodic-note-settings-presentation";
import { periodicNoteLabel } from "./settings-presentation";
import { createSettingsGuide } from "./settings-guide";
import type { SettingsSectionContext } from "./settings-section-context";
import { preparePathInput } from "./path-input";
import { renderTemplatePathSetting } from "./template-settings";
import { PeriodicNoteFolderSuggest } from "./vault-path-suggest";
import {
  combineSettingsCleanups,
  type SettingsCleanup,
} from "./settings-cleanup";

export function renderPeriodicSettingsSection(
  containerEl: HTMLElement,
  context: SettingsSectionContext,
): SettingsCleanup {
  const { t } = context.translator;
  containerEl.createEl("h3", { text: t("settings.periodic.behavior") });
  new Setting(containerEl)
    .setName(t("settings.periodic.confirmBeforeCreating"))
    .setDesc(t("settings.periodic.confirmBeforeCreatingDesc"))
    .addToggle((toggle) => {
      toggle
        .setValue(context.host.settings.confirmPeriodicNoteCreation)
        .onChange(async (value) => {
          context.host.settings.confirmPeriodicNoteCreation = value;
          await context.persistSettings();
        });
    });
  new Setting(containerEl)
    .setName(t("settings.periodic.createLarger"))
    .setDesc(t("settings.periodic.createLargerDesc"))
    .addToggle((toggle) => {
      toggle.setValue(context.host.settings.cascadeLargerNotes).onChange(async (value) => {
        context.host.settings.cascadeLargerNotes = value;
        await context.persistSettings();
      });
    });
  containerEl.createEl("p", {
    cls: "chrono-notes-settings-guide-brief", text: t("settings.periodic.pathIntro"),
  });
  const pathGuideEl = createSettingsGuide(containerEl, t("settings.periodic.paths"), "periodic-paths");
  pathGuideEl.createEl("p", { text: t("settings.periodic.pathsDesc") });
  renderDateFormatGuide(pathGuideEl, context.translator, false);
  pathGuideEl.createEl("p", { text: t("settings.periodic.longGrouping") });

  renderNoteTemplateGuide(containerEl, context, "periodic");

  const pathPreviews = new Set<() => void>();
  return combineSettingsCleanups(PERIODIC_NOTE_TYPES.map((noteType) =>
    renderPeriodicNoteType(containerEl, noteType, context, pathPreviews)));
}

function renderPeriodicNoteType(
  containerEl: HTMLElement,
  noteType: PeriodicNoteType,
  context: SettingsSectionContext,
  pathPreviews: Set<() => void>,
): SettingsCleanup {
  const { t } = context.translator;
  const config = context.host.settings.periodicNotes[noteType];
  const headingId = `chrono-notes-${noteType}-settings-heading`;
  const sectionEl = containerEl.createEl("section", {
    cls: "chrono-notes-periodic-note-section",
    attr: { "aria-labelledby": headingId },
  });
  sectionEl.createEl("h3", {
    text: periodicNoteLabel(noteType, t),
    attr: { id: headingId },
  });
  const enabledSetting = new Setting(sectionEl).setName(t("settings.periodic.enabled"));
  const fields = sectionEl.createDiv();
  let cleanup = renderPeriodicNoteFields(fields, noteType, context, pathPreviews);
  enabledSetting.addToggle((toggle) => {
    toggle.setValue(config.enabled).onChange(async (value) => {
      config.enabled = value;
      cleanup?.();
      fields.empty();
      cleanup = renderPeriodicNoteFields(fields, noteType, context, pathPreviews);
      for (const refresh of pathPreviews) refresh();
      await context.persistSettings();
    });
  });
  return () => cleanup?.();
}

function renderPeriodicNoteFields(
  fields: HTMLElement,
  noteType: PeriodicNoteType,
  context: SettingsSectionContext,
  pathPreviews: Set<() => void>,
): SettingsCleanup | null {
  const { t } = context.translator;
  const config = context.host.settings.periodicNotes[noteType];
  if (!config.enabled) return null;
  const refreshPreviews = (): void => {
    for (const refresh of pathPreviews) refresh();
  };
  const pathSetting = new Setting(fields);
  const pathControls = createPeriodicPathSetting(pathSetting, noteType, context, refreshPreviews);
  pathPreviews.add(pathControls.updatePreview);
  if (noteType === "weekly") {
    new Setting(fields)
      .setName(t("settings.periodic.weekConvention"))
      .setDesc(t("settings.periodic.weekConventionDesc"))
      .addDropdown((dropdown) => {
        dropdown.addOption("monday", t("settings.general.monday"))
          .addOption("sunday", t("settings.general.sunday"))
          .setValue(config.weekStartDay ?? "monday")
          .onChange(async (value) => {
            if (!isWeekStartDay(value)) return;
            config.weekStartDay = value;
            refreshPreviews();
            await context.persistSettings();
          });
      });
  }
  new Setting(fields)
    .setName(t("settings.periodic.pathLanguage"))
    .setDesc(t("settings.periodic.pathLanguageDesc"))
    .addDropdown((dropdown) => {
      for (const option of PLUGIN_LANGUAGE_OPTIONS) {
        dropdown.addOption(option.value, option.label);
      }
      dropdown.setValue(config.pathLocale ?? "en").onChange(async (value) => {
        if (!isFixedPluginLocale(value)) return;
        config.pathLocale = value;
        refreshPreviews();
        await context.persistSettings();
      });
    });
  const templateCleanup = renderTemplatePathSetting(
    fields,
    t("settings.templates.path"),
    getPeriodicNoteTemplatePathExample(noteType),
    config.templatePath,
    (value) => {
      config.templatePath = value;
    },
    context,
  );
  return combineSettingsCleanups([
    () => { pathPreviews.delete(pathControls.updatePreview); },
    pathControls.cleanup,
    templateCleanup,
  ]);
}

export function configurePeriodicPathSetting(
  pathSetting: Setting,
  noteType: PeriodicNoteType,
  context: SettingsSectionContext,
): SettingsCleanup {
  return createPeriodicPathSetting(pathSetting, noteType, context).cleanup;
}

function createPeriodicPathSetting(
  pathSetting: Setting,
  noteType: PeriodicNoteType,
  context: SettingsSectionContext,
  refreshPreviews?: () => void,
): { cleanup: SettingsCleanup; updatePreview: () => void } {
  const { t } = context.translator;
  const config = context.host.settings.periodicNotes[noteType];
  const previewDate = getCurrentLocalDate();
  const pathExample = getPeriodicNotePathExample(noteType);
  pathSetting.setName(t("settings.periodic.pathPattern"));
  pathSetting.settingEl.addClass("chrono-notes-periodic-path-setting");
  const pathExampleId = `chrono-notes-${noteType}-path-example`;
  const pathFeedbackId = `chrono-notes-${noteType}-path-feedback`;
  const pathExampleEl = pathSetting.descEl.createDiv({
    cls: "chrono-notes-periodic-path-example",
    attr: { id: pathExampleId },
  });
  pathExampleEl.append(`${t("settings.periodic.pathExample")}: `);
  pathExampleEl.createEl("code", { text: pathExample });
  let pathInputEl: HTMLInputElement | null = null;
  let pathFeedbackEl: HTMLDivElement | null = null;
  const updatePathDescription = (): void => {
    const preview = createPeriodicNotePathPreview(previewDate, noteType, config.pattern, {
      locale: context.translator.locale,
      pathLocale: config.pathLocale,
      weekStartDay: context.host.settings.periodicNotes.weekly.weekStartDay ?? context.host.settings.weekStartDay,
      periodicRules: getEnabledPeriodicNotePathRules(context.host.settings.periodicNotes),
    });
    const hasError = preview.status !== "valid";
    pathFeedbackEl?.empty();
    pathFeedbackEl?.classList.toggle("is-error", hasError);
    if (preview.status === "valid") {
      pathFeedbackEl?.createSpan({
        cls: "chrono-notes-periodic-path-feedback-label",
        text: `${t("settings.periodic.pathPreviewLabel")} `,
      });
      pathFeedbackEl?.createEl("code", {
        cls: "chrono-notes-periodic-path-feedback-value",
        text: preview.path,
      });
    } else if (preview.status === "conflict") {
      pathFeedbackEl?.setText(t("operationError.periodicPathConflict", { path: preview.path }));
    } else {
      pathFeedbackEl?.setText(t(preview.status === "empty"
        ? "settings.periodic.pathPatternEmpty"
        : "settings.periodic.pathPatternInvalid"));
    }
    pathInputEl?.setAttribute("aria-invalid", String(hasError));
  };
  let suggest: PeriodicNoteFolderSuggest | null = null;
  pathSetting.addText((text) => {
    pathInputEl = text.inputEl;
    text
      .setPlaceholder(pathExample)
      .setValue(config.pattern)
      .onChange((value) => {
        config.pattern = value;
        (refreshPreviews ?? updatePathDescription)();
        context.scheduleSettingsSave();
      });
    text.inputEl.setAttribute("aria-describedby", `${pathExampleId} ${pathFeedbackId}`);
    text.inputEl.setAttribute("aria-required", "true");
    preparePathInput(text.inputEl);
    context.flushSettingsSaveOnBlur(text.inputEl);
    suggest = new PeriodicNoteFolderSuggest(
      context.app,
      text.inputEl,
      noteType,
      context.vaultPathSuggestionCatalog,
    );
  });
  pathFeedbackEl = pathSetting.controlEl.createDiv({
    cls: "chrono-notes-periodic-path-feedback",
    attr: {
      id: pathFeedbackId,
      "aria-live": "polite",
    },
  });
  updatePathDescription();
  return { cleanup: () => suggest?.close(), updatePreview: updatePathDescription };
}
