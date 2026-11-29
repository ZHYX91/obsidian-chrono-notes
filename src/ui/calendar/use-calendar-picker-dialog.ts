import { useEffect, useRef, type RefObject } from "react";

import { useHostEnvironment } from "../host-environment";

export function useCalendarPickerDialog(
  anchorRef: RefObject<HTMLElement>,
  onClose: () => void,
  scrollSelected = false,
): RefObject<HTMLDivElement> {
  const host = useHostEnvironment();
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const root = rootRef.current;
    if (root === null) return;
    const owner = root.ownerDocument;
    const activeElement = owner.activeElement as HTMLElement | null;
    const trigger = anchorRef.current?.querySelector<HTMLElement>('button[aria-expanded="true"]') ?? null;
    // Rebinding a migrated dialog can start with an option already focused.
    const previousFocus = activeElement !== null && activeElement !== owner.body &&
      !root.contains(activeElement) && typeof activeElement.focus === "function"
      ? activeElement
      : trigger;
    let restorePreviousFocus = true;
    const selected = root.querySelector<HTMLElement>('[data-selected="true"]');
    (selected ?? root.querySelector<HTMLElement>("button"))?.focus();
    if (scrollSelected) {
      selected?.scrollIntoView({ block: "center" });
    }

    const handlePointerDown = (event: PointerEvent) => {
      const target = event.target as Node;
      if (root.contains(target)) return;
      const anchor = anchorRef.current;
      if (anchor?.contains(target)) {
        // Keep focus in the dialog until its trigger's click can toggle it closed.
        const trigger = anchor.querySelector('button[aria-expanded="true"]');
        if (event.button === 0 && trigger?.contains(target)) event.preventDefault();
        return;
      }
      onClose();
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.isComposing || event.key !== "Escape") return;
      event.preventDefault();
      onClose();
    };
    const handleFocusOut = (event: FocusEvent) => {
      const next = event.relatedTarget;
      if (next === null || !("nodeType" in next)) return;
      const node = next as Node;
      if (root.contains(node) || !owner.contains(node)) return;
      restorePreviousFocus = false;
      onClose();
    };
    owner.addEventListener("pointerdown", handlePointerDown);
    root.addEventListener("keydown", handleKeyDown);
    root.addEventListener("focusout", handleFocusOut);
    return () => {
      owner.removeEventListener("pointerdown", handlePointerDown);
      root.removeEventListener("keydown", handleKeyDown);
      root.removeEventListener("focusout", handleFocusOut);
      if (restorePreviousFocus && previousFocus !== null && owner.contains(previousFocus)) {
        previousFocus.focus();
      }
    };
  }, [anchorRef, host.document, onClose, scrollSelected]);

  return rootRef;
}
