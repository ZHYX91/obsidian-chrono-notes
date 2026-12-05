import { expect, test } from "@playwright/test";

import { readPluginStyles } from "../support/plugin-styles";

test.use({ hasTouch: true, viewport: { width: 360, height: 740 } });

for (const field of [
  { type: "date", inputClass: "mod-date", value: "2026-08-31", formatted: "31/08/2026" },
  { type: "datetime-local", inputClass: "mod-datetime", value: "2026-08-31T14:05", formatted: "31/08/2026 14:05" },
] as const) {
  test(`keeps the native ${field.type} control interactive with one visible date on mobile`, async ({ page }) => {
    await page.setContent(`
      <body class="is-mobile">
        <section class="metadata-properties">
          <div class="chrono-notes-property-date-display-host chrono-notes-property-date-display-active"
               style="display: flex; gap: 8px; --chrono-notes-property-date-display-inline-size: 210px;">
            <input type="${field.type}" class="${field.inputClass} chrono-notes-property-date-native-input"
                   aria-label="Date property" value="${field.value}">
            <span class="chrono-notes-property-date-display-value" aria-hidden="true">${field.formatted}</span>
            <button type="button" aria-label="Open daily note">Open</button>
          </div>
          <input type="date" aria-label="System date" value="2026-08-31">
        </section>
      </body>
    `);
    await page.addStyleTag({ content: readPluginStyles() });

    const input = page.getByLabel("Date property");
    const display = page.locator(".chrono-notes-property-date-display-value");
    const open = page.getByRole("button", { name: "Open daily note" });
    const inputBox = await input.boundingBox();
    const iconBox = await open.boundingBox();
    await expect(display).toBeVisible();
    await expect(display).toHaveText(field.formatted);
    await expect(input).toHaveCSS("opacity", "0");
    await expect(page.getByLabel("System date")).toHaveCSS("opacity", "1");
    expect(await input.evaluate((element) => {
      const { x, y, width, height } = element.getBoundingClientRect();
      return element.ownerDocument.elementFromPoint(x + width / 2, y + height / 2) === element;
    })).toBe(true);

    await page.keyboard.press("Tab");
    await expect(input).toBeFocused();
    await expect(input).toHaveCSS("opacity", "1");
    await expect(display).toBeHidden();
    expect(await input.boundingBox()).toEqual(inputBox);
    expect(await open.boundingBox()).toEqual(iconBox);

    await open.evaluate((element) => element.addEventListener("click", () => {
      element.setAttribute("data-clicked", "true");
    }, { once: true }));
    await open.tap();
    await expect(open).toHaveAttribute("data-clicked", "true");
    await expect(display).toBeVisible();
    await expect(input).toHaveCSS("opacity", "0");
    await expect(input).toHaveValue(field.value);

    await page.emulateMedia({ forcedColors: "active" });
    await expect(display).toBeHidden();
    await expect(input).toHaveCSS("opacity", "1");

    await page.emulateMedia({ forcedColors: "none" });
    await page.locator("body").evaluate((element) => element.classList.remove("is-mobile"));
    await expect(display).toBeVisible();
    await expect(input).toHaveCSS("opacity", "1");
  });
}
