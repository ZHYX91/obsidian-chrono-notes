import { expect, test } from "@playwright/test";

import { createCalendarBrowserFixture } from "./calendar-fixture";
import type {} from "./calendar-entry";

test("holiday marker and footer are readable in both default host palettes", async ({ page }) => {
  const fixture = await createCalendarBrowserFixture();
  await page.setContent(fixture.html);
  await page.addScriptTag({ content: fixture.script });
  await page.evaluate(() => window.mountChronoCalendar("en", 400, {
    navigationDate: { year: 2026, month: 10, day: 1 },
    configure: (settings) => { settings.holidayRegions = ["cn"]; },
  }));
  const day = page.getByRole("gridcell", { name: /^2026-10-02, Mainland China/ });
  await expect(day).toContainText("National Day");
  const labels = day.locator(".chrono-notes-regional-marker, .chrono-notes-holiday-footer");
  await expect(labels).toHaveCount(2);
  for (const theme of ["light", "dark"]) {
    const ratios = await labels.evaluateAll((labels, theme) => {
      const light = theme === "light";
      const root = document.documentElement.style;
      root.setProperty("--text-normal", light ? "#222222" : "#dadada");
      root.setProperty("--text-success", light ? "#08b94e" : "#44cf6e");
      root.setProperty("--background-primary", light ? "#ffffff" : "#1e1e1e");
      document.body.style.background = "var(--background-primary)";
      const canvas = document.createElement("canvas").getContext("2d")!;
      const luminance = (color: string) => {
        canvas.fillStyle = color;
        canvas.fillRect(0, 0, 1, 1);
        const [r, g, b] = Array.from(canvas.getImageData(0, 0, 1, 1).data, (byte) => {
          const channel = byte / 255;
          return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
        });
        return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
      };
      return labels.map((el) => {
        let surface: Element | null = el;
        while (surface && getComputedStyle(surface).backgroundColor === "rgba(0, 0, 0, 0)") {
          surface = surface.parentElement;
        }
        if (!surface) throw new Error("The holiday label has no painted background");
        const fg = luminance(getComputedStyle(el).color);
        const bg = luminance(getComputedStyle(surface).backgroundColor);
        return (Math.max(fg, bg) + 0.05) / (Math.min(fg, bg) + 0.05);
      });
    }, theme);
    for (const ratio of ratios) expect(ratio).toBeGreaterThanOrEqual(4.5);
  }
});
