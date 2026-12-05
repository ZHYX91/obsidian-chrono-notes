import { moment, Setting } from "obsidian";

import {
  isValidPropertyDateFormat,
  isValidPropertyTimeFormat,
  MAX_PROPERTY_DATE_FORMAT_LENGTH,
  resolvePropertyMomentLocale,
} from "../../core/properties/property-date-display";
import {
  isPropertyDateDisplayFormat,
  isPropertyTimeDisplayFormat,
  isPluginLocale,
  isWeekStartDay,
} from "../../shared/settings";
import { PLUGIN_LANGUAGE_OPTIONS } from "../../shared/plugin-languages";
import type { SettingsCleanup } from "./settings-cleanup";
import { createSettingsGuide } from "./settings-guide";
import { renderIndexCacheSettingsSection } from "./index-cache-settings";
import type { SettingsSectionContext } from "./settings-section-context";
import { renderTemplateEngineSettings } from "./template-settings";

const PROPERTY_FORMAT_PREVIEW_VALUE = "2026-07-31T14:05:06.123";
const formatPreviewMoment = moment as unknown as (
  value: string,
) => {
  locale(locale: string): { format(pattern: string): string };
};

export function renderGeneralSettingsSection(
  containerEl: HTMLElement,
  context: SettingsSectionContext,
): SettingsCleanup {
  const { t } = context.translator;
  new Setting(containerEl)
    .setName(t("settings.general.language"))
    .setDesc(t("settings.general.languageDesc"))
    .addDropdown((dropdown) => {
      dropdown.selectEl.dataset.chronoSettingsControl = "language";
      dropdown.addOption("auto", t("settings.general.auto"));
      for (const option of PLUGIN_LANGUAGE_OPTIONS) {
        dropdown.addOption(option.value, option.label);
      }
      dropdown
        .setValue(context.host.settings.locale)
        .onChange(async (value) => {
          if (!isPluginLocale(value)) return;
          context.host.settings.locale = value;
          context.display();
          await context.persistSettings();
        });
    });

  new Setting(containerEl)
    .setName(t("settings.general.weekStarts"))
    .addDropdown((dropdown) => {
      dropdown
        .addOption("monday", t("settings.general.monday"))
        .addOption("sunday", t("settings.general.sunday"))
        .setValue(context.host.settings.weekStartDay)
        .onChange(async (value) => {
          if (!isWeekStartDay(value)) return;
          context.host.settings.weekStartDay = value;
          await context.persistSettings();
        });
    });

  new Setting(containerEl)
    .setName(t("settings.general.noteNavbar"))
    .setDesc(t("settings.general.noteNavbarDesc"))
    .addToggle((toggle) => {
      toggle.setValue(context.host.settings.showNoteNavbar).onChange(async (enabled) => {
        context.host.settings.showNoteNavbar = enabled;
        await context.persistSettings();
      });
    });

  const guideSetting = new Setting(containerEl)
    .setName(t("settings.general.firstUseGuide"))
    .setDesc(t("settings.general.firstUseGuideDesc"))
    .addButton((button) => {
      button
        .setButtonText(t("settings.general.showFirstUseGuide"))
        .onClick(() => context.host.openFirstUseGuide());
    });
  guideSetting.controlEl.createEl("a", {
    text: t("settings.general.reportIssue"),
    attr: { href: "https://github.com/ZHYX91/obsidian-chrono-notes/issues/new/choose" },
  });

  containerEl.createEl("h3", { text: t("settings.general.obsidianProperties") });
  const dateFormatSetting = new Setting(containerEl);
  dateFormatSetting.settingEl.addClass("chrono-notes-property-format-settings");
  dateFormatSetting
    .setName(t("settings.general.propertyDateDisplayFormat"))
    .setDesc(t("settings.general.propertyDateDisplayFormatDesc"))
    .addDropdown((dropdown) => {
      dropdown.selectEl.dataset.chronoSettingsControl = "propertyDateDisplayFormat";
      dropdown
        .addOption("system", t("settings.general.propertyDateDisplaySystem"))
        .addOption("ymd-dash", t("settings.general.propertyDateDisplayYmdDash"))
        .addOption("ymd-slash", t("settings.general.propertyDateDisplayYmdSlash"))
        .addOption(
          "ymd-slash-padded",
          t("settings.general.propertyDateDisplayYmdSlashPadded"),
        )
        .addOption("dmy-slash", t("settings.general.propertyDateDisplayDmySlash"))
        .addOption("mdy-slash", t("settings.general.propertyDateDisplayMdySlash"))
        .addOption("custom", t("settings.general.propertyDateDisplayCustom"))
        .setValue(context.host.settings.propertyDateDisplayFormat)
        .onChange(async (value) => {
          if (!isPropertyDateDisplayFormat(value)) return;
          context.host.settings.propertyDateDisplayFormat = value;
          context.display();
          await context.persistSettings();
        });
    });

  if (context.host.settings.propertyDateDisplayFormat === "custom") {
    configurePropertyFormatSetting(new Setting(containerEl), context, "date");
  }

  const timeFormatSetting = new Setting(containerEl);
  timeFormatSetting.settingEl.addClass("chrono-notes-property-format-settings");
  timeFormatSetting
    .setName(t("settings.general.propertyTimeDisplayFormat"))
    .setDesc(t("settings.general.propertyTimeDisplayFormatDesc"))
    .addDropdown((dropdown) => {
      dropdown.selectEl.dataset.chronoSettingsControl = "propertyTimeDisplayFormat";
      dropdown
        .addOption("system", t("settings.general.propertyTimeDisplaySystem"))
        .addOption("24-hour", t("settings.general.propertyTimeDisplay24Hour"))
        .addOption(
          "24-hour-seconds",
          t("settings.general.propertyTimeDisplay24HourSeconds"),
        )
        .addOption("12-hour", t("settings.general.propertyTimeDisplay12Hour"))
        .addOption(
          "12-hour-seconds",
          t("settings.general.propertyTimeDisplay12HourSeconds"),
        )
        .addOption("custom", t("settings.general.propertyTimeDisplayCustom"))
        .setValue(context.host.settings.propertyTimeDisplayFormat)
        .onChange(async (value) => {
          if (!isPropertyTimeDisplayFormat(value)) return;
          context.host.settings.propertyTimeDisplayFormat = value;
          context.display();
          await context.persistSettings();
        });
    });

  if (context.host.settings.propertyTimeDisplayFormat === "custom") {
    configurePropertyFormatSetting(new Setting(containerEl), context, "time");
  }

  const clickActions = containerEl.createEl("section", {
    attr: { "aria-labelledby": "chrono-notes-obsidian-click-actions" },
  });
  clickActions.createEl("h3", {
    text: t("settings.general.obsidianClickActions"),
    attr: { id: "chrono-notes-obsidian-click-actions" },
  });
  new Setting(clickActions)
    .setName(t("settings.general.interceptPropertyDateClicks"))
    .setDesc(t("settings.general.interceptPropertyDateClicksDesc"))
    .addToggle((toggle) => {
      toggle
        .setValue(context.host.settings.interceptPropertyDateClicks)
        .onChange(async (enabled) => {
          context.host.settings.interceptPropertyDateClicks = enabled;
          await context.persistSettings();
        });
    });
  new Setting(clickActions)
    .setName(t("settings.periodic.createFromLinks"))
    .setDesc(t("settings.periodic.createFromLinksDesc"))
    .addToggle((toggle) => {
      toggle
        .setValue(context.host.settings.createMissingPeriodicNotesFromLinks)
        .onChange(async (enabled) => {
          context.host.settings.createMissingPeriodicNotesFromLinks = enabled;
          await context.persistSettings();
        });
    });

  renderTemplateEngineSettings(containerEl, context);
  return renderIndexCacheSettingsSection(containerEl, context);
}

export function configurePropertyFormatSetting(
  setting: Setting,
  context: SettingsSectionContext,
  kind: "date" | "time",
): void {
  const { t } = context.translator;
  const isDate = kind === "date";
  const label = t(isDate
    ? "settings.general.propertyDateCustomFormat"
    : "settings.general.propertyTimeCustomFormat");
  setting.settingEl.addClass("chrono-notes-property-custom-format-setting");
  setting
    .setName(label)
    .setDesc(t("settings.general.formatExample", { format: isDate ? "YYYY-MM-DD dddd" : "HH:mm" }));
  setting.descEl.id ||= `chrono-notes-property-${kind}-format-description`;
  const feedback = setting.descEl.createDiv({
    cls: "chrono-notes-property-format-feedback",
    attr: { "aria-live": "polite" },
  });
  const renderFeedback = (format: string, inputEl: HTMLInputElement): void => {
    const valid = isDate
      ? isValidPropertyDateFormat(format)
      : isValidPropertyTimeFormat(format);
    inputEl.setAttribute("aria-invalid", String(!valid));
    feedback.toggleClass("is-error", !valid);
    feedback.setText(valid
      ? t("settings.general.propertyFormatPreview", {
        preview: formatPreviewMoment(PROPERTY_FORMAT_PREVIEW_VALUE)
          .locale(resolvePropertyMomentLocale(context.translator.locale))
          .format(format),
      })
      : t("settings.general.propertyFormatInvalid"));
  };
  setting.addText((text) => {
    const current = isDate
      ? context.host.settings.propertyDateCustomFormat
      : context.host.settings.propertyTimeCustomFormat;
    text
      .setPlaceholder(isDate ? "YYYY-MM-DD dddd" : "HH:mm")
      .setValue(current)
      .onChange((value) => {
        const normalized = value.slice(0, MAX_PROPERTY_DATE_FORMAT_LENGTH);
        if (isDate) context.host.settings.propertyDateCustomFormat = normalized;
        else context.host.settings.propertyTimeCustomFormat = normalized;
        renderFeedback(normalized, text.inputEl);
        context.scheduleSettingsSave();
      });
    text.inputEl.setAttribute("aria-label", label);
    text.inputEl.setAttribute("aria-describedby", setting.descEl.id);
    text.inputEl.maxLength = MAX_PROPERTY_DATE_FORMAT_LENGTH;
    context.flushSettingsSaveOnBlur(text.inputEl);
    renderFeedback(current, text.inputEl);
  });
  const guide = createSettingsGuide(
    setting.settingEl, t(isDate ? "settings.general.dateTokens" : "settings.general.timeTokens"),
    isDate ? "property-date-tokens" : "property-time-tokens",
  );
  guide.createEl("p", { text: t(isDate
    ? "settings.general.propertyDateCustomFormatDesc"
    : "settings.general.propertyTimeCustomFormatDesc") });
}
