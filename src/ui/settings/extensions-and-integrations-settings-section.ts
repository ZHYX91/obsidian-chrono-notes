import { Setting, type ButtonComponent } from "obsidian";

import type { CalendarSelection } from "../../core/calendar/calendar-extension";
import { isObservanceGroup, OBSERVANCE_GROUPS } from "../../core/calendar/observance-groups";
import {
  type CalendarExtensionDefinition,
  isCalendarExtensionSupported,
  updateCalendarExtensionSlot,
} from "../../features/calendar/calendar-extension-registry";
import {
  type HolidayRegionDefinition,
  updateHolidayRegionSlot,
} from "../../features/calendar/holiday-region-registry";
import { getCalendarOptionsForLanguage } from "../../features/calendar/calendar-language-preferences";
import {
  isCalendarSelection,
  isHolidayRegion,
  MAX_CALENDAR_SELECTIONS,
  type HolidayRegion,
} from "../../shared/settings";
import {
  formatIcsSourceStatus,
  formatIcsStatus,
} from "./settings-presentation";
import { createSettingsGuide } from "./settings-guide";
import { preparePathInput } from "./path-input";
import type { SettingsSectionContext } from "./settings-section-context";
import type { SettingsCleanup } from "./settings-cleanup";

export function renderExtensionsAndIntegrationsSettingsSection(
  containerEl: HTMLElement,
  context: SettingsSectionContext,
): SettingsCleanup {
  const { t } = context.translator;
  const options = getCalendarOptionsForLanguage(context.translator.languageTag);

  containerEl.createEl("h3", {
    text: t("settings.extensions.calendarExtensions"),
  });
  containerEl.createEl("p", {
    cls: "setting-item-description",
    text: t("settings.extensions.calendarExtensionsDesc"),
  });
  renderCalendarSelectionSlots(containerEl, context, options.calendars);

  containerEl.createEl("h3", {
    text: t("settings.extensions.holidayExtensions"),
  });
  containerEl.createEl("p", {
    cls: "setting-item-description",
    text: t("settings.extensions.holidayExtensionsDesc"),
  });
  addHolidayRegionSlot(containerEl, 0, context, options.regions);
  addHolidayRegionSlot(containerEl, 1, context, options.regions);
  addHolidayRegionSlot(containerEl, 2, context, options.regions);

  const settings = context.host.settings.ics;
  containerEl.createEl("h3", { text: t("settings.ics.title") });
  new Setting(containerEl)
    .setName(t("settings.ics.showEvents"))
    .setDesc(t("settings.ics.showEventsDesc"))
    .addToggle((toggle) => {
      toggle.setValue(settings.enabled).onChange(async (enabled) => {
        settings.enabled = enabled;
        await context.persistSettings();
      });
    });
  const sourcesSetting = new Setting(containerEl)
    .setName(t("settings.ics.sources"))
    .setDesc(t("settings.ics.sourcesDesc"));
  sourcesSetting.settingEl.addClass("chrono-notes-wide-input-setting");
  sourcesSetting.addTextArea((text) => {
    text
      .setPlaceholder("Calendars/team.ics")
      .setValue(settings.sources.join("\n"))
      .onChange((value) => {
        settings.sources = normalizeSourceInput(value);
        context.scheduleSettingsSave();
      });
    text.inputEl.rows = 4;
    preparePathInput(text.inputEl);
    context.flushSettingsSaveOnBlur(text.inputEl);
  });
  let refreshButton: ButtonComponent;
  const refreshSetting = new Setting(containerEl)
    .setName(t("settings.ics.refresh"))
    .addButton((button) => {
      refreshButton = button;
      button.onClick(async () => {
        await context.host.refreshIcs(true);
      });
    });
  const statusList = containerEl.createDiv({ cls: "chrono-notes-ics-status" });
  const issues = statusList.createDiv();
  const loaded = statusList.createDiv();
  const loadedBody = createSettingsGuide(loaded, t("settings.ics.loadedSourceDetails"), "ics-loaded-sources");
  let closed = false;
  const renderStatus = (): void => {
    if (closed) return;
    const snapshot = context.host.getIcsSnapshot();
    refreshSetting.setDesc(formatIcsStatus(snapshot, t));
    refreshButton
      .setButtonText(snapshot?.state === "refreshing"
        ? t("settings.ics.refreshingButton")
        : t("settings.ics.refreshNow"))
      .setDisabled(context.host.isSettingsReadOnly() || snapshot?.state === "refreshing");
    issues.replaceChildren();
    loadedBody.replaceChildren();
    statusList.hidden = snapshot === null || snapshot.sourceStatuses.length === 0;
    for (const status of snapshot?.sourceStatuses ?? []) {
      const hasIssue = status.error !== null || status.skippedRecurring > 0 ||
        status.skippedInvalid > 0 || (status.skippedUnsupportedTimezone ?? 0) > 0;
      const group = hasIssue ? issues : loadedBody;
      group.createDiv({
        cls: status.error === null
          ? "chrono-notes-ics-source"
          : "chrono-notes-ics-source is-error",
        text: hasIssue ? formatIcsSourceStatus(status, t) : t("settings.ics.sourceEvents", {
          source: status.sourceLabel, events: status.eventCount,
        }),
      });
    }
    issues.hidden = issues.childElementCount === 0;
    loaded.hidden = loadedBody.childElementCount === 0;
  };
  const unsubscribe = context.host.subscribeIcs(renderStatus);
  renderStatus();
  return () => {
    closed = true;
    unsubscribe();
  };
}

const CALENDAR_SLOT_LABELS = [
  "settings.extensions.calendarSlot1",
  "settings.extensions.calendarSlot2",
  "settings.extensions.calendarSlot3",
] as const;
type CalendarSlot = 0 | 1 | 2;

function renderCalendarSelectionSlots(
  containerEl: HTMLElement,
  context: SettingsSectionContext,
  definitions: readonly CalendarExtensionDefinition[],
): void {
  const { t } = context.translator;
  const { settings } = context.host;
  const needsReview = settings.calendarSelectionNeedsReview;
  const previous = needsReview ? settings.calendarExtensions : [];
  const reviewDraft = context.calendarSelectionReviewDraft;
  let draft = (needsReview ? reviewDraft.choices : null) ??
    settings.calendarExtensions.slice(0, MAX_CALENDAR_SELECTIONS);
  if (needsReview) {
    containerEl.createEl("p", {
      cls: "setting-item-description",
      text: t("settings.extensions.calendarMigrationDesc"),
    });
    containerEl.createDiv({
      cls: "setting-item-description",
      text: t("settings.extensions.calendarMigrationPrevious"),
    });
    const previousChoices = containerEl.createEl("ul", { cls: "setting-item-description" });
    for (const choice of previous) {
      const definition = definitions.find(({ id }) => id === choice);
      previousChoices.createEl("li", {
        text: isObservanceGroup(choice)
          ? t(`observances.group.${choice}`)
          : definition === undefined ? choice : t(definition.labelKey),
      });
    }
  }

  const slotsEl = containerEl.createDiv();
  const save = async (): Promise<void> => {
    settings.calendarExtensions = draft;
    settings.calendarSelectionNeedsReview = false;
    if (needsReview) {
      reviewDraft.choices = null;
      slotsEl.querySelector<HTMLSelectElement>("[data-chrono-settings-control='calendar-extension-0']")
        ?.focus({ preventScroll: true });
    }
    context.display();
    await context.persistSettings();
  };
  const renderSlots = (focusSlot?: CalendarSlot): void => {
    slotsEl.replaceChildren();
    for (const slot of [0, 1, 2] as const) {
      const control = addCalendarExtensionSlot(slotsEl, slot, context, definitions, draft, previous,
        async (next) => {
          draft = [...updateCalendarExtensionSlot(draft, slot, next)];
          if (needsReview) {
            reviewDraft.choices = draft;
            renderSlots(slot);
          } else await save();
        });
      if (slot === focusSlot) control?.focus({ preventScroll: true });
    }
  };
  renderSlots();
  if (needsReview) {
    new Setting(containerEl).addButton((button) => {
      button.buttonEl.dataset.chronoSettingsControl = "calendar-extension-save";
      button.setButtonText(t("settings.extensions.calendarMigrationSave")).onClick(save);
    });
  }
}

function addCalendarExtensionSlot(
  containerEl: HTMLElement,
  slot: CalendarSlot,
  context: SettingsSectionContext,
  definitions: readonly CalendarExtensionDefinition[],
  selected: readonly CalendarSelection[],
  previous: readonly CalendarSelection[],
  onSelect: (next: CalendarSelection | null) => Promise<void>,
): HTMLSelectElement | undefined {
  const { t, locale } = context.translator;
  const current = selected[slot] ?? null;
  const usedByOtherSlots = new Set(selected.filter((_, index) => index !== slot));
  const definition = definitions.find(({ id }) => id === current);

  const setting = new Setting(containerEl).setName(t(CALENDAR_SLOT_LABELS[slot]));
  if (definition !== undefined) {
    setting.setDesc(isCalendarExtensionSupported(definition.id, locale)
      ? t(definition.descriptionKey)
      : t("settings.extensions.calendarExtensionUnavailable", {
        calendar: t(definition.labelKey),
      }));
  }
  let control: HTMLSelectElement | undefined;
  setting.addDropdown((dropdown) => {
    control = dropdown.selectEl;
    control.dataset.chronoSettingsControl = `calendar-extension-${slot}`;
    dropdown.addOption("", t("settings.extensions.calendarExtensionNone"));
    const calendarGroup = control.createEl("optgroup", {
      attr: { label: t("settings.extensions.calendarDateChoices") },
    });
    for (const extension of definitions) {
      if (
        !usedByOtherSlots.has(extension.id) &&
        (extension.id === current ||
          previous.includes(extension.id) ||
          isCalendarExtensionSupported(extension.id, locale))
      ) {
        calendarGroup.createEl("option", {
          text: t(extension.labelKey),
          attr: { value: extension.id },
        });
      }
    }
    const observanceGroup = control.createEl("optgroup", {
      attr: { label: t("observances.title") },
    });
    for (const id of OBSERVANCE_GROUPS) {
      if (!usedByOtherSlots.has(id)) {
        observanceGroup.createEl("option", { text: t(`observances.group.${id}`), attr: { value: id } });
      }
    }
    dropdown.setValue(current ?? "").onChange((value) => onSelect(isCalendarSelection(value) ? value : null));
  });
  return control;
}

function addHolidayRegionSlot(
  containerEl: HTMLElement,
  slot: 0 | 1 | 2,
  context: SettingsSectionContext,
  definitions: readonly HolidayRegionDefinition[],
): void {
  const { t } = context.translator;
  const selected = context.host.settings.holidayRegions;
  const current = selected[slot] ?? null;
  const usedByOtherSlots = new Set(selected.filter((_, index) => index !== slot));
  const slotKeys = [
    "settings.extensions.holidayRegionSlot1",
    "settings.extensions.holidayRegionSlot2",
    "settings.extensions.holidayRegionSlot3",
  ] as const;

  new Setting(containerEl).setName(t(slotKeys[slot])).addDropdown((dropdown) => {
    dropdown.selectEl.dataset.chronoSettingsControl = `holiday-region-${slot}`;
    dropdown.addOption("", t("settings.extensions.holidayRegionNone"));
    for (const definition of definitions) {
      if (!usedByOtherSlots.has(definition.id)) {
        dropdown.addOption(definition.id, t(definition.labelKey));
      }
    }
    dropdown.setValue(current ?? "").onChange(async (value) => {
      const next: HolidayRegion | null = value.length === 0
        ? null
        : isHolidayRegion(value) ? value : null;
      context.host.settings.holidayRegions = [
        ...updateHolidayRegionSlot(context.host.settings.holidayRegions, slot, next),
      ];
      context.display();
      await context.persistSettings();
    });
  });
}

export function normalizeSourceInput(value: string): string[] {
  return Array.from(new Set(value
    .split(/\r\n|\r|\n/)
    .map((source) => source.trim())
    .filter((source) => source.length > 0)));
}
