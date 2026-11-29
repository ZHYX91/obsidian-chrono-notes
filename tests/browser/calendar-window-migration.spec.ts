import { expect, test } from "@playwright/test";
import { createCalendarBrowserFixture } from "./calendar-fixture";

test("a mounted view keeps its week and binds its picker to each new window", async ({ page }) => {
  const fixture = await createCalendarBrowserFixture();
  await page.setContent(fixture.html);
  await page.addScriptTag({ content: fixture.script });
  await page.evaluate(() => window.mountMovableChronoView());
  await page.evaluate(() => {
    document.body.dataset.workspaceEscapes = "0";
    window.addEventListener("keydown", (event) => {
      if (event.key !== "Escape" || event.defaultPrevented) return;
      const count = Number(document.body.dataset.workspaceEscapes);
      document.body.dataset.workspaceEscapes = String(count + 1);
    });
  });
  await page.getByRole("button", { name: "Week", exact: true }).click();
  const originalWeek = await page.getByRole("button", { name: /^Choose a week:/ }).textContent();
  const opened = page.waitForEvent("popup");
  const host = await page.evaluateHandle(() => window.open("about:blank")!);
  const popup = await opened;
  await popup.setContent(fixture.html);
  await popup.evaluate(() => {
    // Obsidian relays pop-out keys at window capture, before its dialog can
    // see the original event lower in the document.
    window.addEventListener("keydown", (event) => {
      const forwarded = new KeyboardEvent(event.type, event);
      Object.defineProperty(forwarded, "target", { value: event.target });
      forwarded.stopPropagation = () => {
        Event.prototype.stopPropagation.call(forwarded);
        event.stopPropagation();
      };
      if (!window.opener.dispatchEvent(forwarded)) event.preventDefault();
    }, { capture: true });
  });
  await page.evaluate((target) => window.moveChronoViewTo(target, false), host);
  const trigger = popup.getByRole("button", { name: /^Choose a week:/ });
  await expect(trigger).toHaveText(originalWeek!);
  await trigger.click();
  const picker = popup.getByRole("dialog");
  await expect(picker).toBeVisible();
  // Obsidian reports the moved element on its insertion animation.
  await page.evaluate(() => window.finishChronoViewMigration());
  await expect(picker.locator('[data-selected="true"]')).toBeFocused();
  await page.evaluate(() => document.body.dispatchEvent(new KeyboardEvent("keydown", {
    key: "Escape", bubbles: true, cancelable: true,
  })));
  await expect(picker).toBeVisible();
  await expect(page.locator("body")).toHaveAttribute("data-workspace-escapes", "1");
  await popup.keyboard.press("Escape");
  await expect(picker).toBeHidden();
  await expect(trigger).toBeFocused();
  await expect(page.locator("body")).toHaveAttribute("data-workspace-escapes", "1");
  await popup.keyboard.press("Enter");
  await expect(picker.locator('[data-selected="true"]')).toBeFocused();
  await popup.keyboard.press("Escape");
  await expect(picker).toBeHidden();
  await expect(trigger).toBeFocused();
  await expect(page.locator("body")).toHaveAttribute("data-workspace-escapes", "1");
  await popup.keyboard.press("Escape");
  await expect(page.locator("body")).toHaveAttribute("data-workspace-escapes", "2");
  await popup.keyboard.press("Enter");
  await expect(picker).toBeVisible();
  await page.evaluate(() => window.moveChronoViewTo(window));
  await page.bringToFront();
  const returned = page.getByRole("button", { name: /^Choose a week:/ });
  await expect(returned).toHaveText(originalWeek!);
  await expect(page.getByRole("dialog").locator('[data-selected="true"]')).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toBeHidden();
  await expect(returned).toBeFocused();
  await expect(page.locator("body")).toHaveAttribute("data-workspace-escapes", "2");
  await popup.close();
});
