import { describe, expect, it, vi } from "vitest";

vi.mock("obsidian", () => {
  class Modal {
    readonly contentEl = {
      empty: vi.fn(),
    };

    close(): void {
      (this as unknown as { onClose(): void }).onClose();
    }

    onClose(): void {}
  }

  return {
    Modal,
    Notice: class {},
    Setting: class {},
  };
});

import { createTranslator } from "../../src/shared/i18n";
import { CreateIntervalNoteModal } from "../../src/ui/modals/create-interval-note-modal";

describe("CreateIntervalNoteModal", () => {
  it("closes an obsolete date dialog without allowing a late submission", () => {
    const controller = new AbortController();
    const onSubmit = vi.fn();
    const onCancel = vi.fn();
    const modal = new CreateIntervalNoteModal(
      {} as never, { year: 2026, month: 7, day: 14 }, createTranslator("en", "en"),
      onSubmit, onCancel, undefined, controller.signal,
    );
    controller.abort();
    modal.onOpen();
    (modal as unknown as { submit(): void }).submit();
    expect(onSubmit).not.toHaveBeenCalled();
    expect(onCancel).toHaveBeenCalledOnce();
  });

  it("cannot submit a cancelled date dialog again", () => {
    const onSubmit = vi.fn();
    const modal = new CreateIntervalNoteModal(
      {} as never, { year: 2026, month: 7, day: 14 }, createTranslator("en", "en"), onSubmit,
    );
    modal.onClose();
    (modal as unknown as { submit(): void }).submit();
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it("reports cancellation when it closes before submission", () => {
    const onCancel = vi.fn();
    const modal = new CreateIntervalNoteModal(
      {} as never,
      { year: 2026, month: 7, day: 14 },
      createTranslator("zh-CN", "en"),
      vi.fn(),
      onCancel,
    );

    modal.onClose();

    expect(onCancel).toHaveBeenCalledOnce();
  });

  it("does not report cancellation after submitting the default range", () => {
    const onSubmit = vi.fn();
    const onCancel = vi.fn();
    const modal = new CreateIntervalNoteModal(
      {} as never,
      { year: 2026, month: 7, day: 14 },
      createTranslator("zh-CN", "en"),
      onSubmit,
      onCancel,
    );

    (modal as unknown as { submit(): void }).submit();

    expect(onSubmit).toHaveBeenCalledWith(
      { year: 2026, month: 7, day: 14 },
      { year: 2026, month: 7, day: 15 },
    );
    expect(onCancel).not.toHaveBeenCalled();
  });

  it("offers two selectable dates when opened on the last supported day", () => {
    const submit = vi.fn();
    const modal = new CreateIntervalNoteModal({} as never, { year: 9999, month: 12, day: 31 },
      createTranslator("en", "en"), submit);
    (modal as unknown as { submit(): void }).submit();
    expect(submit).toHaveBeenCalledWith({ year: 9999, month: 12, day: 30 }, { year: 9999, month: 12, day: 31 });
  });

  it("rejects a year-zero endpoint in the range dialog", () => {
    const submit = vi.fn();
    const modal = new CreateIntervalNoteModal({} as never, { year: 1, month: 1, day: 1 },
      createTranslator("en", "en"), submit, undefined, { year: 0, month: 12, day: 31 });
    (modal as unknown as { submit(): void }).submit();
    expect(submit).not.toHaveBeenCalled();
  });

  it("submits both prefilled drag endpoints instead of replacing the end with next day", () => {
    const onSubmit = vi.fn();
    const modal = new CreateIntervalNoteModal(
      {} as never,
      { year: 2026, month: 7, day: 20 },
      createTranslator("en", "en"),
      onSubmit,
      undefined,
      { year: 2026, month: 7, day: 16 },
    );

    (modal as unknown as { submit(): void }).submit();

    expect(onSubmit).toHaveBeenCalledWith(
      { year: 2026, month: 7, day: 20 },
      { year: 2026, month: 7, day: 16 },
    );
  });
});
