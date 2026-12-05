import { describe, expect, it, vi } from "vitest";

import { ObsidianTaskFilePort } from "../../src/adapters/obsidian/obsidian-note-file-ports";
import { parseNote } from "../../src/core/note/parsed-note";
import { TaskCommands } from "../../src/features/tasks/task-commands";
import { TaskWriteError } from "../../src/features/tasks/task-write-feedback";

const displayed = "- [ ] Review 📅 2026-12-06\n\nCurrent reading-view text 😀\n";
const hidden = "- [ ] Review 📅 2026-12-06\n\nOld hidden editor text\n";

function fixture() {
  let text = hidden;
  let mode = "preview";
  const file = { path: "Tasks.md", extension: "md" };
  let registered = file;
  const editor = {
    getValue: vi.fn(() => text),
    offsetToPos: (offset: number) => {
      const lines = text.slice(0, offset).split("\n");
      return { line: lines.length - 1, ch: lines.at(-1)?.length ?? 0 };
    },
    transaction: vi.fn((transaction: { changes: Array<{
      from: { line: number; ch: number }; to: { line: number; ch: number }; text: string;
    }> }) => {
      const offset = ({ line, ch }: { line: number; ch: number }) =>
        text.split("\n").slice(0, line).reduce((sum, value) => sum + value.length + 1, 0) + ch;
      for (const change of transaction.changes) {
        text = text.slice(0, offset(change.from)) + change.text + text.slice(offset(change.to));
      }
    }),
  };
  const requestSave = vi.fn();
  const view = { file, editor, requestSave, getMode: () => mode, getViewData: () => displayed };
  const leaf = {
    view,
    getViewState: () => ({ type: "markdown", pinned: true, state: { file: file.path, mode: "preview" } }),
    setViewState: vi.fn(async () => { mode = "source"; text = displayed; }),
  };
  let leaves = [leaf];
  const vault = { getAbstractFileByPath: () => registered, process: vi.fn() };
  const workspace = { getLeavesOfType: () => leaves };
  const controller = new AbortController();
  const port = new ObsidianTaskFilePort(vault as never, workspace as never, controller.signal);
  const commands = new TaskCommands(port, { openAtLine: vi.fn() });
  const task = parseNote(file.path, displayed).tasks[0]!;
  return {
    commands, task, editor, requestSave, leaf, vault, controller,
    setText: (value: string) => { text = value; },
    setMode: (value: string) => { mode = value; },
    close: () => { leaves = []; },
    duplicate: () => { leaves = [leaf, { ...leaf }]; },
    replaceFile: () => { registered = { ...file }; },
  };
}

describe("calendar task commands with a Reading view", () => {
  it.each(["toggle", "reschedule"])("binds the displayed note before %s and preserves unrelated current text", async (action) => {
    const value = fixture();
    const result = action === "toggle" ? value.commands.toggle(value.task)
      : value.commands.rescheduleDue(value.task, { year: 2026, month: 12, day: 7 });
    await expect(result).resolves.toEqual({ status: "updated" });
    expect(value.editor.getValue()).toBe(action === "toggle"
      ? displayed.replace("[ ]", "[x]") : displayed.replace("2026-12-06", "2026-12-07"));
    expect(value.leaf.setViewState).toHaveBeenCalledExactlyOnceWith({
      type: "markdown", pinned: true, state: { file: "Tasks.md", mode: "source" },
    });
    expect(value.editor.transaction).toHaveBeenCalledOnce();
    expect(value.requestSave).toHaveBeenCalledOnce();
    expect(value.vault.process).not.toHaveBeenCalled();
  });

  it.each(["changed-text", "reading-again", "closed", "duplicate", "replaced-file", "cancelled", "failed-switch"])(
    "leaves the note untouched when the Reading-to-editor transition is %s",
    async (change) => {
      const value = fixture();
      value.leaf.setViewState.mockImplementation(async () => {
        value.setMode("source");
        value.setText(displayed);
        if (change === "changed-text") value.setText(displayed + "A concurrent edit\n");
        if (change === "reading-again") value.setMode("preview");
        if (change === "closed") value.close();
        if (change === "duplicate") value.duplicate();
        if (change === "replaced-file") value.replaceFile();
        if (change === "cancelled") value.controller.abort();
        if (change === "failed-switch") throw new Error("Host rejected the mode change");
      });
      const result = value.commands.toggle(value.task);
      if (change === "cancelled") {
        await expect(result).rejects.toMatchObject({ name: "AbortError" });
      } else {
        await expect(result).rejects.toBeInstanceOf(TaskWriteError);
        await expect(result).rejects.toMatchObject({ outputState: "not-applied", cause: expect.any(Error) });
      }
      expect(value.editor.transaction).not.toHaveBeenCalled();
      expect(value.requestSave).not.toHaveBeenCalled();
      expect(value.vault.process).not.toHaveBeenCalled();
      if (change === "changed-text") expect(value.editor.getValue()).toBe(displayed + "A concurrent edit\n");
    },
  );

  it("does not change an already editable pane's mode", async () => {
    const value = fixture();
    value.setMode("source");
    value.setText(displayed);
    await expect(value.commands.toggle(value.task)).resolves.toEqual({ status: "updated" });
    expect(value.leaf.setViewState).not.toHaveBeenCalled();
    expect(value.editor.getValue()).toBe(displayed.replace("[ ]", "[x]"));
  });

  it("does not replay or request a stale save when a callback switches an applied edit to Reading", async () => {
    const value = fixture();
    value.setMode("source");
    value.setText(displayed);
    value.editor.transaction.mockImplementation(() => {
      value.setText(displayed.replace("[ ]", "[x]"));
      value.setMode("preview");
    });
    await expect(value.commands.toggle(value.task)).resolves.toEqual({ status: "updated", warning: "save-not-confirmed" });
    expect(value.editor.transaction).toHaveBeenCalledOnce();
    expect(value.requestSave).not.toHaveBeenCalled();
    expect(value.vault.process).not.toHaveBeenCalled();
  });
});
