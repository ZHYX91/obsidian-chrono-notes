import { describe, expect, it } from "vitest";

import {
  SETTINGS_SCHEMA_VERSION,
  createDefaultSettings,
  isFutureSettingsSchema,
  isSettingsMigrationRequired,
  migrateSettings,
  normalizeSettings,
} from "../../src/shared/settings";

describe("settings", () => {
  it("keeps the existing weekly note convention when changing calendar column order after upgrade", () => {
    const weekly = { enabled: true, pattern: "[Weeks]/GGGG-[W]WW", templatePath: "" };
    const legacy = { schemaVersion: 21, weekStartDay: "sunday", periodicNotes: { weekly } };
    const upgraded = normalizeSettings(migrateSettings(legacy));
    expect(upgraded).toMatchObject({
      weekStartDay: "sunday", periodicNotes: { weekly: { ...weekly, weekStartDay: "sunday" } },
    });
    const reloaded = normalizeSettings({ ...upgraded, weekStartDay: "monday" });
    expect(reloaded.periodicNotes.weekly).toEqual(upgraded.periodicNotes.weekly);
    expect(createDefaultSettings().periodicNotes.weekly.weekStartDay).toBe("monday");
  });

  it("adds disabled long-period defaults while preserving existing periodic settings", () => {
    const daily = { enabled: true, pattern: "[Journal]/YYYY-MM-DD", templatePath: "Templates/Daily.md" };
    const normalized = normalizeSettings({ schemaVersion: SETTINGS_SCHEMA_VERSION, periodicNotes: { daily } });
    expect(normalized.periodicNotes.daily).toEqual(daily);
    expect(normalized.periodicNotes.decadal).toEqual({ enabled: false, pattern: "[diary]/DEC[s]", templatePath: "" });
    expect(normalized.periodicNotes.century).toEqual({ enabled: false, pattern: "[diary]/[C]CEN", templatePath: "" });
    normalized.periodicNotes.decadal = { enabled: true, pattern: "[C]CEN/DEC[s]", templatePath: "Templates/Decade.md" };
    expect(normalizeSettings(normalized)).toEqual(normalized);
  });

  it("creates independent mutable arrays and periodic note records", () => {
    const first = createDefaultSettings();
    const second = createDefaultSettings();
    first.holidayRegions.push("sg");
    first.periodicNotes.daily.pattern = "[Daily]/YYYY-MM-DD";
    expect(second.holidayRegions).toEqual([]);
    expect(second.periodicNotes.daily.pattern).toBe("");
  });

  it("normalizes supported extensions and three ordered holiday-region slots", () => {
    expect(normalizeSettings({
      schemaVersion: 0,
      locale: "zh-CN",
      weekStartDay: "sunday",
      calendarExtensions: ["ganzhi", "chinese-lunar", "ganzhi", "unknown"],
      holidayRegions: ["sg", "cn", "sg", "unknown"],
    })).toEqual({
      ...createDefaultSettings(),
      schemaVersion: SETTINGS_SCHEMA_VERSION,
      locale: "zh-CN",
      weekStartDay: "sunday",
      calendarExtensions: ["ganzhi", "chinese-lunar"],
      holidayRegions: ["sg", "cn"],
    });
  });

  it("falls back safely for an invalid settings object", () => {
    expect(normalizeSettings(null)).toEqual(createDefaultSettings());
  });

  it("preserves explicit empty extension lists", () => {
    expect(normalizeSettings({
      calendarExtensions: [],
      holidayRegions: [],
    })).toMatchObject({
      calendarExtensions: [],
      holidayRegions: [],
    });
  });

  it("normalizes the six Intl calendar extensions and added UI locales", () => {
    for (const locale of ["ar", "fa", "he", "am", "hi"] as const) {
      expect(normalizeSettings({
        locale,
        calendarExtensions: ["persian", "islamic-umalqura"],
      })).toMatchObject({
        locale,
        calendarExtensions: ["persian", "islamic-umalqura"],
      });
    }
    expect(normalizeSettings({
      calendarExtensions: [
        "ethiopic",
        "hebrew",
        "indian",
        "islamic-civil",
      ],
    }).calendarExtensions).toEqual(["ethiopic", "hebrew", "indian"]);
  });

  it("folds saved observances into the display order without changing complete choices", () => {
    const migrated = migrateSettings({
      schemaVersion: 21,
      calendarExtensions: ["japanese-lunisolar", "chinese-lunar"],
      observances: ["western"],
    });
    expect(migrated).not.toHaveProperty("observances");
    expect(normalizeSettings(migrated)).toMatchObject({
      calendarExtensions: ["japanese-lunisolar", "chinese-lunar", "western"],
      calendarSelectionNeedsReview: false,
    });
    expect(normalizeSettings(migrateSettings({
      schemaVersion: 21, calendarExtensions: [], observances: [],
    })).calendarExtensions).toEqual([]);
  });

  it("keeps all legacy choices active across saves until the user finishes their selection", () => {
    const settings = normalizeSettings(migrateSettings({
      schemaVersion: 21,
      calendarExtensions: ["chinese-lunar", "ganzhi"],
      observances: ["western", "orthodox", "nowruz", "hebrew-feasts", "ethiopian-new-year"],
    }));
    const active = [
      "chinese-lunar", "ganzhi", "western", "orthodox", "nowruz", "hebrew-feasts", "ethiopian-new-year",
    ];
    expect(settings.calendarSelectionNeedsReview).toBe(true);
    expect(settings.calendarExtensions).toEqual(active);
    const saved = JSON.stringify({ ...settings, holidayRegions: ["jp"] });
    expect(normalizeSettings(migrateSettings(JSON.parse(saved)))).toMatchObject({
      calendarExtensions: active, calendarSelectionNeedsReview: true, holidayRegions: ["jp"],
    });
    settings.calendarExtensions = ["hebrew-feasts", "chinese-lunar", "western"];
    settings.calendarSelectionNeedsReview = false;
    expect(normalizeSettings(migrateSettings(JSON.parse(JSON.stringify(settings))))).toEqual(settings);
  });

  it.each([
    "vietnamese-lunar", "korean-lunar", "japanese-lunisolar", "japanese-era",
    "french-republican", "chol-qij", "indian-panchanga",
  ])("preserves the saved %s display in either slot", (id) => {
    for (const selected of [[id, "julian"], ["julian", id]]) {
      const settings = normalizeSettings({ calendarExtensions: selected });
      expect(settings.calendarExtensions).toEqual(selected);
      expect(normalizeSettings(settings).calendarExtensions).toEqual(selected);
    }
  });

  it("normalizes independent note-creation confirmation flags", () => {
    expect(
      normalizeSettings({
        confirmPeriodicNoteCreation: false,
        confirmIntervalNoteCreation: true,
        cascadeLargerNotes: false,
      }),
    ).toMatchObject({
      confirmPeriodicNoteCreation: false,
      confirmIntervalNoteCreation: true,
      cascadeLargerNotes: false,
    });
    expect(
      normalizeSettings({
        confirmPeriodicNoteCreation: "false",
        confirmIntervalNoteCreation: 0,
        cascadeLargerNotes: 1,
      }),
    ).toMatchObject({
      confirmPeriodicNoteCreation: true,
      confirmIntervalNoteCreation: true,
      cascadeLargerNotes: true,
    });
  });

  it("does not translate the removed shared confirmation flag", () => {
    expect(normalizeSettings({ confirmBeforeCreate: false })).toMatchObject({
      confirmPeriodicNoteCreation: true,
      confirmIntervalNoteCreation: true,
    });
  });

  it("defaults hover previews on and normalizes only explicit boolean values", () => {
    expect(createDefaultSettings().showHoverPreview).toBe(true);
    expect(normalizeSettings({ showHoverPreview: false }).showHoverPreview).toBe(false);
    expect(normalizeSettings({ showHoverPreview: "false" }).showHoverPreview).toBe(true);
  });

  it("normalizes the note-indicator visibility independently of removed positions", () => {
    expect(createDefaultSettings().showNoteIndicators).toBe(true);
    expect(normalizeSettings({ showNoteIndicators: false }).showNoteIndicators).toBe(false);
    expect(normalizeSettings({ showNoteIndicators: true }).showNoteIndicators).toBe(true);
    expect(normalizeSettings({ showNoteIndicators: "false" }).showNoteIndicators).toBe(true);
    expect(normalizeSettings({ indicatorPosition: "hidden" })).toMatchObject({
      showNoteIndicators: true,
    });
    expect(normalizeSettings({ indicatorPosition: "left" })).not.toHaveProperty(
      "indicatorPosition",
    );
  });

  it("normalizes both quarter name modes and falls back to number", () => {
    expect(createDefaultSettings().quarterNameMode).toBe("number");
    expect(normalizeSettings({ quarterNameMode: "number" }).quarterNameMode).toBe("number");
    expect(normalizeSettings({ quarterNameMode: "chinese" }).quarterNameMode).toBe("chinese");
    expect(normalizeSettings({ quarterNameMode: "season" }).quarterNameMode).toBe("number");
    expect(normalizeSettings({ quarterNameMode: null }).quarterNameMode).toBe("number");
  });

  it("normalizes all font modes and clamps the fixed factor to legacy bounds", () => {
    expect(createDefaultSettings()).toMatchObject({
      fontSizeMode: "immutable",
      immutableFontSizeFactor: 10,
    });
    for (const fontSizeMode of ["follow-obsidian", "follow-widget", "immutable"] as const) {
      expect(normalizeSettings({ fontSizeMode }).fontSizeMode).toBe(fontSizeMode);
    }
    expect(normalizeSettings({ fontSizeMode: "viewport" }).fontSizeMode).toBe("immutable");
    expect(normalizeSettings({ immutableFontSizeFactor: -4 }).immutableFontSizeFactor).toBe(0);
    expect(normalizeSettings({ immutableFontSizeFactor: 7.9 }).immutableFontSizeFactor).toBe(7);
    expect(normalizeSettings({ immutableFontSizeFactor: 99 }).immutableFontSizeFactor).toBe(20);
    expect(normalizeSettings({ immutableFontSizeFactor: "12" }).immutableFontSizeFactor).toBe(10);
  });

  it("defaults task progress on and accepts only explicit boolean values", () => {
    expect(createDefaultSettings().showTaskProgress).toBe(true);
    expect(normalizeSettings({ showTaskProgress: true }).showTaskProgress).toBe(true);
    expect(normalizeSettings({ showTaskProgress: false }).showTaskProgress).toBe(false);
    expect(normalizeSettings({ showTaskProgress: "false" }).showTaskProgress).toBe(true);
    expect(normalizeSettings({ showTaskProgress: null }).showTaskProgress).toBe(true);
  });

  it("defaults Properties date interception off and accepts only booleans", () => {
    expect(createDefaultSettings().interceptPropertyDateClicks).toBe(false);
    expect(normalizeSettings({ interceptPropertyDateClicks: true }).interceptPropertyDateClicks)
      .toBe(true);
    expect(normalizeSettings({ interceptPropertyDateClicks: false }).interceptPropertyDateClicks)
      .toBe(false);
    expect(normalizeSettings({ interceptPropertyDateClicks: "true" }).interceptPropertyDateClicks)
      .toBe(false);
  });

  it("opts new vaults out of link creation and preserves both effective choices on upgrade", () => {
    expect(createDefaultSettings().createMissingPeriodicNotesFromLinks).toBe(false);
    expect(migrateSettings({ schemaVersion: 19, interceptPropertyDateClicks: true }))
      .toMatchObject({ createMissingPeriodicNotesFromLinks: true, interceptPropertyDateClicks: true });
    expect(normalizeSettings(migrateSettings({ schemaVersion: 21 })))
      .toMatchObject({ createMissingPeriodicNotesFromLinks: true, interceptPropertyDateClicks: true });
    expect(normalizeSettings(migrateSettings({
      schemaVersion: 21,
      interceptPropertyDateClicks: false,
      createMissingPeriodicNotesFromLinks: true,
    }))).toMatchObject({ createMissingPeriodicNotesFromLinks: true, interceptPropertyDateClicks: false });
    expect(normalizeSettings(migrateSettings({
      schemaVersion: 21,
      interceptPropertyDateClicks: true,
      createMissingPeriodicNotesFromLinks: false,
    }))).toMatchObject({ createMissingPeriodicNotesFromLinks: false, interceptPropertyDateClicks: true });
    expect(normalizeSettings({
      schemaVersion: SETTINGS_SCHEMA_VERSION,
      interceptPropertyDateClicks: false,
      createMissingPeriodicNotesFromLinks: false,
    })).toMatchObject({ createMissingPeriodicNotesFromLinks: false, interceptPropertyDateClicks: false });
    expect(normalizeSettings({ createMissingPeriodicNotesFromLinks: "true" })
      .createMissingPeriodicNotesFromLinks).toBe(false);
  });

  it("normalizes the Properties date display format independently of YAML", () => {
    expect(createDefaultSettings()).toMatchObject({
      propertyDateDisplayFormat: "system",
      propertyTimeDisplayFormat: "system",
      propertyDateCustomFormat: "YYYY-MM-DD dddd",
      propertyTimeCustomFormat: "HH:mm",
    });
    for (const format of [
      "system",
      "ymd-dash",
      "ymd-slash",
      "ymd-slash-padded",
      "dmy-slash",
      "mdy-slash",
      "custom",
    ] as const) {
      expect(normalizeSettings({ propertyDateDisplayFormat: format })
        .propertyDateDisplayFormat).toBe(format);
    }
    for (const format of [
      "system",
      "24-hour",
      "24-hour-seconds",
      "12-hour",
      "12-hour-seconds",
      "custom",
    ] as const) {
      expect(normalizeSettings({ propertyTimeDisplayFormat: format })
        .propertyTimeDisplayFormat).toBe(format);
    }
    expect(normalizeSettings({ propertyDateDisplayFormat: "locale" })
      .propertyDateDisplayFormat).toBe("system");
    expect(normalizeSettings({ propertyTimeDisplayFormat: "locale" })
      .propertyTimeDisplayFormat).toBe("system");
    expect(normalizeSettings({
      propertyDateCustomFormat: "dddd, MMMM D, YYYY",
      propertyTimeCustomFormat: "HH:mm:ss.SSS",
    })).toMatchObject({
      propertyDateCustomFormat: "dddd, MMMM D, YYYY",
      propertyTimeCustomFormat: "HH:mm:ss.SSS",
    });
  });

  it("persists the first-use guide marker through schema normalization", () => {
    expect(createDefaultSettings().firstUseGuideSeen).toBe(false);
    expect(normalizeSettings({ firstUseGuideSeen: true }).firstUseGuideSeen).toBe(true);
    expect(normalizeSettings({ firstUseGuideSeen: "true" }).firstUseGuideSeen).toBe(false);
  });

  it("normalizes Note Navbar visibility and persisted related-range collapse", () => {
    expect(createDefaultSettings()).toMatchObject({
      showNoteNavbar: true,
      relatedIntervalNotesCollapsed: false,
    });
    expect(normalizeSettings({
      showNoteNavbar: false,
      relatedIntervalNotesCollapsed: true,
    })).toMatchObject({
      showNoteNavbar: false,
      relatedIntervalNotesCollapsed: true,
    });
    expect(normalizeSettings({
      showNoteNavbar: "false",
      relatedIntervalNotesCollapsed: 1,
    })).toMatchObject({
      showNoteNavbar: true,
      relatedIntervalNotesCollapsed: false,
    });
  });

  it("normalizes independent local ICS settings without sharing source arrays", () => {
    expect(createDefaultSettings().ics).toEqual({ enabled: false, sources: [] });
    const normalized = normalizeSettings({
      ics: {
        enabled: true,
        sources: [" Calendar/team.ics ", "Calendar/team.ics", "", 42],
      },
    });
    expect(normalized.ics).toEqual({ enabled: true, sources: ["Calendar/team.ics"] });

    normalized.ics.sources.push("changed.ics");
    expect(createDefaultSettings().ics.sources).toEqual([]);
    expect(normalizeSettings({ ics: { enabled: "true", sources: "team.ics" } }).ics)
      .toEqual({ enabled: false, sources: [] });
  });

  it("normalizes heatmap dimension and positive integer step", () => {
    expect(createDefaultSettings()).toMatchObject({
      statisticDisplayDimension: "word-count",
      statisticValueStep: 200,
      yearViewHeatmap: false,
    });
    expect(normalizeSettings({
      statisticDisplayDimension: "task-completion-rate",
      statisticValueStep: 25.9,
    })).toMatchObject({
      statisticDisplayDimension: "task-completion-rate",
      statisticValueStep: 25,
    });
    expect(normalizeSettings({
      statisticDisplayDimension: "unknown",
      statisticValueStep: 0,
    })).toMatchObject({
      statisticDisplayDimension: "word-count",
      statisticValueStep: 200,
    });
    expect(normalizeSettings({ yearViewHeatmap: true }).yearViewHeatmap).toBe(true);
    expect(normalizeSettings({ yearViewHeatmap: "true" }).yearViewHeatmap).toBe(false);
  });

  it("normalizes the selected template engine without silent fallback values", () => {
    expect(normalizeSettings({ templateEngine: "templater" }).templateEngine).toBe("templater");
    expect(normalizeSettings({ templateEngine: "unknown" }).templateEngine).toBe("builtin");
  });

  it("normalizes partial periodic note settings without sharing nested values", () => {
    const normalized = normalizeSettings({
      periodicNotes: {
        daily: {
          enabled: true,
          pattern: "[Daily]/YYYY-MM-DD",
          templatePath: "Templates/Daily.md",
        },
        weekly: {
          enabled: "yes",
          pattern: 123,
          templatePath: null,
        },
        invented: {
          enabled: true,
          pattern: "invented",
          templatePath: "invented",
        },
      },
    });

    expect(normalized.periodicNotes.daily).toEqual({
      enabled: true,
      pattern: "[Daily]/YYYY-MM-DD",
      templatePath: "Templates/Daily.md",
    });
    expect(normalized.periodicNotes.weekly).toEqual({
      enabled: false,
      pattern: "",
      templatePath: "",
      weekStartDay: "monday",
    });
    expect(Object.keys(normalized.periodicNotes)).toEqual([
      "daily",
      "weekly",
      "monthly",
      "quarterly",
      "yearly",
      "decadal",
      "century",
    ]);

    normalized.periodicNotes.daily.pattern = "changed";
    expect(createDefaultSettings().periodicNotes.daily.pattern).toBe("");
  });

  it("normalizes range note settings without sharing the nested defaults", () => {
    expect(createDefaultSettings().rangeNotes).toEqual({
      showInCalendar: true,
      folder: "Calendar/Range Notes",
      templatePath: "",
      scanScope: "range-folder",
      customFolder: "",
      monthViewLimit: 2,
      weekViewLimit: 5,
    });
    const normalized = normalizeSettings({
      rangeNotes: {
        showInCalendar: false,
        folder: "Projects/Ranges",
        templatePath: "Templates/Range.md",
        scanScope: "entire-vault",
        customFolder: 42,
        monthViewLimit: 3.8,
        weekViewLimit: 0,
      },
    });
    expect(normalized.rangeNotes).toEqual({
      showInCalendar: false,
      folder: "Projects/Ranges",
      templatePath: "Templates/Range.md",
      scanScope: "entire-vault",
      customFolder: "",
      monthViewLimit: 3,
      weekViewLimit: 5,
    });
    normalized.rangeNotes.folder = "changed";
    expect(createDefaultSettings().rangeNotes.folder).toBe("Calendar/Range Notes");
  });

  it("migrates every published settings schema through the current version", () => {
    for (let schemaVersion = 1; schemaVersion <= SETTINGS_SCHEMA_VERSION; schemaVersion += 1) {
      const migrated = migrateSettings({ schemaVersion });
      expect(migrated.schemaVersion).toBe(SETTINGS_SCHEMA_VERSION);
      const expected = createDefaultSettings();
      if (schemaVersion < 22) {
        expected.interceptPropertyDateClicks = true;
        expected.createMissingPeriodicNotesFromLinks = true;
      }
      if (schemaVersion < 21) {
        expected.calendarExtensions = ["chinese-lunar"];
        expected.holidayRegions = ["cn", "sg"];
      }
      if (schemaVersion < 19) {
        for (const config of Object.values(expected.periodicNotes)) config.pathLocale = "en";
      }
      expect(normalizeSettings(migrated)).toEqual(expected);
    }
  });

  it("adds indicator visibility without translating the removed position setting", () => {
    expect(normalizeSettings(migrateSettings({ schemaVersion: 13 }))).toMatchObject({
      schemaVersion: SETTINGS_SCHEMA_VERSION,
      showNoteIndicators: true,
    });
    expect(normalizeSettings(migrateSettings({
      schemaVersion: SETTINGS_SCHEMA_VERSION,
      indicatorPosition: "hidden",
    }))).toMatchObject({
      schemaVersion: SETTINGS_SCHEMA_VERSION,
      showNoteIndicators: true,
    });
  });

  it("replaces the shared creation confirmation with independent defaults at schema 15", () => {
    const migrated = migrateSettings({
      schemaVersion: 14,
      confirmBeforeCreate: false,
    });

    expect(migrated).toMatchObject({
      schemaVersion: SETTINGS_SCHEMA_VERSION,
      confirmPeriodicNoteCreation: true,
      confirmIntervalNoteCreation: true,
    });
    expect(migrated).not.toHaveProperty("confirmBeforeCreate");
  });

  it("adds the default quarter name mode at schema 10 without replacing a valid value", () => {
    expect(migrateSettings({ schemaVersion: 9 })).toMatchObject({
      schemaVersion: SETTINGS_SCHEMA_VERSION,
      quarterNameMode: "number",
    });
    expect(migrateSettings({
      schemaVersion: 9,
      quarterNameMode: "chinese",
    })).toMatchObject({
      schemaVersion: SETTINGS_SCHEMA_VERSION,
      quarterNameMode: "chinese",
    });
  });

  it("adds legacy-compatible font defaults at schema 11 without replacing valid values", () => {
    expect(migrateSettings({ schemaVersion: 10 })).toMatchObject({
      schemaVersion: SETTINGS_SCHEMA_VERSION,
      fontSizeMode: "immutable",
      immutableFontSizeFactor: 10,
    });
    expect(migrateSettings({
      schemaVersion: 10,
      fontSizeMode: "follow-widget",
      immutableFontSizeFactor: 18,
    })).toMatchObject({
      schemaVersion: SETTINGS_SCHEMA_VERSION,
      fontSizeMode: "follow-widget",
      immutableFontSizeFactor: 18,
    });
  });

  it("adds the legacy todo annotation default and converts it at schema 16", () => {
    expect(migrateSettings({ schemaVersion: 11 })).toMatchObject({
      schemaVersion: SETTINGS_SCHEMA_VERSION,
      showTaskProgress: true,
    });
    expect(migrateSettings({
      schemaVersion: 11,
      todoAnnotationMode: "color",
    })).toMatchObject({
      schemaVersion: SETTINGS_SCHEMA_VERSION,
      showTaskProgress: true,
    });
  });

  it.each([
    ["none", false],
    ["color", true],
    ["hole", true],
  ] as const)("migrates legacy task annotation %s to task progress %s", (
    todoAnnotationMode,
    showTaskProgress,
  ) => {
    const migrated = migrateSettings({
      schemaVersion: 15,
      todoAnnotationMode,
    });

    expect(migrated).toMatchObject({
      schemaVersion: SETTINGS_SCHEMA_VERSION,
      showTaskProgress,
    });
    expect(migrated).not.toHaveProperty("todoAnnotationMode");
  });

  it("migrates released schema 15 calendar selections and periodic paths at schema 17", () => {
    const raw = {
      schemaVersion: 15,
      locale: "zh-CN",
      calendarOverlays: ["ganzhi", "chinese-lunar"],
      holidayRegions: ["sg", "cn"],
      todoAnnotationMode: "hole",
      periodicNotes: {
        daily: {
          enabled: true,
          pattern: "'Daily'/yyyy-MM-dd",
          templatePath: "Templates/Daily.md",
        },
        weekly: {
          enabled: true,
          pattern: "'Weekly'/kkkk-'W'WW",
          templatePath: "Templates/Weekly.md",
        },
        monthly: {
          enabled: true,
          pattern: "'Monthly'/yyyy-MM",
          templatePath: "Templates/Monthly.md",
        },
        quarterly: {
          enabled: true,
          pattern: "'Quarterly'/yyyy-'Q'q",
          templatePath: "Templates/Quarterly.md",
        },
        yearly: {
          enabled: true,
          pattern: "'Yearly'/yyyy",
          templatePath: "Templates/Yearly.md",
        },
      },
      ics: {
        enabled: true,
        sources: ["Calendar/team.ics"],
      },
    };
    const before = structuredClone(raw);
    const migrated = migrateSettings(raw);

    expect(raw).toEqual(before);
    expect(migrated).toMatchObject({
      schemaVersion: SETTINGS_SCHEMA_VERSION,
      calendarExtensions: ["ganzhi", "chinese-lunar"],
      showTaskProgress: true,
      periodicNotes: {
        daily: {
          enabled: true,
          pattern: "[Daily]/YYYY-MM-DD",
          templatePath: "Templates/Daily.md",
        },
        weekly: {
          enabled: true,
          pattern: "[Weekly]/GGGG-[W]WW",
          templatePath: "Templates/Weekly.md",
        },
        monthly: {
          enabled: true,
          pattern: "[Monthly]/YYYY-MM",
          templatePath: "Templates/Monthly.md",
        },
        quarterly: {
          enabled: true,
          pattern: "[Quarterly]/YYYY-[Q]Q",
          templatePath: "Templates/Quarterly.md",
        },
        yearly: {
          enabled: true,
          pattern: "[Yearly]/YYYY",
          templatePath: "Templates/Yearly.md",
        },
      },
      holidayRegions: ["sg", "cn"],
      ics: {
        enabled: true,
        sources: ["Calendar/team.ics"],
      },
    });
    expect(migrated).not.toHaveProperty("calendarOverlays");
    expect(migrated).not.toHaveProperty("todoAnnotationMode");
    expect(migrateSettings(migrated)).toEqual(migrated);
  });

  it("preserves current Moment and unrecognized custom patterns during schema 17 migration", () => {
    const migrated = migrateSettings({
      schemaVersion: 16,
      calendarExtensions: ["persian"],
      calendarOverlays: ["ganzhi"],
      periodicNotes: {
        daily: {
          enabled: true,
          pattern: "[Journal]/YYYY-MM-DD",
          templatePath: "",
        },
        weekly: {
          enabled: true,
          pattern: "yyyy-oo",
          templatePath: "",
        },
      },
    });

    expect(migrated).toMatchObject({
      schemaVersion: SETTINGS_SCHEMA_VERSION,
      calendarExtensions: ["persian"],
      periodicNotes: {
        daily: {
          pattern: "[Journal]/YYYY-MM-DD",
        },
        weekly: {
          pattern: "yyyy-oo",
        },
      },
    });
    expect(migrated).not.toHaveProperty("calendarOverlays");
  });

  it("adds enabled Properties date interception at schema 13 without replacing a valid value", () => {
    expect(migrateSettings({ schemaVersion: 12 })).toMatchObject({
      schemaVersion: SETTINGS_SCHEMA_VERSION,
      interceptPropertyDateClicks: true,
    });
    expect(migrateSettings({
      schemaVersion: 12,
      interceptPropertyDateClicks: false,
    })).toMatchObject({
      schemaVersion: SETTINGS_SCHEMA_VERSION,
      interceptPropertyDateClicks: false,
    });
  });

  it("adds system Properties date and time display formats at schema 18", () => {
    expect(migrateSettings({ schemaVersion: 17 })).toMatchObject({
      schemaVersion: SETTINGS_SCHEMA_VERSION,
      propertyDateDisplayFormat: "system",
      propertyTimeDisplayFormat: "system",
      propertyDateCustomFormat: "YYYY-MM-DD dddd",
      propertyTimeCustomFormat: "HH:mm",
    });
    expect(migrateSettings({
      schemaVersion: 17,
      propertyDateDisplayFormat: "dmy-slash",
      propertyTimeDisplayFormat: "12-hour",
      propertyDateCustomFormat: "DD.MM.YYYY",
      propertyTimeCustomFormat: "h:mm A",
    })).toMatchObject({
      schemaVersion: SETTINGS_SCHEMA_VERSION,
      propertyDateDisplayFormat: "dmy-slash",
      propertyTimeDisplayFormat: "12-hour",
      propertyDateCustomFormat: "DD.MM.YYYY",
      propertyTimeCustomFormat: "h:mm A",
    });
  });

  it("preserves valid historical values while adding later schema defaults", () => {
    const migrated = migrateSettings({
      schemaVersion: 1,
      locale: "zh-TW",
      weekStartDay: "sunday",
      calendarExtensions: [],
      holidayRegions: ["sg"],
    });

    expect(migrated).toMatchObject({
      schemaVersion: SETTINGS_SCHEMA_VERSION,
      locale: "zh-TW",
      weekStartDay: "sunday",
      calendarExtensions: [],
      holidayRegions: ["sg"],
      showHoverPreview: true,
      showNoteNavbar: true,
      relatedIntervalNotesCollapsed: false,
      firstUseGuideSeen: false,
      statisticDisplayDimension: "word-count",
      statisticValueStep: 200,
      yearViewHeatmap: false,
      confirmPeriodicNoteCreation: true,
      confirmIntervalNoteCreation: true,
      cascadeLargerNotes: true,
      templateEngine: "builtin",
      ics: { enabled: false, sources: [] },
    });
    expect(normalizeSettings(migrated)).toMatchObject({
      locale: "zh-TW",
      weekStartDay: "sunday",
      calendarExtensions: [],
      holidayRegions: ["sg"],
    });
  });

  it("treats missing or invalid schema versions as version 1", () => {
    for (const schemaVersion of [undefined, null, 0, -1, 1.5, "7"]) {
      const migrated = migrateSettings({ schemaVersion, locale: "en" });
      expect(migrated).toMatchObject({
        schemaVersion: SETTINGS_SCHEMA_VERSION,
        locale: "en",
      });
    }
  });

  it("does not downgrade future schemas before normalizing known runtime fields", () => {
    const raw = {
      schemaVersion: SETTINGS_SCHEMA_VERSION + 1,
      locale: "en",
      futureSetting: { enabled: true },
    };
    const migrated = migrateSettings(raw);

    expect(migrated).toEqual(raw);
    expect(migrated).not.toBe(raw);
    expect(normalizeSettings(migrated)).toEqual({
      ...createDefaultSettings(),
      locale: "en",
    });
    expect(isFutureSettingsSchema(raw)).toBe(true);
    expect(isFutureSettingsSchema({ schemaVersion: SETTINGS_SCHEMA_VERSION })).toBe(false);
    expect(isFutureSettingsSchema(null)).toBe(false);
  });

  it("requests persistence only for existing settings that require migration", () => {
    expect(isSettingsMigrationRequired(null)).toBe(false);
    expect(isSettingsMigrationRequired({ schemaVersion: SETTINGS_SCHEMA_VERSION }))
      .toBe(false);
    expect(isSettingsMigrationRequired({ schemaVersion: SETTINGS_SCHEMA_VERSION + 1 }))
      .toBe(false);
    expect(isSettingsMigrationRequired({ schemaVersion: 15 })).toBe(true);
    expect(isSettingsMigrationRequired({ locale: "en" })).toBe(true);
  });

  it("migrates idempotently without mutating or sharing input values", () => {
    const raw = {
      schemaVersion: 7,
      holidayRegions: ["sg"],
      ics: {
        enabled: true,
        sources: ["Calendar/team.ics"],
      },
    };
    const before = structuredClone(raw);
    const first = migrateSettings(raw);
    const second = migrateSettings(first);
    const normalized = normalizeSettings(second);

    expect(raw).toEqual(before);
    expect(second).toEqual(first);
    normalized.holidayRegions.push("cn");
    normalized.ics.sources.push("Calendar/other.ics");
    expect(raw).toEqual(before);
  });
});
