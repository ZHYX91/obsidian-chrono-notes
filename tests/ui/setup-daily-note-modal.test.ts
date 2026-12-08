import { Window } from "happy-dom";
import { expect, it, vi } from "vitest";

import { installObsidianDomFactories } from "../setup/obsidian-dom";

vi.mock("obsidian", () => ({
  Modal: class {
    readonly modalEl = createContent();
    readonly titleEl = { setText: vi.fn() };
    readonly contentEl = createContent();

    close(): void {
      (this as unknown as { onClose(): void }).onClose();
    }
  },
  Setting: class {
    constructor(private readonly contentEl: HTMLElement) {}

    addButton(configure: (button: FixtureButton) => void): this {
      configure(new FixtureButton(this.contentEl.createEl("button")));
      return this;
    }
  },
}));

vi.mock("../../src/ui/settings/vault-path-suggest", () => ({
  VaultPathSuggestionCatalog: class {
    start(): void {}
    dispose(): void {}
  },
  PeriodicNoteFolderSuggest: class {
    close(): void {}
  },
}));

import { createTranslator } from "../../src/shared/i18n";
import { SetupDailyNoteModal } from "../../src/ui/modals/setup-daily-note-modal";
import { createPeriodicNotePathPreview } from "../../src/ui/settings/periodic-note-settings-presentation";

const window = new Window();
const fixtureDocument = window.document as unknown as Document;
installObsidianDomFactories(fixtureDocument);

function createContent(): HTMLDivElement {
  const content = fixtureDocument.createElement("div");
  content.empty = () => content.replaceChildren();
  return content;
}

class FixtureButton {
  constructor(private readonly element: HTMLButtonElement) {}

  setButtonText(label: string): this {
    this.element.textContent = label;
    return this;
  }

  setCta(): this { return this; }

  setDisabled(disabled: boolean): this {
    this.element.disabled = disabled;
    return this;
  }

  onClick(action: () => void): this {
    this.element.addEventListener("click", action);
    return this;
  }
}

it("previews the selected daily path and saves a valid custom pattern only once", async () => {
  const onSave = vi.fn(async () => undefined);
  const onClosed = vi.fn();
  const modal = createModal(onSave, onClosed);
  modal.onOpen();
  const input = getElement(modal.contentEl.querySelector("input"));
  const preview = getElement(modal.contentEl.querySelector("#chrono-notes-daily-setup-preview"));
  const [, save] = modal.contentEl.querySelectorAll("button");
  const saveButton = getElement(save);
  expect(input.value).toBe("[Daily]/YYYY-MM-DD");
  expect(preview.textContent).toContain("Daily/2028-11-15.md");

  typePattern(input, "[Journal]/YYYY-MM");
  expect(input.getAttribute("aria-invalid")).toBe("true");
  expect(saveButton.disabled).toBe(true);
  saveButton.click();
  expect(onSave).not.toHaveBeenCalled();

  typePattern(input, "[Journal]/YYYY-MM-DD");
  expect(preview.textContent).toContain("Journal/2028-11-15.md");
  saveButton.click();
  saveButton.click();
  await Promise.resolve();
  expect(onSave).toHaveBeenCalledExactlyOnceWith("[Journal]/YYYY-MM-DD", "Journal/2028-11-15.md");
  expect(onClosed).toHaveBeenCalledOnce();
});

it("clears the setup prompt when its plugin runtime stops", () => {
  const onSave = vi.fn(async () => undefined);
  const onClosed = vi.fn();
  const controller = new AbortController();
  const modal = createModal(onSave, onClosed, controller.signal);
  modal.onOpen();
  const [, save] = modal.contentEl.querySelectorAll("button");
  const saveButton = getElement(save);
  controller.abort();
  saveButton.click();
  expect(onSave).not.toHaveBeenCalled();
  expect(onClosed).toHaveBeenCalledOnce();
});

function createModal(
  onSave: (pattern: string, path: string) => Promise<void>,
  onClosed: () => void,
  signal = new AbortController().signal,
): SetupDailyNoteModal {
  return new SetupDailyNoteModal({} as never, createTranslator("en", "en"), {
    initialPattern: "",
    signal,
    preview: (pattern) => {
      const result = createPeriodicNotePathPreview({ year: 2028, month: 11, day: 15 }, "daily", pattern,
        { locale: "en", weekStartDay: "monday" });
      return result.status === "valid" ? { path: result.path } : { path: null, message: "Invalid daily path" };
    },
    onSave,
    onClosed,
  });
}

function getElement<T>(value: T | null | undefined): T {
  if (value == null) throw new Error("Expected a setup control");
  return value;
}

function typePattern(input: HTMLInputElement, pattern: string): void {
  input.value = pattern;
  input.dispatchEvent(new window.Event("input") as unknown as Event);
}
