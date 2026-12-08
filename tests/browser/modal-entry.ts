import { Modal } from "obsidian";
import { buildIntervalNoteSpec } from "../../src/core/note/interval-note-spec";
import { createTranslator } from "../../src/shared/i18n";
import type { PluginLocale } from "../../src/shared/settings";
import { ConfirmIntervalNoteModal } from "../../src/ui/modals/confirm-interval-note-modal";
import { ConfirmPeriodicNoteModal } from "../../src/ui/modals/confirm-periodic-note-modal";
import { CreateIntervalNoteModal } from "../../src/ui/modals/create-interval-note-modal";
import { FirstUseGuideModal } from "../../src/ui/modals/first-use-guide-modal";
import { IcsEventListModal } from "../../src/ui/modals/ics-event-list-modal";
import { JumpToDateModal } from "../../src/ui/modals/jump-to-date-modal";
import { SetupDailyNoteModal } from "../../src/ui/modals/setup-daily-note-modal";
import { installObsidianDomFactories } from "../setup/obsidian-dom";

export type ModalKind = "guide" | "periodic" | "interval" | "range" | "ics" | "jump" | "setup";

declare global {
  interface Window {
    mountChronoModal: (kind: ModalKind, locale: PluginLocale) => void;
    chronoModalOutcome: unknown;
  }
}

installObsidianDomFactories(document);
Object.defineProperty(HTMLElement.prototype, "setText", {
  configurable: true,
  writable: true,
  value(this: HTMLElement, text: string) { this.textContent = text; },
});
const date = { year: 2026, month: 12, day: 8 } as const;
const app = {
  vault: { on: () => ({}), offref: () => undefined },
} as never;
let current: Modal | null = null;

window.mountChronoModal = (kind, locale) => {
  current?.close();
  window.chronoModalOutcome = null;
  const translator = createTranslator(locale, "en");
  const result = (value: unknown) => { window.chronoModalOutcome = value; };
  const spec = buildIntervalNoteSpec(date, { ...date, day: 10 }, "Ranges");
  switch (kind) {
    case "guide":
      current = new FirstUseGuideModal(app, translator, () => result("settings"));
      break;
    case "periodic":
      current = new ConfirmPeriodicNoteModal(app, "Daily/2026-12-08.md", translator, [
        { noteType: "weekly", path: "Weekly/2026-W50.md", exists: false },
      ]);
      break;
    case "interval":
      current = new ConfirmIntervalNoteModal(app, spec, translator);
      break;
    case "range":
      current = new CreateIntervalNoteModal(app, date, translator, (start, end) => result({ start, end }));
      break;
    case "ics":
      current = new IcsEventListModal(app, date, [{
        id: "event", title: "Planning / التخطيط", source: "Calendars/team.ics", sourceLabel: "team.ics",
        isAllDay: false, startsOnDate: true, endsOnDate: true, continuesBefore: false,
        continuesAfter: false, timeLabel: "09:30", sortTimestamp: 0,
      }], translator);
      break;
    case "jump":
      current = new JumpToDateModal(app, date, translator, result);
      break;
    case "setup":
      current = new SetupDailyNoteModal(app, translator, {
        initialPattern: "[Daily]/YYYY-MM-DD", signal: new AbortController().signal,
        preview: () => ({ path: "Daily/2026-12-08.md" }),
        onSave: async (pattern, path) => result({ pattern, path }), onClosed: () => undefined,
      });
      break;
  }
  current.modalEl.classList.add("audit-modal");
  current.modalEl.setAttribute("role", "dialog");
  current.titleEl.classList.add("audit-modal-title");
  current.contentEl.classList.add("audit-modal-content");
  if (current instanceof ConfirmPeriodicNoteModal || current instanceof ConfirmIntervalNoteModal) {
    void current.confirm().then(result);
  } else current.open();
};
