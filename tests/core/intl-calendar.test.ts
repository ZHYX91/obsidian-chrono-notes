import { afterEach, describe, expect, it, vi } from "vitest";

import {
  clearIntlCalendarFormatterCache,
  getIntlCalendarDay,
  INTL_CALENDAR_IDS,
  isIntlCalendarDateSupported,
  isIntlCalendarSupported,
} from "../../src/core/calendar/intl-calendar";

describe("Intl calendar extensions", () => {
  afterEach(() => {
    clearIntlCalendarFormatterCache();
  });

  it.each(INTL_CALENDAR_IDS)("is available in the supported Node runtime: %s", (calendar) => {
    expect(isIntlCalendarSupported(calendar, "en")).toBe(true);
  });

  it("does not present ICU's tabular fallback as Umm al-Qura", () => {
    const first = { year: 1882, month: 11, day: 12 };
    const last = { year: 2174, month: 11, day: 25 };
    expect(isIntlCalendarDateSupported("islamic-umalqura", { year: 1882, month: 11, day: 11 })).toBe(false);
    expect(isIntlCalendarDateSupported("islamic-umalqura", first)).toBe(true);
    expect(isIntlCalendarDateSupported("islamic-umalqura", last)).toBe(true);
    expect(isIntlCalendarDateSupported("islamic-umalqura", { year: 2174, month: 11, day: 26 })).toBe(false);
    expect(() => getIntlCalendarDay({ year: 1800, month: 1, day: 1 }, "en", "islamic-umalqura"))
      .toThrow("Date outside supported range for islamic-umalqura");
  });

  it("uses compact day text and a complete accessible date", () => {
    const day = getIntlCalendarDay(
      { year: 2026, month: 7, day: 23 },
      "en",
      "persian",
    );

    expect(day).toMatchObject({
      dateText: "Mordad 1",
      events: [],
      transition: "month",
      accessibilityText: "Mordad 1, 1405 AP",
    });
  });

  it("shows the calendar month and year at their transition boundaries", () => {
    const newYear = getIntlCalendarDay(
      { year: 2026, month: 3, day: 21 },
      "fa",
      "persian",
    );
    const newMonth = getIntlCalendarDay(
      { year: 2026, month: 7, day: 23 },
      "fa",
      "persian",
    );

    expect(newYear.transition).toBe("year-month");
    expect(newYear.dateText).toContain("۱۴۰۵");
    expect(newMonth.transition).toBe("month");
    expect(newMonth.dateText).toContain("۱");
  });

  it.each(["en", "zh-CN", "zh-TW", "ar"])("displays the first Coptic year at the change of era in %s", (locale) => {
    const copticDay = (day: number) => getIntlCalendarDay({ year: 284, month: 8, day }, locale, "coptic");
    expect(copticDay(28).transition).toBeNull();
    const epoch = copticDay(29);
    expect(epoch.transition).toBe("year-month");
    expect(epoch.dateText).toBe(epoch.accessibilityText);
    expect(copticDay(30).transition).toBeNull();
  });

  it("keeps civil and Umm al-Qura Islamic calculations distinct", () => {
    const date = { year: 2026, month: 7, day: 23 };
    const civil = getIntlCalendarDay(date, "en", "islamic-civil");
    const ummAlQura = getIntlCalendarDay(date, "en", "islamic-umalqura");

    expect(civil.accessibilityText).toBe("Safar 7, 1448 AH");
    expect(ummAlQura.accessibilityText).toBe("Safar 9, 1448 AH");
  });

  it.each([
    ["islamic-civil", "zh-CN", "公元前", "伊斯兰历"],
    ["islamic-umalqura", "zh-CN", "公元前", "伊斯兰历"],
    ["islamic-civil", "zh-TW", "AH", "伊斯蘭曆"],
    ["islamic-umalqura", "zh-TW", null, "伊斯蘭曆"],
  ] as const)("uses its Chinese calendar name for %s (%s) when Intl supplies era %s", (calendar, locale, era, name) => {
    const nativeFormat = Object.getOwnPropertyDescriptor(Intl.DateTimeFormat.prototype, "format");
    if (nativeFormat === undefined) throw new Error("Intl.DateTimeFormat.format descriptor is unavailable");
    const nativeFormatToParts = Intl.DateTimeFormat.prototype.formatToParts;
    const parts = vi.spyOn(Intl.DateTimeFormat.prototype, "formatToParts").mockImplementation(function (
      this: Intl.DateTimeFormat,
      date,
    ) {
      return nativeFormatToParts.call(this, date).flatMap(part => {
        if (part.type !== "era") return [part];
        return era === null ? [] : [{ ...part, value: era }];
      });
    });
    Object.defineProperty(Intl.DateTimeFormat.prototype, "format", {
      ...nativeFormat,
      get(this: Intl.DateTimeFormat): Intl.DateTimeFormat["format"] {
        return (date) => this.formatToParts(date).map(part => part.value).join("");
      },
    });
    try {
      const last = getIntlCalendarDay({ year: 2174, month: 11, day: 25 }, locale, calendar);
      expect(last.accessibilityText).toBe(`${name}1600年12月30日`);
      const first = getIntlCalendarDay({ year: 1882, month: 11, day: 12 }, locale, calendar);
      expect(first.transition).toBe("year-month");
      expect(first.dateText).toBe(`${name}1300年1月1日`);
      expect(first.accessibilityText).toBe(first.dateText);
    } finally {
      Object.defineProperty(Intl.DateTimeFormat.prototype, "format", nativeFormat);
      parts.mockRestore();
    }
  });

  it.each([
    ["coptic", { year: 2025, month: 9, day: 11 }, /科普特|殉/u, "1742年1月1日"],
    ["ethiopic", { year: 2025, month: 9, day: 11 }, /恩|仁|慈/u, "2018年1月1日"],
    ["ethiopic", { year: 1, month: 9, day: 11 }, /世/u, "5494年1月16日"],
  ] as const)("spells out the Chinese era for %s on %j", (calendar, date, eraName, numericDate) => {
    for (const locale of ["zh-CN", "zh-TW"]) {
      const result = getIntlCalendarDay(date, locale, calendar);
      expect(result.accessibilityText).toMatch(eraName);
      expect(result.accessibilityText).toContain(numericDate);
      expect(result.accessibilityText).not.toMatch(/AM|AA/u);
      if (date.year === 2025) {
        expect(result.transition).toBe("year-month");
        expect(result.dateText).toBe(result.accessibilityText);
      }
    }
  });

  it("falls back to English for an invalid locale without changing the calendar", () => {
    const day = getIntlCalendarDay(
      { year: 2026, month: 7, day: 23 },
      "not a locale",
      "hebrew",
    );

    expect(day.accessibilityText).toBe("9 Av 5786");
  });
});
