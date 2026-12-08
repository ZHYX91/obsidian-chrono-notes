// Product components render into these minimal host elements in Chromium.
export class Scope {
  private readonly handlers = new Map<string, (event: KeyboardEvent) => unknown>();

  constructor(private readonly parent?: Scope) {}

  register(_modifiers: readonly string[], key: string, handler: (event: KeyboardEvent) => unknown): void {
    this.handlers.set(key, handler);
  }

  handle(event: KeyboardEvent): unknown {
    const handler = this.handlers.get(event.key);
    return handler === undefined ? this.parent?.handle(event) : handler(event);
  }
}

class FixtureKeymap {
  private readonly stacks = new WeakMap<Document, Scope[]>();
  private readonly owners = new WeakMap<Scope, Document>();

  constructor() {
    window.addEventListener("keydown", (event) => {
      if (this.stacks.get(window.activeDocument)?.at(-1)?.handle(event) !== false) return;
      event.preventDefault();
      event.stopPropagation();
    }, { capture: true });
  }

  pushScope(scope: Scope): void {
    const owner = window.activeDocument;
    const stack = this.stacks.get(owner) ?? [];
    stack.push(scope);
    this.stacks.set(owner, stack);
    this.owners.set(scope, owner);
  }

  popScope(scope: Scope): void {
    const owner = this.owners.get(scope);
    if (owner === undefined) return;
    const stack = this.stacks.get(owner);
    if (stack !== undefined) this.stacks.set(owner, stack.filter((candidate) => candidate !== scope));
    this.owners.delete(scope);
  }
}

export class ItemView {
  readonly contentEl = document.createElement("div");
  readonly app = { scope: new Scope(), keymap: new FixtureKeymap() };

  constructor() {
    this.contentEl.empty = () => this.contentEl.replaceChildren();
    this.contentEl.addClass = (...names: string[]) => this.contentEl.classList.add(...names);
  }
}

export class Modal {
  readonly modalEl = document.createElement("div");
  readonly titleEl = document.createElement("div");
  readonly contentEl = document.createElement("div");

  onOpen(): void {}
  onClose(): void {}
  open(): void { document.body.append(this.modalEl); this.onOpen(); }
  close(): void { this.onClose(); this.modalEl.remove(); }

  constructor() {
    this.modalEl.append(this.titleEl, this.contentEl);
    this.titleEl.setText = (text: string) => { this.titleEl.textContent = text; };
    for (const element of [this.modalEl, this.contentEl]) {
      element.addClass = (...names: string[]) => element.classList.add(...names);
    }
    this.contentEl.empty = () => this.contentEl.replaceChildren();
    this.contentEl.createDiv = () => this.contentEl.appendChild(document.createElement("div"));
  }
}

export class PluginSettingTab {
  readonly containerEl = document.createElement("div");
  constructor(readonly app: unknown) {}
  hide(): void {}
}

export class AbstractInputSuggest { close(): void {} }
export const Platform = { isMacOS: false };
export class Notice {
  constructor(message: string) {
    const notice = document.body.appendChild(document.createElement("div"));
    notice.setAttribute("role", "alert");
    notice.textContent = message;
  }
}
export function prepareFuzzySearch(): () => null { return () => null; }
export function renderResults(): void {}

function track(result: unknown): void {
  window.chronoSettingsPending = Promise.resolve(result);
}

class Dropdown {
  readonly selectEl = document.createElement("select");
  addOption(value: string, label: string): this {
    const option = document.createElement("option");
    option.value = value;
    option.textContent = label;
    this.selectEl.add(option);
    return this;
  }
  setValue(value: string): this { this.selectEl.value = value; return this; }
  onChange(callback: (value: string) => unknown): this {
    this.selectEl.addEventListener("change", () => track(callback(this.selectEl.value)));
    return this;
  }
}

class Toggle {
  readonly inputEl = document.createElement("input");
  constructor() { this.inputEl.type = "checkbox"; }
  setValue(value: boolean): this { this.inputEl.checked = value; return this; }
  onChange(callback: (value: boolean) => unknown): this {
    this.inputEl.addEventListener("change", () => track(callback(this.inputEl.checked)));
    return this;
  }
}

class TextControl<T extends HTMLInputElement | HTMLTextAreaElement> {
  constructor(readonly inputEl: T) {}
  setPlaceholder(value: string): this { this.inputEl.placeholder = value; return this; }
  setValue(value: string): this { this.inputEl.value = value; return this; }
  onChange(callback: (value: string) => unknown): this {
    this.inputEl.addEventListener("input", () => track(callback(this.inputEl.value)));
    return this;
  }
}

class Button {
  readonly buttonEl = document.createElement("button");
  setCta(): this { this.buttonEl.classList.add("mod-cta"); return this; }
  setButtonText(value: string): this { this.buttonEl.textContent = value; return this; }
  setDisabled(value: boolean): this { this.buttonEl.disabled = value; return this; }
  onClick(callback: () => unknown): this {
    this.buttonEl.addEventListener("click", () => track(callback()));
    return this;
  }
}

export class Setting {
  readonly settingEl: HTMLElement;
  readonly nameEl: HTMLElement;
  readonly descEl: HTMLElement;
  readonly controlEl: HTMLElement;
  constructor(container: HTMLElement) {
    this.settingEl = container.createDiv({ cls: "setting-item" });
    const infoEl = this.settingEl.createDiv({ cls: "setting-item-info" });
    this.nameEl = infoEl.createDiv({ cls: "setting-item-name" });
    this.descEl = infoEl.createDiv({ cls: "setting-item-description" });
    this.controlEl = this.settingEl.createDiv({ cls: "setting-item-control" });
  }
  setName(value: string): this { this.nameEl.textContent = value; return this; }
  setDesc(value: string): this { this.descEl.textContent = value; return this; }
  setDisabled(value: boolean): this {
    for (const control of this.controlEl.querySelectorAll<HTMLInputElement>("input, select, textarea, button")) {
      control.disabled = value;
    }
    return this;
  }
  addDropdown(configure: (component: Dropdown) => void): this {
    const component = new Dropdown();
    this.controlEl.appendChild(component.selectEl);
    configure(component);
    return this;
  }
  addToggle(configure: (component: Toggle) => void): this {
    const component = new Toggle();
    this.controlEl.appendChild(component.inputEl);
    configure(component);
    return this;
  }
  addText(configure: (component: TextControl<HTMLInputElement>) => void): this {
    const component = new TextControl(document.createElement("input"));
    this.controlEl.appendChild(component.inputEl);
    configure(component);
    return this;
  }
  addTextArea(configure: (component: TextControl<HTMLTextAreaElement>) => void): this {
    const component = new TextControl(document.createElement("textarea"));
    this.controlEl.appendChild(component.inputEl);
    configure(component);
    return this;
  }
  addButton(configure: (component: Button) => void): this {
    const component = new Button();
    this.controlEl.appendChild(component.buttonEl);
    configure(component);
    return this;
  }
}
