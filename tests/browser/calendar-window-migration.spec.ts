import { expect, test } from "@playwright/test";
import { createCalendarBrowserFixture } from "./calendar-fixture";

test("a mounted view keeps its week and binds its picker to each new window", async ({ page }) => {
  const fixture = await createCalendarBrowserFixture();
  await page.setContent(fixture.html);
  await page.addScriptTag({ content: fixture.script });
  await page.evaluate(() => window.mountMovableChronoView());
  await page.getByRole("button", { name: "Week", exact: true }).click();
  const originalWeek = await page.getByRole("button", { name: /^Choose a week:/ }).textContent();
  const opened = page.waitForEvent("popup");
  const host = await page.evaluateHandle(() => window.open("about:blank")!);
  const popup = await opened;
  await popup.setContent(fixture.html);
  await page.evaluate((target) => window.moveChronoViewTo(target, false), host);
  const trigger = popup.getByRole("button", { name: /^Choose a week:/ });
  await expect(trigger).toHaveText(originalWeek!);
  await trigger.click();
  const picker = popup.getByRole("dialog");
  await expect(picker).toBeVisible();
  // Obsidian reports the moved element on its insertion animation.
  await page.evaluate(() => window.finishChronoViewMigration());
  await expect(picker.locator('[data-selected="true"]')).toBeFocused();
  await page.evaluate(() => document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" })));
  await expect(picker).toBeVisible();
  await popup.keyboard.press("Escape");
  await expect(picker).toBeHidden();
  await expect(trigger).toBeFocused();
  await page.evaluate(() => window.moveChronoViewTo(window));
  await popup.close();
  const returned = page.getByRole("button", { name: /^Choose a week:/ });
  await expect(returned).toHaveText(originalWeek!);
  await returned.click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toBeHidden();
  await expect(returned).toBeFocused();
});
