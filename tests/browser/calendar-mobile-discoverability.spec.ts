import { expect, test } from "@playwright/test";
import { createCalendarBrowserFixture } from "./calendar-fixture";
import type {} from "./calendar-entry";

let fixture: Awaited<ReturnType<typeof createCalendarBrowserFixture>>;
test.beforeAll(async () => { fixture = await createCalendarBrowserFixture(); });
test.use({ timezoneId: "UTC", viewport: { width: 320, height: 900 } });

for (const [locale, todayLabel, nextMonthLabel] of [
  ["en", "Today", "Next month"],
  ["ar", "اليوم", "الشهر التالي"],
] as const) {
  test(`narrow calendar shows a working Today button in ${locale}`, async ({ page }) => {
    await page.clock.setFixedTime(new Date("2026-10-20T12:00:00Z"));
    await page.setContent(fixture.html);
    await page.addStyleTag({ content: "body { margin: 0; } #calendar-fixture { padding: 0; border: 0; }" });
    await page.addScriptTag({ content: fixture.script });
    await page.evaluate((locale) => window.mountChronoCalendar(locale, 320, {
      navigationDate: { year: 2026, month: 9, day: 17 },
    }), locale);

    const selection = page.getByRole("gridcell", { selected: true });
    await expect(selection).toBeVisible();
    await expect(selection).not.toHaveAttribute("aria-current", "date");
    const today = page.getByRole("button", { name: todayLabel, exact: true });
    await expect(today).toBeVisible();
    await expect(today).toBeInViewport({ ratio: 1 });
    await expect(today).toHaveText(todayLabel);
    const labelBounds = await today.evaluate((button) => {
      const range = button.ownerDocument.createRange();
      range.selectNodeContents(button);
      const { width, height } = range.getBoundingClientRect();
      return { width, height };
    });
    expect(labelBounds.width).toBeGreaterThan(0);
    expect(labelBounds.height).toBeGreaterThan(0);
    await page.getByRole("button", { name: nextMonthLabel, exact: true }).focus();
    await page.keyboard.press("Tab");
    await expect(today).toBeFocused();
    await today.click();
    await expect(selection).toHaveAttribute("aria-current", "date");
    await expect(today).toBeFocused();
  });
}
