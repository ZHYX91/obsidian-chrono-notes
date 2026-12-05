import { describe, expect, it, vi } from "vitest";

import type {
  NoteSource,
  NoteSourceEvent,
  NoteSourceFile,
  NoteSourceListener,
} from "../../src/core/note/note-source";
import { parseNote } from "../../src/core/note/parsed-note";
import { createIndexedNote } from "../../src/features/notes/indexed-note";
import { NoteIndex } from "../../src/features/notes/note-index";
import { NoteIndexCacheWriter } from "../../src/features/notes/note-index-cache-writer";
import {
  NOTE_INDEX_CACHE_SCHEMA,
  createPersistedNoteIndexStorageMetadata,
  createPersistedNoteIndexSnapshot,
  parsePersistedNoteIndexSnapshot,
  parsePersistedNoteIndexSnapshotIncrementally,
  summarizePersistedNoteIndexStorage,
  type NoteIndexCache,
  type NoteIndexCacheChanges,
  type PersistedNoteIndexSnapshot,
} from "../../src/features/notes/note-index-cache";

class Deferred<T> {
  readonly promise: Promise<T>;
  private resolvePromise!: (value: T) => void;

  constructor() {
    this.promise = new Promise<T>((resolve) => {
      this.resolvePromise = resolve;
    });
  }

  resolve(value: T): void {
    this.resolvePromise(value);
  }
}

class MetadataNoteSource implements NoteSource {
  readonly read = vi.fn<(path: string) => Promise<string>>();
  files: NoteSourceFile[] = [];
  private readonly listeners = new Set<NoteSourceListener>();

  listPaths(): readonly string[] {
    return this.files.map((file) => file.path);
  }

  listFiles(): readonly NoteSourceFile[] {
    return this.files;
  }

  subscribe(listener: NoteSourceListener): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  emit(event: NoteSourceEvent): void {
    for (const listener of this.listeners) listener(event);
  }
}

class MemoryNoteIndexCache implements NoteIndexCache {
  readonly load = vi.fn(async (): Promise<unknown> => this.value);
  readonly save = vi.fn(async (snapshot: PersistedNoteIndexSnapshot) => {
    this.value = snapshot;
  });
  readonly clear = vi.fn(async () => {
    this.value = null;
  });

  constructor(public value: unknown) {}
}

const FILE = Object.freeze({
  path: "Daily/2026-07-24.md",
  mtime: 1_721_779_200_000,
  size: 3,
});

function cached(content: string, file: NoteSourceFile = FILE): PersistedNoteIndexSnapshot {
  return createPersistedNoteIndexSnapshot([
    Object.freeze({
      file,
      note: createIndexedNote(parseNote(file.path, content)),
    }),
  ]);
}

describe("persistent NoteIndex cache", () => {
  it("summarizes only the persisted cache header without parsing every note", () => {
    expect(summarizePersistedNoteIndexStorage(undefined)).toEqual({ state: "empty" });
    expect(summarizePersistedNoteIndexStorage({ schema: 2, entryCount: 0 }))
      .toEqual({ state: "invalid" });
    expect(summarizePersistedNoteIndexStorage({ schema: 1, entryCount: 1 }))
      .toEqual({ state: "stored", entryCount: 1 });
    expect(createPersistedNoteIndexStorageMetadata(cached("body"))).toEqual({
      schema: 1,
      entryCount: 1,
    });
  });

  it("reports runtime status and clears its configured cache only while stopped", async () => {
    const source = new MetadataNoteSource();
    source.files = [FILE];
    source.read.mockResolvedValue("ready");
    const cache = new MemoryNoteIndexCache(null);
    const index = new NoteIndex(source, { cache });

    expect(index.getStatus()).toMatchObject({
      active: false,
      readiness: "indexing",
      noteCount: 0,
      errorCount: 0,
      cacheConfigured: true,
    });
    await expect(index.persistCacheNow()).rejects.toThrow(
      "NoteIndex must be ready and idle before persisting its cache",
    );
    await index.start();
    expect(index.getStatus()).toMatchObject({
      active: true,
      readiness: "ready",
      noteCount: 1,
      errorCount: 0,
    });
    await expect(index.clearCacheWhileStopped()).rejects.toThrow(
      "NoteIndex must be stopped before clearing its cache",
    );

    index.stop();
    await expect(index.clearCacheWhileStopped()).resolves.toBeUndefined();
    expect(cache.clear).toHaveBeenCalledOnce();
  });

  it("persists a ready idle cache immediately and propagates a save failure", async () => {
    const source = new MetadataNoteSource();
    source.files = [FILE];
    source.read.mockResolvedValue("ready");
    const cache = new MemoryNoteIndexCache(null);
    const index = new NoteIndex(source, { cache });
    await index.start();

    await expect(index.persistCacheNow()).resolves.toBeUndefined();
    expect(cache.save).toHaveBeenCalledOnce();
    expect(cache.value).toMatchObject({ schema: NOTE_INDEX_CACHE_SCHEMA });

    const saveError = new Error("save failed");
    const consoleError = vi.spyOn(console, "error").mockImplementation(() => undefined);
    cache.save.mockRejectedValueOnce(saveError);
    await expect(index.persistCacheNow()).rejects.toBe(saveError);
    await expect(index.persistCacheNow()).resolves.toBeUndefined();
    expect(consoleError).toHaveBeenCalledWith(
      "Chrono Notes: failed to save NoteIndex cache",
      saveError,
    );
    consoleError.mockRestore();
  });

  it("restores a matching derived entry without rereading the source", async () => {
    const source = new MetadataNoteSource();
    source.files = [FILE];
    source.read.mockRejectedValue(new Error("matching cache entries must not be reread"));
    const cache = new MemoryNoteIndexCache(cached(
      "%% hidden task: - [ ] obsolete %%\n> + [ ] Keep 📅 2026-10-17 #123 #tag\n" +
      "[reference][ref]\n\n[ref]: #section",
    ));
    const index = new NoteIndex(source, { cache });

    await index.start();

    expect(index.getSnapshot().readiness).toBe("ready");
    expect(index.get(FILE.path)).toMatchObject({
      kind: "parsed",
      note: {
        tasks: [{ text: "Keep #123 #tag", dueDate: "2026-10-17" }],
        statistics: { taskTotal: 1, linkCount: 1, tagCount: 1 },
      },
    });
    expect(source.read).not.toHaveBeenCalled();
    expect(index.getStatus().noteCount).toBe(1);
    index.stop();
  });

  it("does not report warm cache restoration as a live incremental update", async () => {
    const source = new MetadataNoteSource();
    source.files = [FILE];
    source.read.mockRejectedValue(new Error("matching cache entries must not be reread"));
    const index = new NoteIndex(source, {
      cache: new MemoryNoteIndexCache(cached("old")),
      operationClock: () => 10,
      wallClock: () => 1_000,
    });

    await index.start();
    expect(index.getDiagnostics().lastIncrementalUpdate).toBeNull();
    expect(source.read).not.toHaveBeenCalled();
    index.stop();
  });

  it("repairs same-metadata external edits reported by the source", async () => {
    const source = new MetadataNoteSource();
    source.files = [FILE];
    source.read.mockResolvedValue("new");
    const index = new NoteIndex(source, {
      cache: new MemoryNoteIndexCache(cached("old")),
    });

    await index.start();
    expect(index.get(FILE.path)).toMatchObject({
      kind: "parsed",
      note: { preview: "old" },
    });

    source.emit({ type: "modify", path: FILE.path });
    await vi.waitFor(() => {
      expect(index.get(FILE.path)).toMatchObject({
        kind: "parsed",
        note: { preview: "new" },
      });
    });
    expect(source.read).toHaveBeenCalledTimes(1);
    index.stop();
  });

  it("reads changed metadata before exposing ready", async () => {
    const source = new MetadataNoteSource();
    source.files = [{ ...FILE, mtime: FILE.mtime + 1 }];
    source.read.mockResolvedValue("new");
    const index = new NoteIndex(source, {
      cache: new MemoryNoteIndexCache(cached("old")),
    });

    await index.start();

    expect(source.read).toHaveBeenCalledTimes(1);
    expect(index.get(FILE.path)).toMatchObject({
      kind: "parsed",
      note: { preview: "new" },
    });
    index.stop();
  });

  it.each([2, 3, 4, 5, 6, 7])("rejects historical parser schema %i before using its entries", (schema) => {
    expect(parsePersistedNoteIndexSnapshot({ ...cached("old"), schema })).toBeNull();
  });

  it("rebuilds a schema-8 task with a missing deadline even when file metadata matches", async () => {
    const content = "- [ ] Submit 📅 2026-02-30 📅 2026-03-01";
    const file = { ...FILE, size: new TextEncoder().encode(content).byteLength };
    const source = new MetadataNoteSource();
    source.files = [file];
    source.read.mockResolvedValue(content);
    const entry = cached(content, file).entries[0]!;
    // Version 8 consumed the invalid marker and cached the task without its later deadline.
    const oldTask = { ...entry.note.tasks[0]!, text: "Submit", dueDate: null };
    const cache = new MemoryNoteIndexCache({
      schema: 8,
      entries: [{ ...entry, note: { ...entry.note, tasks: [oldTask] } }],
    });
    const index = new NoteIndex(source, { cache });
    try {
      await index.start();
      expect(index.get(file.path)).toMatchObject({
        kind: "parsed",
        note: { tasks: [{ text: "Submit 📅 2026-02-30", dueDate: "2026-03-01" }] },
      });
      expect(cache.clear).toHaveBeenCalledOnce();
      expect(source.read).toHaveBeenCalledExactlyOnceWith(file.path);
    } finally {
      index.stop();
    }
  });

  it("falls back to a complete scan when cache loading fails", async () => {
    const source = new MetadataNoteSource();
    source.files = [FILE];
    source.read.mockResolvedValue("fresh");
    const cache = new MemoryNoteIndexCache(null);
    cache.load.mockRejectedValueOnce(new Error("storage unavailable"));
    const consoleError = vi.spyOn(console, "error").mockImplementation(() => undefined);
    const index = new NoteIndex(source, { cache });

    await index.start();

    expect(source.read).toHaveBeenCalledTimes(1);
    expect(index.get(FILE.path)).toMatchObject({
      kind: "parsed",
      note: { preview: "fresh" },
    });
    expect(consoleError).toHaveBeenCalledOnce();
    consoleError.mockRestore();
    index.stop();
  });

  it.each([
    { type: "modify", path: FILE.path },
    { type: "folder", removedFolder: "Before", paths: [FILE.path] },
  ] satisfies NoteSourceEvent[])("rereads a cached path after a buffered $type event", async (event) => {
    const source = new MetadataNoteSource();
    source.files = [FILE];
    source.read.mockResolvedValue("modified");
    const loading = new Deferred<unknown>();
    const cache = new MemoryNoteIndexCache(null);
    cache.load.mockReturnValueOnce(loading.promise);
    const index = new NoteIndex(source, { cache });

    const starting = index.start();
    await vi.waitFor(() => expect(cache.load).toHaveBeenCalledTimes(1));
    source.emit(event);
    loading.resolve(cached("old"));
    await starting;

    expect(source.read).toHaveBeenCalledTimes(1);
    expect(index.get(FILE.path)).toMatchObject({
      kind: "parsed",
      note: { preview: "modified" },
    });
    index.stop();
  });

  it("coalesces cache writes and persists only derived note data", async () => {
    const source = new MetadataNoteSource();
    source.files = [FILE];
    source.read
      .mockResolvedValueOnce("first")
      .mockResolvedValueOnce("second");
    const cache = new MemoryNoteIndexCache(null);
    const scheduled: Array<() => void> = [];
    const index = new NoteIndex(source, {
      cache,
      scheduleCacheSave: (callback) => {
        scheduled.push(callback);
        return () => undefined;
      },
    });

    await index.start();
    expect(scheduled).toHaveLength(1);
    source.emit({ type: "modify", path: FILE.path });
    await vi.waitFor(() => {
      expect(index.get(FILE.path)).toMatchObject({
        kind: "parsed",
        note: { preview: "second" },
      });
    });
    expect(scheduled).toHaveLength(1);

    scheduled[0]?.();
    await vi.waitFor(() => expect(cache.save).toHaveBeenCalledTimes(1));
    const saved = cache.save.mock.calls[0]?.[0];
    expect(saved?.entries[0]?.note).toMatchObject({ preview: "second" });
    expect(saved?.entries[0]?.note).not.toHaveProperty("document");
    expect(saved?.entries[0]?.note).not.toHaveProperty("frontmatter");
    index.stop();
  });

  it("keeps the live index ready when cache saving fails", async () => {
    const source = new MetadataNoteSource();
    source.files = [FILE];
    source.read.mockResolvedValue("fresh");
    const cache = new MemoryNoteIndexCache(null);
    cache.save.mockRejectedValueOnce(new Error("quota exceeded"));
    const scheduled: Array<() => void> = [];
    const consoleError = vi.spyOn(console, "error").mockImplementation(() => undefined);
    const index = new NoteIndex(source, {
      cache,
      scheduleCacheSave: (callback) => {
        scheduled.push(callback);
        return () => undefined;
      },
    });

    await index.start();
    scheduled[0]?.();
    await vi.waitFor(() => expect(cache.save).toHaveBeenCalledOnce());

    expect(index.getSnapshot().readiness).toBe("ready");
    expect(index.get(FILE.path).kind).toBe("parsed");
    expect(consoleError).toHaveBeenCalledOnce();
    consoleError.mockRestore();
    index.stop();
  });

  it("drops cached files that no longer exist without reading them", async () => {
    const source = new MetadataNoteSource();
    source.files = [];
    const index = new NoteIndex(source, {
      cache: new MemoryNoteIndexCache(cached("old")),
    });

    await index.start();

    expect(source.read).not.toHaveBeenCalled();
    expect(index.get(FILE.path).kind).toBe("missing");
    index.stop();
  });

  it("restores a large matching cache without starting a full Vault reread", async () => {
    const source = new MetadataNoteSource();
    const noteCount = 10_000;
    source.files = Array.from({ length: noteCount }, (_, index) => Object.freeze({
      path: `Daily/${index}.md`,
      mtime: 1,
      size: 4,
    }));
    source.read.mockResolvedValue("body");
    const snapshot = createPersistedNoteIndexSnapshot(source.files.map((file) =>
      Object.freeze({
        file,
        note: createIndexedNote(parseNote(file.path, "body")),
      })));
    const index = new NoteIndex(source, {
      cache: new MemoryNoteIndexCache(snapshot),
    });

    await index.start();
    expect(source.read).not.toHaveBeenCalled();
    expect(index.getSnapshot().readiness).toBe("ready");
    expect(index.getStatus()).toMatchObject({
      noteCount,
    });
    index.stop();
  });

  it("reads a restored path exactly once when a live modification arrives", async () => {
    const source = new MetadataNoteSource();
    source.files = [FILE];
    source.read.mockResolvedValue("live");
    const index = new NoteIndex(source, {
      cache: new MemoryNoteIndexCache(cached("old")),
    });

    await index.start();
    source.emit({ type: "modify", path: FILE.path });

    await vi.waitFor(() => {
      expect(index.get(FILE.path)).toMatchObject({
        kind: "parsed",
        note: { preview: "live" },
      });
    });
    expect(source.read).toHaveBeenCalledTimes(1);
    index.stop();
  });

  it("skips clean warm writes and checkpoints only stale, renamed and deleted paths", async () => {
    const source = new MetadataNoteSource();
    const keep = { ...FILE, path: "keep.md" };
    const gone = { ...FILE, path: "gone.md" };
    source.files = [FILE, keep, gone];
    const snapshot = createPersistedNoteIndexSnapshot(source.files.flatMap((file) => cached("old", file).entries));
    const cache = Object.assign(new MemoryNoteIndexCache(snapshot), {
      applyChanges: vi.fn<(changes: NoteIndexCacheChanges) => Promise<void>>().mockResolvedValue(undefined),
    });
    const lookup = vi.fn((path: string) => source.files.find((file) => file.path === path) ?? null);
    const listing = vi.spyOn(source, "listFiles");
    const schedule = vi.fn(() => () => undefined);
    const index = new NoteIndex(Object.assign(source, { getFileMetadata: lookup }), { cache, scheduleCacheSave: schedule });
    await index.start();
    await index.persistCacheNow();
    expect(schedule).not.toHaveBeenCalled();
    expect(cache.save).not.toHaveBeenCalled();
    expect(cache.applyChanges).not.toHaveBeenCalled();
    expect(source.read).not.toHaveBeenCalled();

    const moved = { path: "moved.md", mtime: 2, size: 5 };
    source.files = [keep, moved];
    source.read.mockResolvedValue("moved");
    source.emit({ type: "rename", oldPath: FILE.path, path: moved.path });
    source.emit({ type: "delete", path: gone.path });
    await index.start();
    await vi.waitFor(() => expect(index.getSnapshot().readiness).toBe("ready"));
    await index.persistCacheNow();
    expect(listing).toHaveBeenCalledOnce();
    expect(lookup.mock.calls).toEqual([[moved.path]]);
    expect(cache.applyChanges.mock.calls).toEqual([[{
      upserts: cached("moved", moved).entries, deletes: [FILE.path, gone.path],
    }]]);
    index.stop();
  });

  it("persists the stats of the accepted revision and drops a row if a later stat fails", async () => {
    const source = new MetadataNoteSource();
    const edited = { ...FILE, mtime: FILE.mtime + 1 };
    const lookup = vi.fn(() => edited);
    const cache = Object.assign(new MemoryNoteIndexCache(null), {
      applyChanges: vi.fn<(changes: NoteIndexCacheChanges) => Promise<void>>().mockResolvedValue(undefined),
    });
    source.files = [FILE];
    source.read.mockResolvedValue("unchanged");
    const index = new NoteIndex(Object.assign(source, { getFileMetadata: lookup }), { cache });
    await index.start();
    source.files = [edited];
    await index.persistCacheNow();
    expect(cache.save.mock.calls[0]?.[0].entries[0]?.file).toEqual(FILE);
    await index.refresh(FILE.path);
    await vi.waitFor(() => index.persistCacheNow());
    expect(cache.applyChanges).toHaveBeenLastCalledWith({ upserts: cached("unchanged", edited).entries, deletes: [] });

    lookup.mockImplementationOnce(() => { throw new Error("stat unavailable"); });
    await index.refresh(FILE.path);
    await vi.waitFor(() => index.persistCacheNow());
    expect(source.read).toHaveBeenCalledTimes(3);
    expect(index.get(FILE.path).kind).toBe("parsed");
    expect(cache.applyChanges).toHaveBeenLastCalledWith({ upserts: [], deletes: [FILE.path] });
    index.stop();
  });

  it("waits for a stopped cache clear before starting a new warm load", async () => {
    const source = new MetadataNoteSource();
    source.files = [FILE];
    source.read.mockResolvedValue("new");
    const cache = new MemoryNoteIndexCache(cached("old"));
    const clearing = new Deferred<void>();
    cache.clear.mockImplementationOnce(async () => { await clearing.promise; cache.value = null; });
    const index = new NoteIndex(source, { cache });
    const clear = index.clearCacheWhileStopped();
    await vi.waitFor(() => expect(cache.clear).toHaveBeenCalledOnce());
    const start = index.start();
    expect(cache.load).not.toHaveBeenCalled();
    clearing.resolve();
    await Promise.all([clear, start]);
    await index.persistCacheNow();
    expect(cache.value).toEqual(cached("new"));
    index.stop();
  });

  it("coalesces edits during a slow baseline and retries a failed collection or transaction", async () => {
    const callbacks: Array<() => void> = [];
    const baseline = new Deferred<void>();
    const cache = Object.assign(new MemoryNoteIndexCache(null), {
      applyChanges: vi.fn<(changes: NoteIndexCacheChanges) => Promise<void>>().mockResolvedValue(undefined),
    });
    cache.save.mockReturnValueOnce(baseline.promise);
    const collect = vi.fn<(paths?: Iterable<string>) => NoteIndexCacheChanges>(() => ({
      upserts: cached("latest").entries, deletes: [],
    }));
    const onError = vi.fn();
    const writer = new NoteIndexCacheWriter({
      cache, collect, onError, canSchedule: () => true, canSave: () => true,
      schedule: (callback) => { callbacks.push(callback); return () => undefined; },
    });
    writer.reset(true);
    writer.changed(FILE.path);
    const initial = writer.save();
    for (let i = 0; i < 8; i++) {
      writer.changed(FILE.path);
      writer.schedule();
    }
    expect(collect).toHaveBeenCalledOnce();
    expect(callbacks).toHaveLength(0);
    baseline.resolve();
    await initial;
    expect(callbacks).toHaveLength(1);

    collect.mockImplementationOnce(() => { throw Error("unavailable"); });
    expect(() => callbacks.shift()?.()).not.toThrow();
    expect(onError).toHaveBeenCalledOnce();
    callbacks.shift()?.();
    await writer.settled();
    expect(cache.save).toHaveBeenCalledOnce();
    expect(cache.applyChanges).toHaveBeenCalledOnce();
    expect(callbacks).toHaveLength(0);

    writer.changed(FILE.path);
    cache.applyChanges.mockRejectedValueOnce(new Error("transaction aborted"));
    await expect(writer.save()).rejects.toThrow("transaction aborted");
    callbacks.shift()?.();
    await writer.settled();
    expect(cache.applyChanges).toHaveBeenCalledTimes(3);
    expect(callbacks).toHaveLength(0);
  });

  it("rejects duplicate or non-finite persisted metadata", () => {
    const duplicate = cached("old");
    expect(parsePersistedNoteIndexSnapshot({
      ...duplicate,
      entries: [duplicate.entries[0], duplicate.entries[0]],
    })).toBeNull();
    expect(parsePersistedNoteIndexSnapshot({
      schema: NOTE_INDEX_CACHE_SCHEMA,
      entries: [{
        ...duplicate.entries[0],
        file: { ...FILE, mtime: Number.NaN },
      }],
    })).toBeNull();
  });

  it("rejects cached tasks with malformed or impossible date keys", () => {
    const snapshot = cached(
      "- [ ] Ship 📅 2026-07-24 ⏳ 2026-07-23 🛫 2026-07-22 ✅ 2026-07-25",
    );
    const entry = snapshot.entries[0];
    const task = entry?.note.tasks[0];
    if (entry === undefined || task === undefined) {
      throw new Error("Expected a cached task fixture");
    }
    const withTaskDate = (
      key: "dueDate" | "scheduledDate" | "startDate" | "doneDate",
      value: unknown,
    ) => ({
      ...snapshot,
      entries: [{
        ...entry,
        note: {
          ...entry.note,
          tasks: [{ ...task, [key]: value }],
        },
      }],
    });

    expect(parsePersistedNoteIndexSnapshot(snapshot)).not.toBeNull();
    for (const key of [
      "dueDate",
      "scheduledDate",
      "startDate",
      "doneDate",
    ] as const) {
      expect(parsePersistedNoteIndexSnapshot(
        withTaskDate(key, "2026-02-30"),
      )).toBeNull();
      expect(parsePersistedNoteIndexSnapshot(
        withTaskDate(key, "not-a-date"),
      )).toBeNull();
    }
  });

  it("yields while validating a large persisted snapshot", async () => {
    const entries = [0, 1, 2].map((index) => {
      const path = `Daily/${index}.md`;
      return Object.freeze({
        file: Object.freeze({ path, mtime: 1, size: 4 }),
        note: createIndexedNote(parseNote(path, "body")),
      });
    });
    const snapshot = createPersistedNoteIndexSnapshot(entries);
    const yieldToHost = vi.fn(async () => undefined);
    let clock = 0;

    const parsed = await parsePersistedNoteIndexSnapshotIncrementally(snapshot, {
      clock: () => {
        clock += 10;
        return clock;
      },
      timeSliceMs: 8,
      yieldToHost,
    });

    expect(parsed).toEqual(snapshot);
    expect(yieldToHost).toHaveBeenCalledTimes(2);
  });

  it("restores domain-valid year-zero intervals without rereading source files", async () => {
    const snapshot = cached([
      "---",
      "start: 0000-02-28",
      "end: 0000-03-01",
      "---",
      "body",
    ].join("\n"));
    expect(snapshot.entries[0]?.note.interval?.start.date.year).toBe(0);
    expect(snapshot.entries[0]?.note.interval?.dayCount).toBe(3);
    expect(parsePersistedNoteIndexSnapshot(snapshot)).toEqual(snapshot);
    await expect(parsePersistedNoteIndexSnapshotIncrementally(snapshot, {
      clock: () => 0,
      timeSliceMs: 8,
      yieldToHost: async () => undefined,
    })).resolves.toEqual(snapshot);

    const source = new MetadataNoteSource();
    source.files = [FILE];
    source.read.mockRejectedValue(new Error("valid cached intervals must not be reread"));
    const index = new NoteIndex(source, { cache: new MemoryNoteIndexCache(snapshot) });
    await index.start();
    expect(index.getSnapshot().readiness).toBe("ready");
    expect(source.read).not.toHaveBeenCalled();
    expect(index.get(FILE.path)).toMatchObject({
      kind: "parsed",
      note: { interval: { start: { date: { year: 0, month: 2, day: 28 } }, dayCount: 3 } },
    });
    index.stop();
  });

  it("restores marked range issues from cache without treating the note as unreadable", async () => {
    const snapshot = cached("---\nchrono-notes: interval\nstart: 2026-07-01\n---\nbody");
    const entry = snapshot.entries[0]!;
    expect(entry.note.interval).toBeNull();
    expect(entry.note.intervalIssue).toEqual({ reason: "missing-boundary", field: "end" });
    expect(parsePersistedNoteIndexSnapshot(snapshot)).toEqual(snapshot);
    expect(parsePersistedNoteIndexSnapshot({
      ...snapshot,
      entries: [{
        ...entry,
        note: { ...entry.note, intervalIssue: { reason: "reversed-range", field: "end" } },
      }],
    })).toBeNull();

    const source = new MetadataNoteSource();
    source.files = [FILE];
    const index = new NoteIndex(source, { cache: new MemoryNoteIndexCache(snapshot) });
    await index.start();
    expect(source.read).not.toHaveBeenCalled();
    expect(index.get(FILE.path)?.kind).toBe("parsed");
    expect(index.getSnapshot().intervals.issues).toMatchObject([{
      path: FILE.path, issue: { reason: "missing-boundary", field: "end" },
    }]);
    index.stop();
  });

  it("rejects cached intervals whose derived fields contradict their source values", () => {
    const snapshot = cached([
      "---",
      "start: 2026-07-01",
      "end: 2026-07-03",
      "---",
      "body",
    ].join("\n"));
    const entry = snapshot.entries[0];
    const interval = entry?.note.interval;
    if (entry === undefined || interval === null || interval === undefined) {
      throw new Error("Expected a cached interval fixture");
    }
    const withInterval = (next: unknown) => ({
      ...snapshot,
      entries: [{
        ...entry,
        note: { ...entry.note, interval: next },
      }],
    });

    expect(parsePersistedNoteIndexSnapshot(snapshot)).not.toBeNull();
    expect(parsePersistedNoteIndexSnapshot(withInterval({
      ...interval,
      dayCount: interval.dayCount + 1,
    }))).toBeNull();
    expect(parsePersistedNoteIndexSnapshot(withInterval({
      ...interval,
      recognition: "other",
    }))).toBeNull();
    expect(parsePersistedNoteIndexSnapshot(withInterval({
      ...interval,
      start: {
        ...interval.start,
        epochMillis: interval.start.epochMillis + 1,
      },
    }))).toBeNull();
    expect(parsePersistedNoteIndexSnapshot(withInterval({
      ...interval,
      start: {
        ...interval.start,
        hasTime: !interval.start.hasTime,
      },
    }))).toBeNull();
    expect(parsePersistedNoteIndexSnapshot(withInterval({
      ...interval,
      start: interval.end,
      end: interval.start,
    }))).toBeNull();
  });
});
