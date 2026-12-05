import { getPeriodRange } from "../../src/core/periodic/periodic-date";
import { createRequire } from "node:module";
import { runInNewContext } from "node:vm";
import { describe, expect, it, vi } from "vitest";
import {
  runPreparedNoteCreation,
  type PreparedNoteTemplate,
} from "../../src/features/templates/note-template-port";
import { createTemplaterLifecycle } from "../support/templater-lifecycle";
import { createTemplaterDateNow } from "../support/templater-date";

import {
  ObsidianBuiltinTemplatePort,
  ObsidianNoteTemplatePort,
  ObsidianCreatedNoteFilePort,
  ObsidianPeriodicNoteWorkspacePort,
  ObsidianTaskFilePort,
  ObsidianTaskWorkspacePort,
} from "../../src/adapters/obsidian/obsidian-periodic-note-ports";

interface FakeFile {
  path: string;
  extension?: string;
}

async function renderPrepared(prepared: PreparedNoteTemplate, path: string): Promise<string> {
  let rendered = "";
  await runPreparedNoteCreation(prepared, async () => {
    rendered = await prepared.renderAfterCreate?.(path) ?? prepared.initialContent;
  });
  return rendered;
}

class FakeVault {
  readonly files = new Map<string, FakeFile>();
  readonly contents = new Map<string, string>();
  readonly folders = new Set<string>();
  readonly createFolder = vi.fn(async (path: string) => {
    this.folders.add(path);
  });
  readonly create = vi.fn(async (path: string, content: string) => {
    const file = { path, extension: "md" };
    this.files.set(path, file);
    this.contents.set(path, content);
    return file;
  });
  readonly read = vi.fn(async (file: FakeFile) => this.contents.get(file.path) ?? "");
  readonly cachedRead = vi.fn(async (file: FakeFile) =>
    this.contents.get(file.path) ?? "");
  readonly modify = vi.fn(async (file: FakeFile, content: string) => {
    this.contents.set(file.path, content);
  });
  readonly process = vi.fn(async (file: FakeFile, update: (content: string) => string) => {
    const next = update(this.contents.get(file.path) ?? "");
    this.contents.set(file.path, next);
    return next;
  });

  getAbstractFileByPath(path: string): FakeFile | null {
    if (this.folders.has(path)) return { path };
    return this.files.get(path) ?? null;
  }
}

describe("Obsidian periodic note ports", () => {
  const closedWorkspace = () => ({ getLeavesOfType: vi.fn((): unknown[] => []) });

  it.each(["periodic", "interval"] as const)(
    "executes the injected %s time binding against real Moment without a reference",
    async (kind) => {
      const hostRequire = createRequire(createRequire(import.meta.url).resolve("obsidian/package.json"));
      const moment = hostRequire("moment") as typeof import("moment");
      const clock = vi.spyOn(moment, "now").mockReturnValue(Date.UTC(2026, 8, 7, 12, 34, 56));
      const locale = moment.locale();
      moment.locale("en");
      try {
        const vault = new FakeVault();
        const template = { path: "Templates/Time.MD", extension: "MD" };
        const target = { path: "Notes/time.md", extension: "md" };
        vault.files.set(template.path, template);
        vault.files.set(target.path, target);
        vault.contents.set(template.path, '<% tp_calendar.time("DEC[s] [C]CEN") %>');
        const templates = new ObsidianNoteTemplatePort({
          plugins: { getPlugin: () => ({ templater: {
            ...createTemplaterLifecycle(),
            create_running_config: () => ({}),
            parse_template: async (_config: unknown, injected: string) => {
              const bridge = injected.slice("<%*\n".length, injected.indexOf("\n_%>"));
              const tp = { obsidian: { moment }, date: { now: createTemplaterDateNow(moment) } };
              return runInNewContext(`${bridge}; [
                tp_calendar.time(), tp_calendar.time("HH:mm:ss"),
                tp_calendar.time("DEC[s] [C]CEN"), tp_calendar.time("[DEC/CEN] YYYY-MM-DD"),
                tp_calendar.start(), tp_calendar.end("DEC[s] [C]CEN"),
                tp_calendar.kind === "periodic" ? tp_calendar.date("YYYY-MM-DD", 1) : tp_calendar.dayCount,
              ].join(" | ");`, { tp }) as string;
            },
          } }) },
        } as never, vault as never);
        const common = {
          locale: "en", path: target.path, templatePath: "Templates/Time",
          templateEngine: "templater", title: "time",
        } as const;
        const date = { year: 2000, month: 12, day: 31 };
        const context = kind === "periodic"
          ? { ...common, kind, date, noteType: "daily" as const, range: getPeriodRange(date, "daily", "monday") }
          : { ...common, kind, start: date, end: date, dayCount: 1 };
        const prepared = await templates.prepare(context, "");
        await expect(renderPrepared(prepared, target.path))
          .resolves.toBe([
            moment().format("HH:mm"), moment().format("HH:mm:ss"),
            "2020s C21", "DEC/CEN 2026-09-07", "2000-12-31", "2000s C20",
            kind === "periodic" ? "2001-01-01" : "1",
          ].join(" | "));
      } finally {
        clock.mockRestore();
        moment.locale(locale);
      }
    },
  );

  it("creates interval note content after ensuring parent folders", async () => {
    const vault = new FakeVault();
    const workspace = closedWorkspace();
    const files = new ObsidianCreatedNoteFilePort(
      vault as never,
      workspace as never,
    );

    const created = await files.create(
      "Calendar/Range Notes/trip.md",
      "---\nstart: 2026-05-01\n---",
    );
    expect([...vault.folders]).toEqual(["Calendar", "Calendar/Range Notes"]);
    expect(vault.contents.get("Calendar/Range Notes/trip.md")).toContain("start: 2026-05-01");
    expect(files.exists("Calendar/Range Notes/trip.md")).toBe(true);

    await files.finalize(
      created,
      "---\nstart: 2026-05-02\n---",
    );
    expect(vault.contents.get("Calendar/Range Notes/trip.md")).toContain("start: 2026-05-02");
    expect(vault.process).toHaveBeenCalledOnce();
  });

  it("creates missing parent folders and conditionally finalizes the same Markdown note", async () => {
    const vault = new FakeVault();
    const files = new ObsidianCreatedNoteFilePort(
      vault as never,
      closedWorkspace() as never,
    );

    const created = await files.create("Calendar/Daily/2026-05-18.md", "# Daily");
    expect([...vault.folders]).toEqual(["Calendar", "Calendar/Daily"]);
    expect(vault.contents.get("Calendar/Daily/2026-05-18.md")).toBe("# Daily");
    expect(files.exists("Calendar/Daily/2026-05-18.md")).toBe(true);

    await files.finalize(created, "# Updated");
    expect(vault.contents.get("Calendar/Daily/2026-05-18.md")).toBe("# Updated");
  });

  it("rechecks a periodic destination after creating its parent folder", async () => {
    const vault = new FakeVault();
    const files = new ObsidianCreatedNoteFilePort(vault as never, closedWorkspace() as never);
    const sibling = { path: "Daily/2026-05-18.MD", extension: "MD" };
    vault.createFolder.mockImplementationOnce(async (folder) => {
      vault.folders.add(folder);
      vault.files.set(sibling.path, sibling);
    });
    await expect(files.create("Daily/2026-05-18.md", "template", () => !files.exists(sibling.path)))
      .resolves.toBeNull();
    expect(vault.create).not.toHaveBeenCalled();
  });

  it("preserves a created note changed before deferred template finalization", async () => {
    const vault = new FakeVault();
    const files = new ObsidianCreatedNoteFilePort(
      vault as never,
      closedWorkspace() as never,
    );
    const created = await files.create("Daily/changed.md", "");
    vault.contents.set("Daily/changed.md", "# External edit");

    await expect(files.finalize(created, "# Rendered"))
      .rejects.toThrow("changed during template rendering");
    expect(vault.contents.get("Daily/changed.md")).toBe("# External edit");
  });

  it("rejects a same-path replacement even when its content is unchanged", async () => {
    const vault = new FakeVault();
    const files = new ObsidianCreatedNoteFilePort(
      vault as never,
      closedWorkspace() as never,
    );
    const created = await files.create("Daily/replaced.md", "");
    vault.files.set("Daily/replaced.md", { path: "Daily/replaced.md", extension: "md" });

    await expect(files.finalize(created, "# Rendered"))
      .rejects.toThrow("target changed during template rendering");
    expect(vault.process).not.toHaveBeenCalled();
    expect(vault.contents.get("Daily/replaced.md")).toBe("");
  });

  it("rejects a renamed target before deferred template finalization", async () => {
    const vault = new FakeVault();
    const files = new ObsidianCreatedNoteFilePort(
      vault as never,
      closedWorkspace() as never,
    );
    const created = await files.create("Daily/original.md", "");
    const original = created.identity as FakeFile;
    vault.files.delete("Daily/original.md");
    original.path = "Daily/renamed.md";
    vault.files.set(original.path, original);

    await expect(files.finalize(created, "# Rendered"))
      .rejects.toThrow("target changed during template rendering");
    expect(vault.process).not.toHaveBeenCalled();
  });

  it("refuses to finalize a note that opened in a Markdown editor", async () => {
    const vault = new FakeVault();
    const workspace = closedWorkspace();
    const files = new ObsidianCreatedNoteFilePort(vault as never, workspace as never);
    const created = await files.create("Daily/open.md", "");
    workspace.getLeavesOfType.mockReturnValue([{
      view: {
        file: { path: "Daily/open.md" },
        editor: { getValue: vi.fn(() => "# Unsaved edit") },
        requestSave: vi.fn(),
      },
    }]);

    await expect(files.finalize(created, "# Rendered"))
      .rejects.toThrow("opened during template rendering");
    expect(vault.process).not.toHaveBeenCalled();
  });

  it("shares an in-flight parent-folder creation across different note ports", async () => {
    const vault = new FakeVault();
    const workspace = closedWorkspace();
    const periodic = new ObsidianCreatedNoteFilePort(vault as never, workspace as never);
    const intervals = new ObsidianCreatedNoteFilePort(vault as never, workspace as never);
    let releaseSharedFolder: (() => void) | undefined;
    let signalSharedFolderStarted: (() => void) | undefined;
    const sharedFolderStarted = new Promise<void>((resolve) => {
      signalSharedFolderStarted = resolve;
    });
    const sharedFolderRelease = new Promise<void>((resolve) => {
      releaseSharedFolder = resolve;
    });
    let sharedFolderCalls = 0;
    vault.createFolder.mockImplementation(async (path: string) => {
      if (path === "Calendar") {
        sharedFolderCalls += 1;
        if (sharedFolderCalls > 1) throw new Error("Folder already exists");
        signalSharedFolderStarted?.();
        await sharedFolderRelease;
      }
      vault.folders.add(path);
    });

    const periodicCreation = periodic.create("Calendar/Daily/2026-05-18.md", "");
    await sharedFolderStarted;
    const intervalCreation = intervals.create(
      "Calendar/Ranges/trip.md",
      "---\nstart: 2026-05-18\n---",
    );
    releaseSharedFolder?.();

    await Promise.all([periodicCreation, intervalCreation]);
    expect(sharedFolderCalls).toBe(1);
    expect(vault.contents.has("Calendar/Daily/2026-05-18.md")).toBe(true);
    expect(vault.contents.has("Calendar/Ranges/trip.md")).toBe(true);
  });

  it("retries a folder after the shared creation promise rejects", async () => {
    const vault = new FakeVault();
    const files = new ObsidianCreatedNoteFilePort(
      vault as never,
      closedWorkspace() as never,
    );
    vault.createFolder.mockRejectedValueOnce(new Error("temporary folder failure"));

    await expect(files.create("Calendar/Daily/first.md", "")).rejects.toThrow(
      "temporary folder failure",
    );
    await files.create("Calendar/Daily/second.md", "");

    expect(vault.contents.has("Calendar/Daily/second.md")).toBe(true);
    expect(vault.createFolder).toHaveBeenCalledTimes(3);
  });

  it("accepts a parent folder completed by another actor during creation", async () => {
    const vault = new FakeVault();
    const files = new ObsidianCreatedNoteFilePort(
      vault as never,
      closedWorkspace() as never,
    );
    vault.createFolder.mockImplementationOnce(async (path: string) => {
      vault.folders.add(path);
      throw new Error("Folder already exists");
    });

    await files.create("Calendar/Daily/external-race.md", "");

    expect(vault.contents.has("Calendar/Daily/external-race.md")).toBe(true);
    expect(vault.createFolder).toHaveBeenCalledTimes(2);
  });

  it("processes task source files atomically through the Vault port", async () => {
    const vault = new FakeVault();
    vault.files.set("Tasks.md", { path: "Tasks.md", extension: "md" });
    vault.contents.set("Tasks.md", "- [ ] Work");
    const workspace = { getLeavesOfType: vi.fn(() => []) };
    const tasks = new ObsidianTaskFilePort(vault as never, workspace as never);

    await tasks.process("Tasks.md", (content) => content.replace("[ ]", "[x]"));
    expect(vault.contents.get("Tasks.md")).toBe("- [x] Work");
    expect(vault.process).toHaveBeenCalledOnce();
    await tasks.process("Tasks.md", () => null);
    expect(vault.contents.get("Tasks.md")).toBe("- [x] Work");
    await expect(tasks.process("Missing.md", () => null)).rejects.toThrow(
      "Markdown note not found",
    );
  });

  it("updates an unsaved task buffer in a background Markdown split", async () => {
    const vault = new FakeVault();
    vault.files.set("Tasks.md", { path: "Tasks.md", extension: "md" });
    vault.contents.set("Tasks.md", "- [ ] stale disk task");
    let editorContent = "- [ ] unsaved editor task";
    const editor = {
      getValue: vi.fn(() => editorContent),
      offsetToPos: vi.fn((offset: number) => ({ line: 0, ch: offset })),
      transaction: vi.fn((transaction: {
        changes: Array<{ from: { ch: number }; to: { ch: number }; text: string }>;
      }) => {
        const change = transaction.changes[0];
        if (change !== undefined) {
          editorContent = editorContent.slice(0, change.from.ch) + change.text +
            editorContent.slice(change.to.ch);
        }
      }),
    };
    const requestSave = vi.fn();
    const backgroundLeaf = { view: { file: vault.files.get("Tasks.md"), editor, requestSave, getMode: () => "source" } };
    const workspace = { getLeavesOfType: vi.fn(() => [backgroundLeaf]) };
    const tasks = new ObsidianTaskFilePort(vault as never, workspace as never);

    await tasks.process("Tasks.md", (content) => content.replace("[ ]", "[x]"));

    expect(editorContent).toBe("- [x] unsaved editor task");
    expect(editor.transaction).toHaveBeenCalledWith({
      changes: [{
        from: { line: 0, ch: 3 },
        to: { line: 0, ch: 4 },
        text: "x",
      }],
    }, "chrono-notes-task");
    expect(requestSave).toHaveBeenCalledOnce();
    expect(vault.process).not.toHaveBeenCalled();
    expect(vault.contents.get("Tasks.md")).toBe("- [ ] stale disk task");
  });

  it("fails closed when a task note is open in multiple Markdown editors", async () => {
    const vault = new FakeVault();
    vault.files.set("Tasks.md", { path: "Tasks.md", extension: "md" });
    const createLeaf = () => ({
      view: {
        file: { path: "Tasks.md" },
        editor: { getValue: vi.fn(() => "- [ ] Work") },
        requestSave: vi.fn(),
      },
    });
    const workspace = { getLeavesOfType: vi.fn(() => [createLeaf(), createLeaf()]) };
    const tasks = new ObsidianTaskFilePort(vault as never, workspace as never);

    await expect(tasks.process("Tasks.md", (content) => content.replace("[ ]", "[x]")))
      .rejects.toThrow("open in multiple editors");
    expect(vault.process).not.toHaveBeenCalled();
  });

  it("reads and renders a configured built-in template before target creation", async () => {
    const vault = new FakeVault();
    vault.files.set("Templates/Daily.md", { path: "Templates/Daily.md", extension: "md" });
    vault.contents.set("Templates/Daily.md", "# {{title}}\n{{date:YYYY-MM-DD}} {{time}}");
    const templates = new ObsidianBuiltinTemplatePort(
      vault as never,
      () => new Date("2030-08-09T10:11:12Z"),
      "UTC",
    );

    const prepared = await templates.prepare({
      kind: "periodic",
      date: { year: 2026, month: 5, day: 18 },
      range: getPeriodRange({ year: 2026, month: 5, day: 18 }, "daily", "monday"),
      locale: "en-US",
      noteType: "daily",
      path: "Daily/2026-05-18.md",
      templatePath: "Templates/Daily.md",
      templateEngine: "builtin",
      title: "2026-05-18",
    }, "");

    expect(prepared.initialContent).toBe(
      "# 2026-05-18\n2026-05-18 10:11",
    );
    expect(vault.cachedRead).toHaveBeenCalledOnce();
    expect(vault.read).not.toHaveBeenCalled();
    expect(vault.modify).not.toHaveBeenCalled();
  });

  it("renders built-in range placeholders through the shared template port", async () => {
    const vault = new FakeVault();
    vault.files.set("Templates/Range.mD", { path: "Templates/Range.mD", extension: "mD" });
    vault.contents.set(
      "Templates/Range.mD",
      "# {{title}}\n{{start:YYYY/MM/DD}} – {{end}} · {{days}}",
    );
    const templates = new ObsidianBuiltinTemplatePort(vault as never);

    const prepared = await templates.prepare({
      kind: "interval",
      start: { year: 2026, month: 7, day: 1 },
      end: { year: 2026, month: 7, day: 7 },
      dayCount: 7,
      locale: "en-US",
      path: "Ranges/trip.md",
      templatePath: "Templates/Range",
      templateEngine: "builtin",
      title: "trip",
    }, "default range");

    expect(prepared.initialContent).toBe(
      "# trip\n2026/07/01 – 2026-07-07 · 7",
    );
  });

  it("does nothing without a template and fails explicitly for a missing template", async () => {
    const vault = new FakeVault();
    const templates = new ObsidianBuiltinTemplatePort(vault as never);
    const context = {
      kind: "periodic" as const,
      date: { year: 2026, month: 5, day: 18 },
      range: getPeriodRange({ year: 2026, month: 5, day: 18 }, "daily", "monday"),
      locale: "en-US",
      noteType: "daily" as const,
      path: "Daily/today.md",
      templatePath: "",
      templateEngine: "builtin" as const,
      title: "today",
    };

    await expect(templates.prepare(context, "default content")).resolves.toEqual({
      initialContent: "default content",
    });
    expect(vault.modify).not.toHaveBeenCalled();
    await expect(
      templates.prepare({
        ...context,
        templatePath: "Templates/Missing.md",
      }, "default content"),
    ).rejects.toThrow("Template note not found: Templates/Missing.md");
  });

  it("fails explicitly when Templater is selected but unavailable", async () => {
    const vault = new FakeVault();
    vault.files.set("Templates/Daily.md", { path: "Templates/Daily.md", extension: "md" });
    const templates = new ObsidianNoteTemplatePort(
      { plugins: { getPlugin: () => null } } as never,
      vault as never,
    );

    await expect(
      templates.prepare({
        kind: "periodic",
        date: { year: 2026, month: 5, day: 18 },
        range: getPeriodRange({ year: 2026, month: 5, day: 18 }, "daily", "monday"),
        locale: "en-US",
        noteType: "daily",
        path: "Daily/today.md",
        templatePath: "Templates/Daily.md",
        templateEngine: "templater",
        title: "today",
      }, ""),
    ).rejects.toThrow("Templater is not installed or enabled");
    expect(vault.modify).not.toHaveBeenCalled();
  });

  it("distinguishes an enabled incompatible Templater from an absent plugin", async () => {
    const vault = new FakeVault();
    const templates = new ObsidianNoteTemplatePort(
      { plugins: { getPlugin: () => ({ templater: {} }) } } as never,
      vault as never,
    );
    await expect(templates.prepare({
      kind: "periodic",
      date: { year: 2026, month: 5, day: 18 },
      range: getPeriodRange({ year: 2026, month: 5, day: 18 }, "daily", "monday"),
      locale: "en", noteType: "daily", path: "Daily/today.md",
      templatePath: "Templates/Daily.md", templateEngine: "templater", title: "today",
    }, "")).rejects.toMatchObject({
      message: "Templater rendering API is unavailable.",
      details: { code: "templaterIncompatible" },
    });
  });

  it("exposes CreateNewFromTemplate to templates that inspect tp.config.run_mode", async () => {
    // Templater 2.25.1 declares CreateNewFromTemplate = 0, AppendActiveFile = 1.
    const vault = new FakeVault();
    const template = { path: "Templates/Daily.md", extension: "md" };
    const target = { path: "Daily/2026-10-17.md", extension: "md" };
    vault.files.set(template.path, template);
    vault.files.set(target.path, target);
    vault.contents.set(template.path, "<% tp.config.run_mode %>");
    const templates = new ObsidianNoteTemplatePort({
      plugins: { getPlugin: () => ({ templater: {
        ...createTemplaterLifecycle(),
        create_running_config: (templateFile: unknown, targetFile: unknown, runMode: number) => ({
          template_file: templateFile, target_file: targetFile, run_mode: runMode,
        }),
        parse_template: async (config: { run_mode: number }) => {
          const tp = { config };
          return tp.config.run_mode === 0 ? "# New note initialized" : "Append only";
        },
      } }) },
    } as never, vault as never);
    const prepared = await templates.prepare({
      kind: "periodic", date: { year: 2026, month: 10, day: 17 },
      range: getPeriodRange({ year: 2026, month: 10, day: 17 }, "daily", "monday"),
      locale: "en", noteType: "daily", path: target.path,
      templatePath: template.path, templateEngine: "templater", title: "2026-10-17",
    }, "");
    await expect(renderPrepared(prepared, target.path)).resolves.toBe("# New note initialized");
  });

  it("injects target-period context and accepts Templater tuple results", async () => {
    const vault = new FakeVault();
    const template = { path: "Templates/Quarterly.md", extension: "md" };
    const target = { path: "Quarterly/2026-Q2.md", extension: "md" };
    vault.files.set(template.path, template);
    vault.contents.set(template.path, "<% tp_calendar.targetDate %>");
    const config = { target: true };
    const createRunningConfig = vi.fn(() => config);
    const parseTemplate = vi.fn(
      async (_config: unknown, _content: string): Promise<unknown> => [
        "rendered by templater",
        () => undefined,
      ],
    );
    const app = {
      plugins: {
        getPlugin: () => ({
          templater: {
            ...createTemplaterLifecycle(),
            create_running_config: createRunningConfig,
            parse_template: parseTemplate,
          },
        }),
      },
    };
    const templates = new ObsidianNoteTemplatePort(app as never, vault as never);

    const prepared = await templates.prepare({
      kind: "periodic",
      date: { year: 2026, month: 4, day: 1 },
      range: getPeriodRange({ year: 2026, month: 4, day: 1 }, "quarterly", "monday"),
      locale: "en-US",
      noteType: "quarterly",
      path: target.path,
      templatePath: template.path,
      templateEngine: "templater",
      title: "2026-Q2",
    }, "");
    expect(prepared.initialContent).toBe("");
    expect(prepared.renderAfterCreate).toBeTypeOf("function");
    vault.files.set(target.path, target);
    vault.contents.set(target.path, "");
    const rendered = await renderPrepared(prepared, target.path);

    expect(createRunningConfig).toHaveBeenCalledWith(template, target, 0);
    expect(parseTemplate).toHaveBeenCalledOnce();
    expect(parseTemplate.mock.calls[0]?.[0]).toBe(config);
    const injected = parseTemplate.mock.calls[0]?.[1] ?? "";
    expect(injected).toContain('noteType: "quarterly"');
    expect(injected).toContain('title: "2026-Q2"');
    expect(injected).toContain('targetDate: "2026-04-01"');
    expect(injected).toContain("<% tp_calendar.targetDate %>");
    expect(rendered).toBe("rendered by templater");
    expect(vault.modify).not.toHaveBeenCalled();
  });

  it("injects range context for Templater", async () => {
    const vault = new FakeVault();
    const template = { path: "Templates/Range.md", extension: "md" };
    const target = { path: "Ranges/trip.md", extension: "md" };
    vault.files.set(template.path, template);
    vault.contents.set(template.path, "<% tp_calendar.startDate %>");
    const parseTemplate = vi.fn(
      async (_config: unknown, _content: string): Promise<unknown> =>
        "rendered range",
    );
    const app = {
      plugins: {
        getPlugin: () => ({
          templater: {
            ...createTemplaterLifecycle(),
            create_running_config: vi.fn(() => ({})),
            parse_template: parseTemplate,
          },
        }),
      },
    };
    const templates = new ObsidianNoteTemplatePort(app as never, vault as never);

    const prepared = await templates.prepare({
      kind: "interval",
      start: { year: 2026, month: 7, day: 1 },
      end: { year: 2026, month: 7, day: 7 },
      dayCount: 7,
      locale: "en-US",
      path: target.path,
      templatePath: template.path,
      templateEngine: "templater",
      title: "trip",
    }, "generated range");
    expect(prepared.initialContent).toBe("generated range");
    vault.files.set(target.path, target);
    const rendered = await renderPrepared(prepared, target.path);

    const injected = parseTemplate.mock.calls[0]?.[1] ?? "";
    expect(injected).toContain('kind: "interval"');
    expect(injected).toContain('startDate: "2026-07-01"');
    expect(injected).toContain('endDate: "2026-07-07"');
    expect(injected).toContain("dayCount: 7");
    expect(injected).toContain("<% tp_calendar.startDate %>");
    expect(rendered).toBe("rendered range");
    expect(vault.modify).not.toHaveBeenCalled();
  });

  it("serializes Templater rendering across concurrently created notes", async () => {
    const vault = new FakeVault();
    const template = { path: "Templates/Daily.md", extension: "md" };
    const firstTarget = { path: "Daily/first.md", extension: "md" };
    const secondTarget = { path: "Daily/second.md", extension: "md" };
    for (const file of [template, firstTarget, secondTarget]) vault.files.set(file.path, file);
    vault.contents.set(template.path, "template");
    let finishFirst!: (value: unknown) => void;
    const firstRender = new Promise<unknown>((resolve) => {
      finishFirst = resolve;
    });
    const parseTemplate = vi.fn()
      .mockReturnValueOnce(firstRender)
      .mockResolvedValueOnce("second rendered");
    const templater = {
      ...createTemplaterLifecycle(),
      create_running_config: vi.fn((_template, target) => ({ target })),
      parse_template: parseTemplate,
    };
    const templates = new ObsidianNoteTemplatePort({
      plugins: { getPlugin: () => ({ templater }) },
    } as never, vault as never);
    const context = {
      kind: "periodic" as const,
      date: { year: 2026, month: 8, day: 21 },
      range: getPeriodRange({ year: 2026, month: 8, day: 21 }, "daily", "monday"),
      locale: "en-US",
      noteType: "daily" as const,
      path: firstTarget.path,
      templatePath: template.path,
      templateEngine: "templater" as const,
      title: "first",
    };
    const first = await templates.prepare(context, "");
    const second = await templates.prepare({
      ...context,
      path: secondTarget.path,
      title: "second",
    }, "");

    const firstResult = renderPrepared(first, firstTarget.path);
    const secondResult = renderPrepared(second, secondTarget.path);
    await vi.waitFor(() => expect(parseTemplate).toHaveBeenCalledOnce());
    expect(templater.create_running_config).toHaveBeenCalledOnce();

    finishFirst("first rendered");
    await expect(firstResult).resolves.toBe("first rendered");
    await expect(secondResult).resolves.toBe("second rendered");
    expect(parseTemplate).toHaveBeenCalledTimes(2);
    expect(templater.create_running_config).toHaveBeenCalledTimes(2);
  });

  it("reuses an already open Markdown leaf or opens a new tab", async () => {
    const vault = new FakeVault();
    const file = { path: "Daily/today.md", extension: "md" };
    vault.files.set(file.path, file);
    const existingLeaf = {
      view: { file },
      getViewState: () => ({ type: "markdown" }),
      openFile: vi.fn(async () => undefined),
    };
    const newLeaf = {
      view: { file: null as FakeFile | null },
      getViewState: () => ({ type: "empty" }),
      openFile: vi.fn(async () => { newLeaf.view.file = file; }),
    };
    const workspace = {
      iterateRootLeaves: (callback: (leaf: typeof existingLeaf) => void) => callback(existingLeaf),
      getLeaf: vi.fn(() => newLeaf),
      revealLeaf: vi.fn(async () => undefined),
      setActiveLeaf: vi.fn(),
    };
    const port = new ObsidianPeriodicNoteWorkspacePort(vault as never, workspace as never);

    await port.open(file.path, "default");
    expect(existingLeaf.openFile).not.toHaveBeenCalled();
    expect(workspace.revealLeaf).toHaveBeenCalledWith(existingLeaf);

    await port.open(file.path, "tab");
    expect(workspace.getLeaf).toHaveBeenCalledWith("tab");
    expect(newLeaf.openFile).toHaveBeenCalledWith(file);
  });

  it.each(["openFile", "revealLeaf"] as const)(
    "stops workspace actions after %s completes for an unloaded runtime",
    async (pauseAt) => {
      const controller = new AbortController();
      const vault = new FakeVault();
      const file = { path: "Daily/today.md", extension: "md" };
      vault.files.set(file.path, file);
      let finish!: () => void;
      const pending = new Promise<void>((resolve) => { finish = resolve; });
      const leaf = {
        view: { file: null as FakeFile | null },
        openFile: vi.fn(async () => {
          if (pauseAt === "openFile") await pending;
          leaf.view.file = file;
        }),
      };
      const workspace = {
        getLeaf: vi.fn(() => leaf),
        revealLeaf: vi.fn(async () => { if (pauseAt === "revealLeaf") await pending; }),
        setActiveLeaf: vi.fn(),
      };
      const port = new ObsidianPeriodicNoteWorkspacePort(
        vault as never, workspace as never, controller.signal,
      );
      const opening = expect(port.open(file.path, "tab")).rejects.toMatchObject({
        details: { code: "noteCreationStopped" },
      });
      await vi.waitFor(() => expect(pauseAt === "openFile" ? leaf.openFile : workspace.revealLeaf)
        .toHaveBeenCalledOnce());
      controller.abort();
      finish();
      await opening;
      expect(workspace.setActiveLeaf).not.toHaveBeenCalled();
      if (pauseAt === "openFile") expect(workspace.revealLeaf).not.toHaveBeenCalled();
    },
  );

  it.each(["note", "task"] as const)("leaves a replacement note alone when a %s destination changes during reveal", async (operation) => {
    const vault = new FakeVault();
    const file = { path: "Tasks.md", extension: "md" };
    const replacement = { path: "Other.md", extension: "md" };
    vault.files.set(file.path, file);
    vault.files.set(replacement.path, replacement);
    const editor = { setCursor: vi.fn(), scrollIntoView: vi.fn() };
    const leaf = { view: { file, editor }, openFile: vi.fn() };
    const workspace = {
      getLeaf: () => leaf,
      revealLeaf: vi.fn(async () => { leaf.view.file = replacement; }),
      setActiveLeaf: vi.fn(),
    };
    const open = operation === "task"
      ? new ObsidianTaskWorkspacePort(vault as never, workspace as never).openAtLine(file.path, 14, "tab")
      : new ObsidianPeriodicNoteWorkspacePort(vault as never, workspace as never).open(file.path, "tab");
    await expect(open).rejects.toThrow();
    expect(workspace.setActiveLeaf).not.toHaveBeenCalled();
    expect(editor.setCursor).not.toHaveBeenCalled();
    expect(editor.scrollIntoView).not.toHaveBeenCalled();
  });

  it("does not position the editor of a replacement file at the same path during activation", async () => {
    const vault = new FakeVault();
    const file = { path: "Tasks.md", extension: "md" };
    vault.files.set(file.path, file);
    const editor = { setCursor: vi.fn(), scrollIntoView: vi.fn() };
    const leaf = { view: { file, editor } };
    const workspace = {
      getLeaf: () => leaf,
      revealLeaf: vi.fn(async () => undefined),
      setActiveLeaf: () => {
        const replacement = { ...file };
        vault.files.set(file.path, replacement);
        leaf.view.file = replacement;
      },
    };
    const tasks = new ObsidianTaskWorkspacePort(vault as never, workspace as never);
    await expect(tasks.openAtLine(file.path, 14, "tab")).rejects.toThrow();
    expect(editor.setCursor).not.toHaveBeenCalled();
    expect(editor.scrollIntoView).not.toHaveBeenCalled();
  });

  it("opens a task source and positions the Markdown editor at its exact line", async () => {
    const vault = new FakeVault();
    const file = { path: "Tasks.md", extension: "md" };
    vault.files.set(file.path, file);
    const setCursor = vi.fn();
    const scrollIntoView = vi.fn();
    const leaf = {
      view: { file: null as FakeFile | null, editor: { setCursor, scrollIntoView } },
      getViewState: () => ({ type: "empty" }),
      openFile: vi.fn(async () => {
        leaf.view.file = file;
      }),
    };
    const workspace = {
      iterateRootLeaves: vi.fn(),
      getLeaf: vi.fn(() => leaf),
      revealLeaf: vi.fn(async () => undefined),
      setActiveLeaf: vi.fn(),
    };
    const tasks = new ObsidianTaskWorkspacePort(vault as never, workspace as never);

    await tasks.openAtLine("Tasks.md", 14, "tab");
    expect(leaf.openFile).toHaveBeenCalledWith(file);
    expect(setCursor).toHaveBeenCalledWith({ line: 14, ch: 0 });
    expect(scrollIntoView).toHaveBeenCalledWith({
      from: { line: 14, ch: 0 },
      to: { line: 14, ch: 0 },
    }, true);
  });
});
