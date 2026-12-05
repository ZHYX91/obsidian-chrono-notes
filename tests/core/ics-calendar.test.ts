import { describe, expect, it } from "vitest";

import {
  buildIcsDateIndex,
  MAX_ICS_EVENTS_PER_SOURCE,
  MAX_ICS_SOURCE_BYTES,
  parseIcsCalendar,
} from "../../src/core/calendar/ics-calendar";

describe("ICS calendar parsing", () => {
  it("rejects oversized byte and event inputs before constructing components", () => {
    expect(() => parseIcsCalendar(
      "x".repeat(MAX_ICS_SOURCE_BYTES + 1),
      "large.ics",
      { displayZone: "UTC" },
    )).toThrow(`exceeds ${MAX_ICS_SOURCE_BYTES} bytes`);

    const events = ["BEGIN:VCALENDAR"];
    for (let index = 0; index <= MAX_ICS_EVENTS_PER_SOURCE; index += 1) {
      events.push("BEGIN:VEVENT", "END:VEVENT");
    }
    events.push("END:VCALENDAR");
    expect(() => parseIcsCalendar(events.join("\n"), "many.ics", {
      displayZone: "UTC",
    })).toThrow(`exceeds ${MAX_ICS_EVENTS_PER_SOURCE} events`);
  });

  it("rejects ambiguous top-level parse results before component construction", () => {
    expect(() => parseIcsCalendar([
      "BEGIN:VCALENDAR",
      "END:VCALENDAR",
      "BEGIN:VCALENDAR",
      "END:VCALENDAR",
    ].join("\n"), "multiple.ics", { displayZone: "UTC" })).toThrow(
      "ICS source must contain exactly one calendar component",
    );
  });

  it("preserves standalone events and ignores nested alarm fields when classifying them", () => {
    const lines = [
      "begin:vevent", "DTSTART;VALUE=DATE:20261122", "SUMMARY:Reminder",
      "BEGIN:VALARM", "STATUS:CANCELLED", "END:VALARM", "end:vevent",
    ];
    const parsed = parseIcsCalendar(lines.join("\r"), "event.ics", { displayZone: "UTC" });
    expect(parsed).toMatchObject({
      events: [{ id: "event.ics#0", title: "Reminder", isAllDay: true }],
      skippedInvalid: 0, skippedRecurring: 0,
    });
  });

  it.each([
    ["BEGIN:VCALENDAR", "BEGIN:VEVENT", "END:VCALENDAR"],
    ["BEGIN:VCALENDAR", "BEGIN:VEVENT", "END:VEVENT"],
  ])("rejects an unbalanced component envelope", (...lines) => {
    expect(() => parseIcsCalendar(lines.join("\n"), "broken.ics", { displayZone: "UTC" }))
      .toThrow(/component/iu);
  });

  it("handles BOM, folded lines, escaped text, and multiple events", () => {
    const parsed = parseIcsCalendar([
      "\uFEFFBEGIN:VCALENDAR",
      "VERSION:2.0",
      "BEGIN:VEVENT",
      "UID:folded",
      "DTSTART;VALUE=DATE:20260506",
      "DTEND;VALUE=DATE:20260507",
      "SUMMARY:Quarterly\\, review\\n",
      " Room A",
      "END:VEVENT",
      "BEGIN:VEVENT",
      "UID:plain",
      "DTSTART:20260506T090000",
      "DTEND:20260506T100000",
      "SUMMARY:Plain event",
      "END:VEVENT",
      "END:VCALENDAR",
    ].join("\r\n"), "Calendar/team.ics", { displayZone: "Asia/Shanghai" });

    expect(parsed.events).toHaveLength(2);
    expect(parsed.events[0]).toMatchObject({
      id: "folded",
      source: "Calendar/team.ics",
      sourceLabel: "team.ics",
      title: "Quarterly, review\nRoom A",
      isAllDay: true,
      start: { date: { year: 2026, month: 5, day: 6 }, timeMinutes: null },
      endExclusive: { date: { year: 2026, month: 5, day: 7 }, timeMinutes: null },
    });
    expect(Object.isFrozen(parsed)).toBe(true);
    expect(Object.isFrozen(parsed.events)).toBe(true);
    expect(Object.isFrozen(parsed.events[0]?.start.date)).toBe(true);
  });

  it("converts UTC and TZID times while keeping floating times in the display zone", () => {
    const parsed = parseIcsCalendar([
      "BEGIN:VCALENDAR",
      "BEGIN:VEVENT",
      "UID:utc",
      "DTSTART:20260506T003000Z",
      "DTEND:20260506T013000Z",
      "SUMMARY:UTC event",
      "END:VEVENT",
      "BEGIN:VEVENT",
      "UID:tzid",
      "DTSTART;TZID=/freeassociation.sourceforge.net/America/New_York:20260506T203000",
      "DTEND;TZID=/freeassociation.sourceforge.net/America/New_York:20260506T213000",
      "SUMMARY:New York event",
      "END:VEVENT",
      "BEGIN:VEVENT",
      "UID:floating",
      "DTSTART:20260506T090000",
      "DTEND:20260506T100000",
      "SUMMARY:Floating event",
      "END:VEVENT",
      "END:VCALENDAR",
    ].join("\n"), "zones.ics", { displayZone: "Asia/Shanghai" });

    expect(parsed.events.map((event) => ({
      id: event.id,
      date: event.start.date,
      timeMinutes: event.start.timeMinutes,
    }))).toEqual([
      { id: "utc", date: { year: 2026, month: 5, day: 6 }, timeMinutes: 8 * 60 + 30 },
      { id: "tzid", date: { year: 2026, month: 5, day: 7 }, timeMinutes: 8 * 60 + 30 },
      { id: "floating", date: { year: 2026, month: 5, day: 6 }, timeMinutes: 9 * 60 },
    ]);
  });

  it("uses embedded VTIMEZONE definitions for custom TZIDs", () => {
    const parsed = parseIcsCalendar([
      "BEGIN:VCALENDAR",
      "VERSION:2.0",
      "BEGIN:VTIMEZONE",
      "TZID:Custom/Plus0230",
      "BEGIN:STANDARD",
      "DTSTART:19700101T000000",
      "TZOFFSETFROM:+0230",
      "TZOFFSETTO:+0230",
      "TZNAME:CUSTOM",
      "END:STANDARD",
      "END:VTIMEZONE",
      "BEGIN:VEVENT",
      "UID:custom-zone",
      "DTSTART;TZID=Custom/Plus0230:20260506T090000",
      "DTEND;TZID=Custom/Plus0230:20260506T100000",
      "SUMMARY:Custom zone event",
      "END:VEVENT",
      "END:VCALENDAR",
    ].join("\n"), "custom-zone.ics", { displayZone: "UTC" });

    expect(parsed.skippedInvalid).toBe(0);
    expect(parsed.events).toHaveLength(1);
    expect(parsed.events[0]).toMatchObject({
      id: "custom-zone",
      start: {
        date: { year: 2026, month: 5, day: 6 },
        timeMinutes: 6 * 60 + 30,
      },
      endExclusive: {
        date: { year: 2026, month: 5, day: 6 },
        timeMinutes: 7 * 60 + 30,
      },
    });
  });

  it("keeps nominal-day duration distinct from exact hours across a custom DST transition", () => {
    const parsed = parseIcsCalendar([
      "BEGIN:VCALENDAR",
      "BEGIN:VTIMEZONE",
      "TZID:Custom/Eastern",
      "BEGIN:DAYLIGHT",
      "DTSTART:20250309T020000",
      "TZOFFSETFROM:-0500",
      "TZOFFSETTO:-0400",
      "RRULE:FREQ=YEARLY;BYMONTH=3;BYDAY=2SU",
      "END:DAYLIGHT",
      "BEGIN:STANDARD",
      "DTSTART:20251102T020000",
      "TZOFFSETFROM:-0400",
      "TZOFFSETTO:-0500",
      "RRULE:FREQ=YEARLY;BYMONTH=11;BYDAY=1SU",
      "END:STANDARD",
      "END:VTIMEZONE",
      "BEGIN:VEVENT",
      "UID:nominal-day",
      "DTSTART;TZID=Custom/Eastern:20260307T120000",
      "DURATION:P1D",
      "END:VEVENT",
      "BEGIN:VEVENT",
      "UID:exact-hours",
      "DTSTART;TZID=Custom/Eastern:20260307T120000",
      "DURATION:PT24H",
      "END:VEVENT",
      "END:VCALENDAR",
    ].join("\n"), "dst.ics", { displayZone: "UTC" });

    expect(parsed.skippedInvalid).toBe(0);
    expect(parsed.skippedUnsupportedTimezone).toBe(0);
    expect(parsed.events.map((event) => ({
      id: event.id,
      start: event.start.timestamp,
      end: event.endExclusive.timestamp,
    }))).toEqual([
      {
        id: "nominal-day",
        start: Date.parse("2026-03-07T17:00:00Z"),
        end: Date.parse("2026-03-08T16:00:00Z"),
      },
      {
        id: "exact-hours",
        start: Date.parse("2026-03-07T17:00:00Z"),
        end: Date.parse("2026-03-08T17:00:00Z"),
      },
    ]);
  });

  it("separates unsupported source time zones from invalid dates and retains empty titles", () => {
    const parsed = parseIcsCalendar([
      "BEGIN:VCALENDAR",
      "BEGIN:VEVENT",
      "UID:unknown-zone",
      "DTSTART;TZID=Unknown/Nowhere:20260506T090000",
      "DTEND;TZID=Unknown/Nowhere:20260506T100000",
      "END:VEVENT",
      "BEGIN:VEVENT",
      "UID:invalid-date",
      "DTSTART:20260230T090000",
      "END:VEVENT",
      "BEGIN:VEVENT",
      "UID:untitled",
      "DTSTART;VALUE=DATE:20260507",
      "END:VEVENT",
      "END:VCALENDAR",
    ].join("\n"), "mixed.ics", { displayZone: "UTC" });

    expect(parsed.skippedUnsupportedTimezone).toBe(1);
    expect(parsed.skippedInvalid).toBe(1);
    expect(parsed.events).toMatchObject([{ id: "untitled", title: "" }]);
  });

  it("indexes exclusive all-day ends and timed events across midnight", () => {
    const parsed = parseIcsCalendar([
      "BEGIN:VCALENDAR",
      "BEGIN:VEVENT",
      "UID:trip",
      "DTSTART;VALUE=DATE:20260508",
      "DTEND;VALUE=DATE:20260510",
      "SUMMARY:Trip",
      "END:VEVENT",
      "BEGIN:VEVENT",
      "UID:late",
      "DTSTART:20260508T230000",
      "DTEND:20260509T010000",
      "SUMMARY:Late work",
      "END:VEVENT",
      "END:VCALENDAR",
    ].join("\n"), "multi.ics", { displayZone: "UTC" });

    const result = buildIcsDateIndex(parsed.events);
    expect(result.eventsByDate["2026-05-08"]?.map((event) => event.title)).toEqual([
      "Trip",
      "Late work",
    ]);
    expect(result.eventsByDate["2026-05-09"]).toEqual([
      expect.objectContaining({
        title: "Trip",
        startsOnDate: false,
        endsOnDate: true,
        continuesBefore: true,
        continuesAfter: false,
      }),
      expect.objectContaining({
        title: "Late work",
        timeLabel: null,
        startsOnDate: false,
        endsOnDate: true,
      }),
    ]);
    expect(Object.isFrozen(result.eventsByDate)).toBe(true);
    expect(Object.isFrozen(result.eventsByDate["2026-05-08"])).toBe(true);
  });

  it("projects timed events only onto days present in the display zone", () => {
    const parsed = parseIcsCalendar([
      "BEGIN:VCALENDAR",
      "BEGIN:VEVENT", "UID:timed", "DTSTART:20111230T093000Z", "DTEND:20111230T103000Z", "END:VEVENT",
      "BEGIN:VEVENT", "UID:all-day", "DTSTART;VALUE=DATE:20111229", "DTEND;VALUE=DATE:20120101", "END:VEVENT",
      "END:VCALENDAR",
    ].join("\n"), "dateline.ics", { displayZone: "Pacific/Apia" });
    expect(parsed.skippedInvalid).toBe(0);
    const { eventsByDate, truncatedEvents } = buildIcsDateIndex(parsed.events);
    expect(truncatedEvents).toBe(0);
    expect(Object.keys(eventsByDate).sort()).toEqual(["2011-12-29", "2011-12-30", "2011-12-31"]);
    expect(eventsByDate["2011-12-29"]?.map(item => item.id)).toEqual(["all-day", "timed"]);
    expect(eventsByDate["2011-12-30"]?.map(item => item.id)).toEqual(["all-day"]);
    expect(eventsByDate["2011-12-31"]).toMatchObject([
      { id: "all-day", endsOnDate: true },
      { id: "timed", endsOnDate: true, continuesBefore: true, sortTimestamp: Date.UTC(2011, 11, 30, 10) },
    ]);
  });

  it.each([
    ["Antarctica/Casey", "20100304T143000Z", "20100304T153000Z", "2010-03-05", "2010-03-04", "2010-03-04T15:00:00Z", false],
    ["Antarctica/Casey", "20100304T143000Z", "20100304T163000Z", "2010-03-05", "2010-03-04", "2010-03-04T15:00:00Z", true],
    ["America/St_Johns", "20091101T023000Z", "20091101T024500Z", "2009-11-01", "2009-10-31", "2009-11-01T02:31:00Z", false],
  ] as const)("indexes midnight rollback in %s until %s/%s without duplicate dates",
    (displayZone, start, end, startDate, previousDate, transition, returnsToStart) => {
      const parsed = parseIcsCalendar([
        "BEGIN:VCALENDAR", "BEGIN:VEVENT", "UID:backwards",
        `DTSTART:${start}`, `DTEND:${end}`, "END:VEVENT", "END:VCALENDAR",
      ].join("\n"), "rollback.ics", { displayZone });
      expect(parsed.events).toHaveLength(1);
      const { eventsByDate, truncatedEvents } = buildIcsDateIndex(parsed.events);
      expect(truncatedEvents).toBe(0);
      expect(Object.keys(eventsByDate)).toEqual([startDate, previousDate]);
      expect(eventsByDate[startDate]).toMatchObject([{
        startsOnDate: true, endsOnDate: returnsToStart, sortTimestamp: parsed.events[0]!.start.timestamp,
      }]);
      expect(eventsByDate[previousDate]).toMatchObject([{
        startsOnDate: false, endsOnDate: !returnsToStart, sortTimestamp: Date.parse(transition),
      }]);
    });

  it("sorts continued timed events from the display-zone day boundary", () => {
    const parsed = parseIcsCalendar([
      "BEGIN:VCALENDAR",
      "BEGIN:VEVENT",
      "UID:overnight",
      "DTSTART:20260507T150000Z",
      "DTEND:20260507T180000Z",
      "SUMMARY:Overnight",
      "END:VEVENT",
      "BEGIN:VEVENT",
      "UID:early",
      "DTSTART:20260507T170000Z",
      "DTEND:20260507T173000Z",
      "SUMMARY:Early",
      "END:VEVENT",
      "END:VCALENDAR",
    ].join("\n"), "ordering.ics", { displayZone: "Asia/Taipei" });

    const result = buildIcsDateIndex(parsed.events);
    expect(result.eventsByDate["2026-05-08"]?.map((event) => event.id)).toEqual([
      "overnight",
      "early",
    ]);
    expect(result.eventsByDate["2026-05-08"]?.[0]).toMatchObject({
      startsOnDate: false,
      continuesBefore: true,
    });
  });

  it("skips recurring series and their exceptions while retaining one-off events", () => {
    const parsed = parseIcsCalendar([
      "BEGIN:VCALENDAR",
      "BEGIN:VEVENT",
      "UID:rule",
      "DTSTART;VALUE=DATE:20260501",
      "RRULE:FREQ=YEARLY",
      "SUMMARY:Rule",
      "END:VEVENT",
      "BEGIN:VEVENT",
      "UID:rdate",
      "DTSTART;VALUE=DATE:20260502",
      "RDATE;VALUE=DATE:20270502",
      "SUMMARY:RDate",
      "END:VEVENT",
      "BEGIN:VEVENT",
      "UID:rule",
      "RECURRENCE-ID;VALUE=DATE:20260501",
      "DTSTART;VALUE=DATE:20260502",
      "SUMMARY:Moved occurrence",
      "END:VEVENT",
      "BEGIN:VEVENT",
      "UID:detached",
      "RECURRENCE-ID;VALUE=DATE:20260503",
      "DTSTART;VALUE=DATE:20260504",
      "SUMMARY:Detached override",
      "END:VEVENT",
      "BEGIN:VEVENT",
      "UID:invalid",
      "DTSTART;VALUE=DATE:20260229",
      "SUMMARY:Impossible",
      "END:VEVENT",
      "BEGIN:VEVENT",
      "UID:rule",
      "STATUS:CANCELLED",
      "RECURRENCE-ID;VALUE=DATE:20270501",
      "DTSTART;VALUE=DATE:20260505",
      "SUMMARY:Cancelled",
      "END:VEVENT",
      "BEGIN:VEVENT",
      "UID:standalone",
      "DTSTART;VALUE=DATE:20260506",
      "SUMMARY:One-off event",
      "END:VEVENT",
      "END:VCALENDAR",
    ].join("\n"), "recurrence.ics", { displayZone: "UTC" });

    expect(parsed.skippedRecurring).toBe(4);
    expect(parsed.skippedInvalid).toBe(1);
    expect(parsed.events.map((event) => event.id)).toEqual(["standalone"]);
  });

  it("defaults an end only when both DTEND and DURATION are absent", () => {
    const parsed = parseIcsCalendar([
      "BEGIN:VCALENDAR",
      "BEGIN:VEVENT",
      "UID:all-day-default",
      "DTSTART;VALUE=DATE:20260501",
      "END:VEVENT",
      "BEGIN:VEVENT",
      "UID:timed-default",
      "DTSTART:20260501T090000",
      "END:VEVENT",
      "BEGIN:VEVENT",
      "UID:all-day-duration",
      "DTSTART;VALUE=DATE:20260502",
      "DURATION:P2D",
      "END:VEVENT",
      "BEGIN:VEVENT",
      "UID:timed-duration",
      "DTSTART:20260502T090000",
      "DURATION:PT90M",
      "END:VEVENT",
      "END:VCALENDAR",
    ].join("\n"), "ends.ics", { displayZone: "UTC" });

    expect(parsed.skippedInvalid).toBe(0);
    expect(parsed.events.map((event) => ({
      id: event.id,
      end: event.endExclusive,
    }))).toMatchObject([
      {
        id: "all-day-default",
        end: { date: { year: 2026, month: 5, day: 2 }, timeMinutes: null },
      },
      {
        id: "timed-default",
        end: { date: { year: 2026, month: 5, day: 1 }, timeMinutes: 9 * 60 },
      },
      {
        id: "all-day-duration",
        end: { date: { year: 2026, month: 5, day: 4 }, timeMinutes: null },
      },
      {
        id: "timed-duration",
        end: { date: { year: 2026, month: 5, day: 2 }, timeMinutes: 10 * 60 + 30 },
      },
    ]);
  });

  it("isolates explicit invalid ends and durations instead of repairing them", () => {
    const invalidComponents = [
      ["invalid-end", "DTSTART:20260501T090000", "DTEND:not-a-date"],
      ["reversed-end", "DTSTART:20260501T090000", "DTEND:20260501T080000"],
      ["equal-end", "DTSTART:20260501T090000", "DTEND:20260501T090000"],
      ["date-to-time", "DTSTART;VALUE=DATE:20260501", "DTEND:20260502T090000"],
      ["time-to-date", "DTSTART:20260501T090000", "DTEND;VALUE=DATE:20260502"],
      ["invalid-duration", "DTSTART:20260501T090000", "DURATION:nonsense"],
      ["negative-duration", "DTSTART:20260501T090000", "DURATION:-PT1H"],
      ["zero-duration", "DTSTART:20260501T090000", "DURATION:PT0S"],
      ["date-time-duration", "DTSTART;VALUE=DATE:20260501", "DURATION:P1DT1H"],
    ].flatMap(([uid, start, end]) => [
      "BEGIN:VEVENT",
      `UID:${uid}`,
      start,
      end,
      "END:VEVENT",
    ]);
    const parsed = parseIcsCalendar([
      "BEGIN:VCALENDAR",
      ...invalidComponents,
      "BEGIN:VEVENT",
      "UID:both-end-types",
      "DTSTART:20260501T090000",
      "DTEND:20260501T100000",
      "DURATION:PT1H",
      "END:VEVENT",
      "BEGIN:VEVENT",
      "UID:valid-neighbor",
      "DTSTART:20260501T110000",
      "DTEND:20260501T120000",
      "END:VEVENT",
      "END:VCALENDAR",
    ].join("\n"), "invalid-ends.ics", { displayZone: "UTC" });

    expect(parsed.events.map((event) => event.id)).toEqual(["valid-neighbor"]);
    expect(parsed.skippedInvalid).toBe(10);
  });
});
