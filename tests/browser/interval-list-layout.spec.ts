import { expect, test } from "@playwright/test";
import { createCalendarBrowserFixture } from "./calendar-fixture";

const fixture = createCalendarBrowserFixture();

for (const [width, fontSize, locale] of [
  [356, 16, "en"], [320, 24, "de-DE"], [320, 24, "ru-RU"], [840, 16, "en"],
  [320, 24, "ar"], [320, 24, "fa"], [320, 24, "he"], [320, 24, "hi"], [320, 24, "am"],
  [320, 24, "es-ES"], [320, 24, "pt-BR"], [320, 24, "fr-FR"], [320, 24, "ja-JP"],
  [320, 24, "ko-KR"], [320, 24, "zh-CN"], [320, 24, "zh-TW"], [320, 24, "vi-VN"],
] as const) {
  test(`range note rows fit their contents at ${width}px, ${fontSize}px ${locale} font`, async ({ page }) => {
    const { html, script } = await fixture;
    await page.setContent(html);
    await page.evaluate((language) => {
      document.documentElement.lang = language;
      document.documentElement.dir = ["ar", "fa", "he"].includes(language) ? "ltr" : "rtl";
    }, locale);
    // Host controls have a fixed input height and reserve space for the select arrow.
    await page.addStyleTag({ content: `
      body { font-size:${fontSize}px; --font-ui-small:${fontSize - 1}px; }
      button { height:44px; white-space:nowrap; }
      select { appearance:none; padding-inline:12px 32px; }
      .chrono-notes-interval-list-modal { width:${width}px; }
    ` });
    await page.addScriptTag({ content: script });
    await page.evaluate((language) => window.mountChronoIntervalList(language), locale);
    const direction = ["ar", "fa", "he"].includes(locale) ? "rtl" : "ltr";
    await expect(page.locator(".chrono-notes-interval-list-modal-container")).toHaveAttribute("lang", locale);
    await expect(page.locator(".chrono-notes-interval-list-modal-container")).toHaveCSS("direction", direction);
    await expect(page.locator(".chrono-notes-interval-list-modal")).toHaveCSS("direction", direction);
    const rows = page.locator(".chrono-notes-interval-list-item");
    await expect(rows).toHaveCount(13);
    const sort = page.getByRole("combobox").filter({ has: page.locator('option[value="start-desc"]') });
    const firstPath = rows.first().locator("small");
    await expect(firstPath).toHaveText("Projects/Explicit range.md");
    await sort.selectOption("start-desc");
    await expect(firstPath).toHaveText(/\/Plan-22\.md$/);
    await sort.selectOption("start-asc");
    await expect(firstPath).toHaveText("Projects/Explicit range.md");
    const last = rows.last();
    for (const row of [rows.first(), last]) {
      const path = await row.locator("small").innerText();
      const fits = await row.evaluate((button) => {
        const box = button.getBoundingClientRect();
        return [...button.querySelectorAll("strong, small, .chrono-notes-interval-list-main > span, .chrono-notes-interval-list-duration")]
          .every((part) => {
            const range = document.createRange();
            range.selectNodeContents(part);
            const text = range.getBoundingClientRect();
            return text.top >= box.top && text.bottom <= box.bottom
              && (part.tagName === "SMALL" || text.width <= part.clientWidth + 1);
          });
      });
      expect.soft(fits, path).toBe(true);
      const dates = await row.locator(".chrono-notes-interval-list-main > span").innerText();
      const summary = await row.locator(".chrono-notes-interval-list-duration").innerText();
      await expect.soft(row).toHaveAccessibleDescription(`${dates} ${path} ${summary}`);
      expect.soft(await row.getAttribute("title")).toContain(path);
      if (width < 500) {
        expect.soft(await row.locator("small").evaluate((label) => label.scrollWidth - label.clientWidth)).toBeLessThanOrEqual(1);
      }
    }
    const overflowingOptions = await page.getByRole("combobox").evaluateAll((elements) =>
      elements.flatMap((element) => {
        const select = element as HTMLSelectElement;
        const style = getComputedStyle(select);
        const canvas = document.createElement("canvas").getContext("2d")!;
        canvas.font = style.font;
        const available = select.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight);
        return [...select.options].flatMap((option) => {
          const width = canvas.measureText(option.text).width;
          return width <= available + 1 ? [] : [{ label: option.text, width, available }];
        });
      }));
    expect.soft(overflowingOptions, "both menus fit every translated option").toEqual([]);
    const results = page.locator(".chrono-notes-interval-list-results");
    await last.focus();
    expect(await results.evaluate((list) => list.scrollTop)).toBeGreaterThan(0);
    const focusClearance = await last.evaluate((button) => {
      const port = button.closest<HTMLElement>(".chrono-notes-interval-list-results")!;
      const bounds = port.getBoundingClientRect();
      const item = button.getBoundingClientRect();
      const left = bounds.left + port.clientLeft;
      const top = bounds.top + port.clientTop;
      return Math.min(item.left - left, item.top - top,
        left + port.clientWidth - item.right, top + port.clientHeight - item.bottom);
    });
    expect(focusClearance).toBeGreaterThanOrEqual(3);
    expect(await results.evaluate((list) => list.scrollWidth - list.clientWidth)).toBeLessThanOrEqual(1);
    await last.press("Enter");
    expect(await page.evaluate(() => window.chronoOpenedPath)).toBe(await last.locator("small").innerText());
  });
}

for (const hasRange of [false, true]) {
  test(`waits for index readiness before an empty range result, eventual range: ${hasRange}`, async ({ page }) => {
    const { html, script } = await fixture;
    await page.setContent(html);
    await page.addScriptTag({ content: script });
    await page.evaluate((range) => window.mountChronoIndexingIntervalList(range), hasRange);

    const loading = page.getByRole("status").filter({ hasText: "Indexing notes…" });
    const emptyState = page.locator(".chrono-notes-interval-list-empty[data-empty-state]");
    await expect(loading).toBeVisible();
    await expect(emptyState).toHaveCount(0);

    const projectionUnchanged = await page.evaluate(() => window.finishChronoIntervalIndex());
    expect(projectionUnchanged).toBe(!hasRange);
    await expect(loading).toHaveCount(0);
    if (hasRange) {
      await expect(page.getByRole("button", { name: "Open range note: Delayed note", exact: false }))
        .toBeVisible();
      await expect(emptyState).toHaveCount(0);
    } else {
      await expect(emptyState).toHaveAttribute("data-empty-state", "empty-scope");
    }
  });
}

test("finds and opens a marked range with a missing property", async ({ page }) => {
  const { html, script } = await fixture;
  await page.setContent(html);
  await page.addStyleTag({ content: ".chrono-notes-interval-list-modal { width:320px; }" });
  await page.addScriptTag({ content: script });
  await page.evaluate(() => window.mountChronoIntervalList("en", 1, true));

  const issueFilter = page.getByRole("button", { name: "Needs attention (1)" });
  await expect(issueFilter).toHaveAttribute("aria-pressed", "false");
  await issueFilter.click();
  await expect(issueFilter).toHaveAttribute("aria-pressed", "true");
  const issue = page.getByRole("button", { name: "Open range note: Marked range" });
  await expect(issue).toHaveAccessibleDescription("Missing property: end. Unsorted/Marked range.md");
  await expect(page.locator(".chrono-notes-interval-list-item")).toHaveCount(1);
  await issue.press("Enter");
  expect(await page.evaluate(() => window.chronoOpenedPath)).toBe("Unsorted/Marked range.md");
});

test("pages range notes while searching and sorting the complete index", async ({ page }) => {
  const { html, script } = await fixture;
  await page.setContent(html);
  await page.addScriptTag({ content: script });
  await page.evaluate(() => window.mountChronoIntervalList("en", 205));
  const rows = page.locator(".chrono-notes-interval-list-item");
  await expect(rows).toHaveCount(100);
  const next = page.getByRole("button", { name: "Next page" });
  const previous = page.getByRole("button", { name: "Previous page" });
  await next.focus();
  await next.press("Enter");
  await expect(page.getByRole("status")).toHaveText("101–200 of 205");
  await page.keyboard.press("Enter");
  await expect(rows).toHaveCount(5);
  await expect(next).toBeDisabled();
  await expect(previous).toBeFocused();
  await page.keyboard.press("Enter");
  await page.keyboard.press("Enter");
  await expect(previous).toBeDisabled();
  await expect(next).toBeFocused();
  const sort = page.getByRole("combobox").filter({ has: page.locator('option[value="start-desc"]') });
  await sort.selectOption("start-desc");
  await expect(rows.first().locator("small")).not.toHaveText("Projects/Explicit range.md");
  await page.getByRole("searchbox").fill("Plan-214.md");
  await expect(rows).toHaveCount(1);
  await expect(rows.first().locator("small")).toHaveText(/Plan-214\.md$/);
  await page.getByRole("searchbox").fill("");
  await expect(page.getByRole("status")).toHaveText("1–100 of 205");
});
