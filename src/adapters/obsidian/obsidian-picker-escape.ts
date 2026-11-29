import { Scope, type App } from "obsidian";

/** Handle the picker's Escape before Obsidian processes a relayed pop-out key. */
export function bindObsidianPickerEscape(
  app: App,
  anchor: HTMLElement,
  dismiss: () => void,
): () => void {
  const owner = anchor.ownerDocument;
  const scope = new Scope(app.scope);
  scope.register([], "Escape", (event) => {
    const target = event.target as Node | null;
    if (event.defaultPrevented || event.isComposing || anchor.ownerDocument !== owner ||
      target?.ownerDocument !== owner || !anchor.contains(target)) return;
    dismiss();
    return false;
  });

  let attached = false;
  const attach = () => {
    if (attached || anchor.ownerDocument !== owner || activeDocument !== owner ||
      !anchor.contains(owner.activeElement)) return;
    app.keymap.pushScope(scope);
    attached = true;
  };
  anchor.addEventListener("focusin", attach);
  attach();

  return () => {
    anchor.removeEventListener("focusin", attach);
    if (attached) app.keymap.popScope(scope);
  };
}
