import { HOLIDAY_REGIONS } from "../../src/core/calendar/regional-holidays";
import { describe, expect, it } from "vitest";

import type { HolidayRegion } from "../../src/shared/settings";
import {
  HOLIDAY_REGION_DEFINITIONS,
  combineRegionalHolidayDays,
  selectRegionalHolidayDay,
  updateHolidayRegionSlot,
} from "../../src/features/calendar/holiday-region-registry";

describe("holiday region registry", () => {
  it("registers supported regions once in stable product order", () => {
    expect(HOLIDAY_REGION_DEFINITIONS.map(({ id }) => id).sort()).toEqual([...HOLIDAY_REGIONS].sort());
    expect(new Set(HOLIDAY_REGION_DEFINITIONS.map(({ id }) => id)).size).toBe(HOLIDAY_REGIONS.length);
  });

  it("maintains three compact ordered slots without duplicates", () => {
    expect(updateHolidayRegionSlot(["cn"], 2, "sg")).toEqual(["cn", "sg"]);
    expect(updateHolidayRegionSlot(["cn", "sg"], 0, null)).toEqual(["sg"]);
    expect(updateHolidayRegionSlot(["cn", "sg"], 2, "cn")).toEqual(["cn", "sg"]);
  });

  it("uses only the first selected region for the date-cell marker", () => {
    const date = { year: 2026, month: 1, day: 1 };

    expect(selectRegionalHolidayDay(date, "en-US", ["sg", "cn"]).marker).toEqual({
      kind: "holiday",
      region: "sg",
    });
    expect(selectRegionalHolidayDay(date, "en-US", ["cn", "sg"]).marker).toEqual({
      kind: "rest",
      region: "cn",
    });
  });

  it("retains a secondary makeup workday without overriding the primary marker", () => {
    const date = { year: 2026, month: 2, day: 28 };

    const holiday = selectRegionalHolidayDay(date, "zh-CN", ["tw", "cn"]);
    expect(holiday.marker).toEqual({ kind: "holiday", region: "tw" });
    expect(holiday.regionalDays).toMatchObject([
      { region: "tw", holidays: [{ name: "和平纪念日" }] },
      { region: "cn", workday: { isWorkday: true, name: "春节" } },
    ]);

    const ordinary = selectRegionalHolidayDay(date, "zh-CN", ["sg", "cn"]);
    expect(ordinary.marker).toBeNull();
    expect(ordinary.regionalDays).toMatchObject([
      { region: "cn", workday: { isWorkday: true, name: "春节" } },
    ]);
  });

  it("keeps individual work status and an aggregate workday summary", () => {
    const rest = { region: "tw", name: "Substitute holiday", isWorkday: false } as const;
    const firstWork = { region: "ru", name: "Working Saturday", isWorkday: true } as const;
    const secondWork = { region: "vn", name: "Working Saturday", isWorkday: true } as const;
    for (const workdays of [[rest, firstWork, secondWork], [firstWork, secondWork, rest]] as const) {
      const combined = combineRegionalHolidayDays(workdays.map((workday) => ({
        region: workday.region,
        holidays: workday.isWorkday ? [] : [{ region: workday.region, name: workday.name }],
        workday,
      })));
      expect(combined.workday).toBe(firstWork);
      const primary = workdays[0];
      expect(combined.marker).toEqual({
        kind: primary.isWorkday ? "work" : "rest",
        region: primary.region,
      });
      expect(combined.regionalDays.map((day) => day.workday)).toEqual(workdays);
      expect(Object.isFrozen(combined.regionalDays)).toBe(true);
    }
  });

  it("keeps employer-choice holidays visible without assigning a definite day off", () => {
    const day = selectRegionalHolidayDay({ year: 2027, month: 3, day: 26 }, "fr-CA", ["ca-qc"]);
    expect(day.holidays[0]).toMatchObject({ conditional: true });
    expect(day.marker).toBeNull();
  });

  it("rejects ids outside the explicit registry", () => {
    expect(() => selectRegionalHolidayDay(
      { year: 2026, month: 1, day: 1 },
      "en-US",
      ["unknown" as HolidayRegion],
    )).toThrow("Unknown holiday region: unknown");
  });
});
