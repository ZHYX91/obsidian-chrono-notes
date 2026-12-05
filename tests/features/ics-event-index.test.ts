import { describe, expect, it, vi } from "vitest";

import {
  IcsEventIndex,
  type IcsSourceReader,
} from "../../src/features/calendar/ics-event-index";

const calendar = (uid: string, date: string, title = uid) => [
  "BEGIN:VCALENDAR",
  "BEGIN:VEVENT",
  `UID:${uid}`,
  `DTSTART;VALUE=DATE:${date}`,
  `SUMMARY:${title}`,
  "END:VEVENT",
  "END:VCALENDAR",
].join("\n");

function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (error: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

describe("IcsEventIndex", () => {
  it("keeps healthy neighbors when a recurrence, date, duration or other event field is malformed", async () => {
    const events = [
      ["UID:good-before", 'DTSTART;X-LABEL="a:b":20261122T050000Z'],
      ["RRULE:FREQ=DAILY;COUNT=wrong", "DTSTART:20261122T120000Z"],
      ["UID:override", "RECURRENCE-ID;RANGE=THISANDFUTURE:20261121T120000Z", "DTSTART:20261122T120000Z"],
      ["RDATE;VALUE=PERIOD:invalid", "STATUS:CANCELLED"],
      ["UID:offset", "DTSTART:20261122T000000+0800"],
      ["DTSTART:20261122T000000Z", "DTEND:20261123T000000Zextra"],
      ["DTSTART;VALUE=DATE:20261122T000000"],
      ["DTSTART:20261122T000000Z", "DURATION:P1Dgarbage"],
      ["DTSTART:20261122T000000Z", "unreadable property"],
      ["UID:good-after", "DTSTART:20261122T120000", "DURATION:+P1DT2H3M4S",
        "BEGIN:VALARM", "DURATION:PT5M", "REPEAT:2", "END:VALARM"],
    ];
    const mixed = ["BEGIN:VCALENDAR", ...events.flatMap((lines) => [
      "BEGIN:VEVENT", ...lines, "END:VEVENT",
    ]), "END:VCALENDAR"].join("\r\n");
    const index = new IcsEventIndex({ read: async (source) =>
      source === "mixed.ics" ? mixed : calendar("other", "20261122") });
    await index.refresh({ enabled: true, sources: ["mixed.ics", "other.ics"], displayZone: "America/New_York" });
    const snapshot = index.getSnapshot();
    expect(snapshot).toMatchObject({
      state: "ready", loadedSources: 2, eventCount: 3, skippedInvalid: 5, skippedRecurring: 2, errors: [],
      sourceStatuses: [
        { source: "mixed.ics", eventCount: 2, skippedInvalid: 5, skippedRecurring: 2, error: null },
        { source: "other.ics", eventCount: 1, error: null },
      ],
    });
    expect(snapshot.eventsByDate["2026-11-22"]?.map(({ id, timeLabel }) => [id, timeLabel])).toEqual([
      ["other", null], ["good-before", "00:00"], ["good-after", "12:00"],
    ]);
    expect(snapshot.eventsByDate["2026-11-23"]?.map(({ id }) => id)).toEqual(["good-after"]);
  });

  it("finishes a refresh with invalid year ranges and preserves valid events from every source", async () => {
    const mixed = [
      "BEGIN:VCALENDAR", "VERSION:2.0",
      "BEGIN:VEVENT", "UID:neighbor", "DTSTART:20261023T120000Z", "END:VEVENT",
      "BEGIN:VEVENT", "UID:overflow", "DTSTART;VALUE=DATE:99991231", "DURATION:P2D", "END:VEVENT",
      "BEGIN:VEVENT", "UID:underflow", "DTSTART;TZID=Etc/GMT-1:00000101T000000", "END:VEVENT",
      "BEGIN:VEVENT", "UID:final-day", "DTSTART;VALUE=DATE:99991231", "END:VEVENT",
      "END:VCALENDAR",
    ].join("\r\n");
    const index = new IcsEventIndex({
      read: async (source) => source === "mixed.ics"
        ? mixed
        : calendar("other-source", "20261024"),
    });

    await index.refresh({
      enabled: true, sources: ["mixed.ics", "other.ics"], displayZone: "UTC",
    });

    const snapshot = index.getSnapshot();
    expect(snapshot).toMatchObject({
      state: "ready", totalSources: 2, loadedSources: 2, eventCount: 3,
      skippedInvalid: 2, skippedRecurring: 0, skippedUnsupportedTimezone: 0,
      truncatedEvents: 0, errors: [],
      sourceStatuses: [
        { source: "mixed.ics", eventCount: 2, skippedInvalid: 2, error: null },
        { source: "other.ics", eventCount: 1, skippedInvalid: 0, error: null },
      ],
    });
    expect(snapshot.eventsByDate["2026-10-23"]?.map(({ id }) => id)).toEqual(["neighbor"]);
    expect(snapshot.eventsByDate["2026-10-24"]?.map(({ id }) => id)).toEqual(["other-source"]);
    expect(snapshot.eventsByDate["9999-12-31"]?.map(({ id }) => id)).toEqual(["final-day"]);
  });

  it("caps configured sources and one revision's logically live reads", async () => {
    const pending = Array.from({ length: 5 }, () => deferred<string>());
    const read = vi.fn((_source: string) => {
      const result = pending[read.mock.calls.length - 1];
      if (result === undefined) throw new Error("Unexpected read");
      return result.promise;
    });
    const reader: IcsSourceReader = { read };
    const index = new IcsEventIndex(reader, { maxConcurrentReads: 2, maxSources: 5 });
    const refresh = index.refresh({
      enabled: true,
      sources: Array.from({ length: 8 }, (_, index) => `${index}.ics`),
      displayZone: "UTC",
    });

    await vi.waitFor(() => expect(reader.read).toHaveBeenCalledTimes(2));
    expect(index.getSnapshot().totalSources).toBe(8);
    for (let index = 0; index < pending.length; index += 1) {
      pending[index]?.resolve(calendar(String(index), `2026050${index + 1}`));
      if (index < pending.length - 2) {
        await vi.waitFor(() => expect(reader.read).toHaveBeenCalledTimes(index + 3));
      }
    }
    await refresh;

    expect(reader.read).toHaveBeenCalledTimes(5);
    expect(index.getSnapshot()).toMatchObject({
      totalSources: 8,
      loadedSources: 5,
      eventCount: 5,
      sourceLimit: 5,
      errors: [],
    });
  });

  it("deduplicates sources and preserves successful events beside source errors", async () => {
    const reader: IcsSourceReader = {
      read: vi.fn(async (source) => {
        if (source === "bad.ics") throw new Error("permission denied");
        return calendar("ready", "20260506", "Ready event");
      }),
    };
    const index = new IcsEventIndex(reader, { now: () => 1234 });
    const listener = vi.fn();
    index.subscribe(listener);

    await index.refresh({
      enabled: true,
      sources: [" team.ics ", "team.ics", "", "bad.ics"],
      displayZone: "UTC",
    });

    expect(reader.read).toHaveBeenCalledTimes(2);
    expect(index.getSnapshot()).toMatchObject({
      state: "ready",
      enabled: true,
      totalSources: 2,
      loadedSources: 1,
      eventCount: 1,
      refreshedAt: 1234,
      sourceStatuses: [
        { source: "team.ics", eventCount: 1, error: null },
        { source: "bad.ics", eventCount: 0, error: "permission denied" },
      ],
    });
    expect(index.getSnapshot().eventsByDate["2026-05-06"]?.[0]?.title).toBe("Ready event");
    expect(Object.isFrozen(index.getSnapshot())).toBe(true);
    expect(listener).toHaveBeenCalledTimes(2);
  });

  it("reports unsupported source time zones separately from malformed events", async () => {
    const content = [
      "BEGIN:VCALENDAR",
      "BEGIN:VEVENT",
      "UID:unknown-zone",
      "DTSTART;TZID=Unknown/Nowhere:20260506T090000",
      "END:VEVENT",
      "BEGIN:VEVENT",
      "UID:bad-date",
      "DTSTART:20260230T090000",
      "END:VEVENT",
      "BEGIN:VEVENT",
      "UID:valid",
      "DTSTART;VALUE=DATE:20260507",
      "END:VEVENT",
      "END:VCALENDAR",
    ].join("\n");
    const index = new IcsEventIndex({ read: async () => content });

    await index.refresh({ enabled: true, sources: ["mixed.ics"], displayZone: "UTC" });

    expect(index.getSnapshot()).toMatchObject({
      eventCount: 1,
      skippedInvalid: 1,
      skippedUnsupportedTimezone: 1,
      sourceStatuses: [{
        source: "mixed.ics",
        skippedInvalid: 1,
        skippedUnsupportedTimezone: 1,
      }],
    });
  });

  it("normalizes a synchronous non-Error reader failure", async () => {
    const reader: IcsSourceReader = {
      read: () => {
        // This case intentionally verifies normalization of non-Error throws.
        // eslint-disable-next-line @typescript-eslint/only-throw-error -- covers non-Error reader failures
        throw { code: "E_READ" };
      },
    };
    const index = new IcsEventIndex(reader);

    await index.refresh({
      enabled: true,
      sources: ["broken.ics"],
      displayZone: "UTC",
    });

    expect(index.getSnapshot().sourceStatuses).toEqual([
      expect.objectContaining({
        source: "broken.ics",
        error: "ICS source reader failed",
      }),
    ]);
  });

  it("continues notifying subscribers after one of them throws", async () => {
    const reader: IcsSourceReader = {
      read: vi.fn(async () => calendar("ready", "20260506")),
    };
    const index = new IcsEventIndex(reader);
    const listenerError = new Error("broken subscriber");
    const reportError = vi.spyOn(console, "error").mockImplementation(() => undefined);
    const failingListener = vi.fn(() => {
      throw listenerError;
    });
    const remainingListener = vi.fn();
    index.subscribe(failingListener);
    index.subscribe(remainingListener);

    await expect(index.refresh({
      enabled: true,
      sources: ["team.ics"],
      displayZone: "UTC",
    })).resolves.toBeUndefined();

    expect(index.getSnapshot().state).toBe("ready");
    expect(failingListener).toHaveBeenCalledTimes(2);
    expect(remainingListener).toHaveBeenCalledTimes(2);
    expect(reportError).toHaveBeenCalledTimes(2);
    expect(reportError).toHaveBeenCalledWith(
      "Chrono Notes: listener notification failed",
      listenerError,
    );
    reportError.mockRestore();
  });

  it("starts a fresh same-source read for the latest overlapping revision", async () => {
    const oldRead = deferred<string>();
    const latestRead = deferred<string>();
    const reader: IcsSourceReader = {
      read: vi.fn()
        .mockReturnValueOnce(oldRead.promise)
        .mockReturnValueOnce(latestRead.promise),
    };
    const index = new IcsEventIndex(reader);
    const options = { enabled: true, sources: ["same.ics"], displayZone: "UTC" } as const;

    const first = index.refresh(options);
    const second = index.refresh(options);
    expect(reader.read).toHaveBeenCalledTimes(2);
    latestRead.resolve(calendar("latest", "20260507"));
    await second;

    expect(index.getSnapshot().eventsByDate["2026-05-06"]).toBeUndefined();
    expect(index.getSnapshot().eventsByDate["2026-05-07"]?.[0]?.id).toBe("latest");
    oldRead.resolve(calendar("old", "20260506"));
    await first;
    expect(index.getSnapshot().eventsByDate["2026-05-07"]?.[0]?.id).toBe("latest");
  });

  it("holds physical read slots until stale I/O actually settles", async () => {
    const oldReads = [deferred<string>(), deferred<string>()];
    const latestReads = [deferred<string>(), deferred<string>()];
    const allReads = [...oldReads, ...latestReads];
    const read = vi.fn(() => {
      const pending = allReads[read.mock.calls.length - 1];
      if (pending === undefined) throw new Error("Unexpected ICS read");
      return pending.promise;
    });
    const index = new IcsEventIndex({ read }, { maxConcurrentReads: 2 });
    const options = {
      enabled: true,
      sources: ["a.ics", "b.ics"],
      displayZone: "UTC",
    } as const;

    const staleRefresh = index.refresh(options);
    await vi.waitFor(() => expect(read).toHaveBeenCalledTimes(2));
    const latestRefresh = index.refresh(options);

    // The stale revision is logically cancelled immediately, but its two
    // uncancellable reader promises still occupy both physical slots.
    await staleRefresh;
    expect(read).toHaveBeenCalledTimes(2);

    oldReads[0]?.resolve(calendar("stale-a", "20260505"));
    oldReads[1]?.resolve(calendar("stale-b", "20260506"));
    await vi.waitFor(() => expect(read).toHaveBeenCalledTimes(4));

    latestReads[0]?.resolve(calendar("latest-a", "20260507"));
    latestReads[1]?.resolve(calendar("latest-b", "20260508"));
    await latestRefresh;

    expect(index.getSnapshot()).toMatchObject({ state: "ready", eventCount: 2 });
    expect(index.getSnapshot().eventsByDate["2026-05-05"]).toBeUndefined();
    expect(index.getSnapshot().eventsByDate["2026-05-06"]).toBeUndefined();
    expect(index.getSnapshot().eventsByDate["2026-05-07"]?.[0]?.id).toBe("latest-a");
    expect(index.getSnapshot().eventsByDate["2026-05-08"]?.[0]?.id).toBe("latest-b");
  });

  it("cancels queued reads promptly without releasing an active physical slot", async () => {
    const activeRead = deferred<string>();
    const latestRead = deferred<string>();
    const read = vi.fn()
      .mockReturnValueOnce(activeRead.promise)
      .mockReturnValueOnce(latestRead.promise);
    const index = new IcsEventIndex({ read }, { maxConcurrentReads: 1 });
    const options = {
      enabled: true,
      sources: ["active.ics", "queued.ics"],
      displayZone: "UTC",
    } as const;

    const cancelled = index.refresh(options);
    expect(read).toHaveBeenCalledTimes(1);
    await index.refresh({ ...options, enabled: false });
    await cancelled;
    expect(index.getSnapshot().state).toBe("disabled");
    expect(read).toHaveBeenCalledTimes(1);

    const latest = index.refresh({ ...options, sources: ["latest.ics"] });
    expect(read).toHaveBeenCalledTimes(1);
    activeRead.resolve(calendar("stale", "20260505"));
    await vi.waitFor(() => expect(read).toHaveBeenCalledTimes(2));
    latestRead.resolve(calendar("latest", "20260507"));
    await latest;

    expect(index.getSnapshot().eventsByDate["2026-05-07"]?.[0]?.id).toBe("latest");
    expect(index.getSnapshot().eventsByDate["2026-05-05"]).toBeUndefined();
    expect(read).toHaveBeenNthCalledWith(2, "latest.ics");
  });

  it("does not reuse an enabled read after a disable-enable revision boundary", async () => {
    const oldRead = deferred<string>();
    const latestRead = deferred<string>();
    const reader: IcsSourceReader = {
      read: vi.fn()
        .mockReturnValueOnce(oldRead.promise)
        .mockReturnValueOnce(latestRead.promise),
    };
    const index = new IcsEventIndex(reader);
    const options = { enabled: true, sources: ["same.ics"], displayZone: "UTC" } as const;

    const first = index.refresh(options);
    await index.refresh({ ...options, enabled: false });
    const latest = index.refresh(options);
    expect(reader.read).toHaveBeenCalledTimes(2);
    latestRead.resolve(calendar("latest", "20260507"));
    await latest;

    expect(index.getSnapshot().state).toBe("ready");
    expect(index.getSnapshot().eventsByDate["2026-05-06"]).toBeUndefined();
    expect(index.getSnapshot().eventsByDate["2026-05-07"]?.[0]?.id).toBe("latest");
    oldRead.resolve(calendar("old", "20260506"));
    await first;
    expect(index.getSnapshot().eventsByDate["2026-05-07"]?.[0]?.id).toBe("latest");
  });

  it("keeps calendar content identity stable while refreshing unchanged data", async () => {
    const pending = deferred<string>();
    const reader: IcsSourceReader = {
      read: vi.fn()
        .mockResolvedValueOnce(calendar("same", "20260507"))
        .mockReturnValueOnce(pending.promise),
    };
    const index = new IcsEventIndex(reader);
    const options = { enabled: true, sources: ["same.ics"], displayZone: "UTC" } as const;

    await index.refresh(options);
    const ready = index.getSnapshot();
    const secondRefresh = index.refresh(options);
    const refreshing = index.getSnapshot();

    expect(refreshing.state).toBe("refreshing");
    expect(refreshing.contentVersion).toBe(ready.contentVersion);
    expect(refreshing.eventsByDate).toBe(ready.eventsByDate);
    pending.resolve(calendar("same", "20260507"));
    await secondRefresh;

    const unchanged = index.getSnapshot();
    expect(unchanged.version).toBeGreaterThan(ready.version);
    expect(unchanged.contentVersion).toBe(ready.contentVersion);
    expect(unchanged.eventsByDate).toBe(ready.eventsByDate);
    expect(unchanged.eventsByDate["2026-05-07"]).toBe(
      ready.eventsByDate["2026-05-07"],
    );
  });

  it("reuses unchanged date buckets when only one source date changes", async () => {
    let movingDate = "20260508";
    const reader: IcsSourceReader = {
      read: vi.fn(async (source) => source === "fixed.ics"
        ? calendar("fixed", "20260507")
        : calendar("moving", movingDate)),
    };
    const index = new IcsEventIndex(reader);
    const options = {
      enabled: true,
      sources: ["fixed.ics", "moving.ics"],
      displayZone: "UTC",
    } as const;

    await index.refresh(options);
    const before = index.getSnapshot();
    const fixedBucket = before.eventsByDate["2026-05-07"];
    movingDate = "20260509";
    await index.refresh(options);
    const after = index.getSnapshot();

    expect(after.contentVersion).toBe(before.contentVersion + 1);
    expect(after.eventsByDate).not.toBe(before.eventsByDate);
    expect(after.eventsByDate["2026-05-07"]).toBe(fixedBucket);
    expect(after.eventsByDate["2026-05-08"]).toBeUndefined();
    expect(after.eventsByDate["2026-05-09"]?.[0]?.id).toBe("moving");
  });

  it("repartitions timed events when the display time zone changes", async () => {
    const timedCalendar = [
      "BEGIN:VCALENDAR",
      "BEGIN:VEVENT",
      "UID:timezone-shift",
      "DTSTART:20260721T233000Z",
      "DTEND:20260722T003000Z",
      "SUMMARY:Late call",
      "END:VEVENT",
      "END:VCALENDAR",
    ].join("\n");
    const reader: IcsSourceReader = {
      read: vi.fn(async () => timedCalendar),
    };
    const index = new IcsEventIndex(reader);

    await index.refresh({
      enabled: true,
      sources: ["timezone.ics"],
      displayZone: "Asia/Shanghai",
    });
    const shanghai = index.getSnapshot();
    expect(shanghai.eventsByDate["2026-07-22"]?.[0]).toMatchObject({
      id: "timezone-shift",
      timeLabel: "07:30",
    });

    await index.refresh({
      enabled: true,
      sources: ["timezone.ics"],
      displayZone: "America/Los_Angeles",
    });
    const losAngeles = index.getSnapshot();
    expect(reader.read).toHaveBeenCalledTimes(2);
    expect(losAngeles.contentVersion).toBe(shanghai.contentVersion + 1);
    expect(losAngeles.eventsByDate["2026-07-22"]).toBeUndefined();
    expect(losAngeles.eventsByDate["2026-07-21"]?.[0]).toMatchObject({
      id: "timezone-shift",
      timeLabel: "16:30",
    });
  });

  it("prevents an older refresh from overwriting a newer source revision", async () => {
    const oldRead = deferred<string>();
    const newRead = deferred<string>();
    const reader: IcsSourceReader = {
      read: vi.fn((source) => source === "old.ics" ? oldRead.promise : newRead.promise),
    };
    const index = new IcsEventIndex(reader);

    const oldRefresh = index.refresh({ enabled: true, sources: ["old.ics"], displayZone: "UTC" });
    const newRefresh = index.refresh({ enabled: true, sources: ["new.ics"], displayZone: "UTC" });
    newRead.resolve(calendar("new", "20260508"));
    await newRefresh;
    oldRead.resolve(calendar("old", "20260509"));
    await oldRefresh;

    expect(index.getSnapshot().sourceStatuses.map((status) => status.source)).toEqual(["new.ics"]);
    expect(index.getSnapshot().eventsByDate["2026-05-08"]?.[0]?.id).toBe("new");
    expect(index.getSnapshot().eventsByDate["2026-05-09"]).toBeUndefined();
  });

  it("clears disabled state and rejects late results after stop", async () => {
    const pending = deferred<string>();
    const reader: IcsSourceReader = { read: () => pending.promise };
    const index = new IcsEventIndex(reader);
    const refresh = index.refresh({ enabled: true, sources: ["slow.ics"], displayZone: "UTC" });

    await index.refresh({ enabled: false, sources: ["slow.ics"], displayZone: "UTC" });
    expect(index.getSnapshot()).toMatchObject({ state: "disabled", enabled: false, eventCount: 0 });
    index.stop();
    pending.resolve(calendar("late", "20260510"));
    await refresh;

    expect(index.getSnapshot()).toMatchObject({ state: "disabled", enabled: false, eventCount: 0 });
  });

  it("releases published event data on stop without mutating the old snapshot", async () => {
    const index = new IcsEventIndex({
      read: async () => calendar("retained", "20260510"),
    });
    await index.refresh({ enabled: true, sources: ["ready.ics"], displayZone: "UTC" });
    const beforeStop = index.getSnapshot();
    const listener = vi.fn();
    index.subscribe(listener);

    index.stop();

    expect(index.getSnapshot()).toMatchObject({
      version: beforeStop.version + 1,
      contentVersion: beforeStop.contentVersion + 1,
      state: "disabled",
      eventCount: 0,
      eventsByDate: {},
    });
    expect(beforeStop.eventsByDate["2026-05-10"]?.[0]?.id).toBe("retained");
    expect(listener).not.toHaveBeenCalled();
  });
});
