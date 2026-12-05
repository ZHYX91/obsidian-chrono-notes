import { TemplatedNoteCreator } from "../../src/features/templates/templated-note-creator";
import { describe, expect, it, vi } from "vitest";

import { PeriodicNoteCommands } from "../../src/features/periodic/periodic-note-commands";
import { createDefaultSettings } from "../../src/shared/settings";

describe("periodic note command identity boundary", () => {
  it("reports a path shared by daily and monthly notes before Vault operations", async () => {
    const files = {
      exists: vi.fn(() => true),
      create: vi.fn(async () => ({ identity: {}, initialContent: "", path: "unused.md" })),
      finalize: vi.fn(async () => undefined),
    };
    const templates = { prepare: vi.fn(async () => ({ initialContent: "" })) };
    const workspace = { open: vi.fn(async () => undefined) };
    const { periodicNotes } = createDefaultSettings();
    const config = { enabled: true, pattern: "[Notes]/YYYY-MM-DD", templatePath: "" };
    periodicNotes.daily = { ...config };
    periodicNotes.monthly = { ...config };
    await expect(new PeriodicNoteCommands(
      new TemplatedNoteCreator(files, templates), workspace,
    ).openOrCreate({
      date: { year: 2026, month: 11, day: 1 }, noteType: "daily",
    }, {
      locale: "en", weekStartDay: "monday", periodicNotes, templateEngine: "builtin",
    })).rejects.toMatchObject({
      details: { code: "periodicPathConflict", path: "Notes/2026-11-01.md" },
    });
    expect(files.exists).not.toHaveBeenCalled();
    expect(files.create).not.toHaveBeenCalled();
    expect(workspace.open).not.toHaveBeenCalled();
  });

  it("does not open or create a shared monthly path on behalf of a daily note", async () => {
    const files = {
      exists: vi.fn(() => true),
      create: vi.fn(async () => ({ identity: {}, initialContent: "", path: "unused.md" })),
      finalize: vi.fn(async () => undefined),
    };
    const templates = { prepare: vi.fn(async () => ({ initialContent: "" })) };
    const workspace = { open: vi.fn(async () => undefined) };
    const commands = new PeriodicNoteCommands(
      new TemplatedNoteCreator(files, templates),
      workspace,
    );
    const settings = createDefaultSettings();
    settings.periodicNotes.daily = {
      enabled: true, pattern: "[Daily]/YYYY-MM", templatePath: "",
    };
    for (const day of [13, 14]) {
      await expect(commands.openOrCreate({
        date: { year: 2026, month: 9, day }, noteType: "daily",
      }, {
        locale: "en-US", weekStartDay: "monday",
        periodicNotes: settings.periodicNotes, templateEngine: "builtin",
      })).resolves.toEqual({ status: "not-configured", noteType: "daily" });
    }
    expect(files.exists).not.toHaveBeenCalled();
    expect(files.create).not.toHaveBeenCalled();
    expect(files.finalize).not.toHaveBeenCalled();
    expect(templates.prepare).not.toHaveBeenCalled();
    expect(workspace.open).not.toHaveBeenCalled();
  });

  it.each([
    ["[Daily]/YYYY-MM-DDD", { year: 2026, month: 10, day: 1 }],
    ["[Daily]/YYYY-MM-DDD", { year: 2026, month: 10, day: 17 }],
    ["[Daily]/YYYYYYYY-MM-DD", { year: 2027, month: 10, day: 17 }],
    ["[Daily]/YYYY[]YYYY-MM-DD", { year: 2026, month: 10, day: 17 }],
    ["[Daily]/YY-MM-DD", { year: 1905, month: 10, day: 17 }],
    ["[Daily]/YYYYMD", { year: 2026, month: 1, day: 11 }],
  ])("refuses colliding %s paths before any file or template operation", async (pattern, date) => {
    const files = {
      exists: vi.fn(() => true),
      create: vi.fn(async () => ({ identity: {}, initialContent: "", path: "unused.md" })),
      finalize: vi.fn(async () => undefined),
    };
    const templates = { prepare: vi.fn(async () => ({ initialContent: "" })) };
    const workspace = { open: vi.fn(async () => undefined) };
    const settings = createDefaultSettings();
    settings.periodicNotes.daily = { enabled: true, pattern, templatePath: "" };
    const result = await new PeriodicNoteCommands(
      new TemplatedNoteCreator(files, templates),
      workspace,
    ).openOrCreate({
      date, noteType: "daily",
    }, {
      locale: "en", weekStartDay: "monday",
      periodicNotes: settings.periodicNotes, templateEngine: "builtin",
    });
    expect(result).toEqual({ status: "not-configured", noteType: "daily" });
    expect(files.exists).not.toHaveBeenCalled();
    expect(files.create).not.toHaveBeenCalled();
    expect(files.finalize).not.toHaveBeenCalled();
    expect(templates.prepare).not.toHaveBeenCalled();
    expect(workspace.open).not.toHaveBeenCalled();
  });
});
