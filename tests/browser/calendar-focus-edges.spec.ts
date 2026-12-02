import { expect, test, type Locator, type Page } from "@playwright/test";
import { createCalendarBrowserFixture } from "./calendar-fixture";
import type {} from "./calendar-entry";

let fixture: Awaited<ReturnType<typeof createCalendarBrowserFixture>>;
test.beforeAll(async () => { fixture = await createCalendarBrowserFixture(); });

async function mountCalendar(page: Page, locale: "en" | "ar", width: number) {
  await page.setContent(fixture.html);
  await page.addStyleTag({ content: "#calendar-fixture { height: 420px; padding: 0; border: 0; }" });
  await page.addScriptTag({ content: fixture.script });
  await page.evaluate(({ locale, width }) => window.mountChronoCalendar(locale, width), { locale, width });
}

async function expectFrameInsideScrollport(button: Locator, scrollport: string, extent: number) {
  await expect(button).toBeFocused();
  const clearance = await button.evaluate((element, selector) => {
    const port = element.closest<HTMLElement>(selector)!;
    const rect = port.getBoundingClientRect();
    const cell = element.getBoundingClientRect();
    const left = rect.left + port.clientLeft;
    const top = rect.top + port.clientTop;
    return Math.min(cell.left - left, cell.top - top,
      left + port.clientWidth - cell.right, top + port.clientHeight - cell.bottom);
  }, scrollport);
  expect(clearance).toBeGreaterThanOrEqual(extent - 0.5);
}

// Sample the straight part of each edge in the rendered page, including ancestor clipping.
async function expectPaintedFrame(page: Page, button: Locator, distance: number) {
  const box = await button.boundingBox();
  if (box === null) throw new Error("Button has no visible bounds");
  const image = (await page.screenshot({ scale: "css" })).toString("base64");
  const accent = await button.evaluate((element) => getComputedStyle(element).getPropertyValue("--interactive-accent"));
  const result = await page.evaluate(async ({ image, box, distance, accent }) => {
    const bitmap = new Image();
    bitmap.src = "data:image/png;base64," + image;
    await bitmap.decode();
    const canvas = document.createElement("canvas");
    canvas.width = bitmap.width;
    canvas.height = bitmap.height;
    const ctx = canvas.getContext("2d")!;
    ctx.drawImage(bitmap, 0, 0);
    const middleX = box.x + box.width / 2;
    const middleY = box.y + box.height / 2;
    const points = [[box.x - distance, middleY], [box.x + box.width + distance, middleY],
      [middleX, box.y - distance], [middleX, box.y + box.height + distance]] as const;
    const pixel = (x: number, y: number) => Array.from(ctx.getImageData(Math.floor(x), Math.floor(y), 1, 1).data);
    const colors = points.map(([x, y]) => pixel(x, y));
    ctx.fillStyle = accent;
    ctx.fillRect(0, 0, 1, 1);
    return { colors, expected: pixel(0, 0) };
  }, { image, box, distance, accent });
  for (const [index, color] of result.colors.entries()) {
    expect(color, ["left", "right", "top", "bottom"][index]).toEqual(result.expected);
  }
}

for (const [locale, width, columns] of [["en", 520, 5], ["ar", 252, 2]] as const) {
  test(`century selection and keyboard frames survive scrolling in ${locale}`, async ({ page }) => {
    await mountCalendar(page, locale, width);
    await page.locator(".chrono-notes-view-mode button").last().click();
    const port = ".chrono-notes-long-period";
    const list = page.locator(port);
    const decade = list.locator('[data-period-kind="decade"]').first();
    await list.evaluate((element) => { element.scrollTop = 0; });
    await decade.click();
    await expect(decade).toHaveAttribute("aria-pressed", "true");
    await expectPaintedFrame(page, decade, 1);
    await decade.press("Home");
    await expect(decade).toHaveCSS("outline-offset", "3px");
    await expectFrameInsideScrollport(decade, port, 5);
    await expectPaintedFrame(page, decade, 4);
    await decade.press("ArrowDown");
    await expect(list.locator('[data-period-kind="decade"][data-period-year="2010"]')).toBeFocused();
    await expect(decade).toHaveAttribute("aria-pressed", "true");
    for (let year = 2020; year <= 2050; year += 10) await page.keyboard.press("ArrowDown");
    const nextDecade = list.locator('[data-period-kind="decade"][data-period-year="2060"]');
    // The next button is fully visible, but its outer frame still needs scrolling into view.
    await nextDecade.evaluate((button) => {
      const scroller = button.closest<HTMLElement>(".chrono-notes-long-period")!;
      const bottom = scroller.getBoundingClientRect().top + scroller.clientTop + scroller.clientHeight;
      scroller.scrollTop += button.getBoundingClientRect().bottom - (bottom - 1);
    });
    await page.keyboard.press("ArrowDown");
    await expectFrameInsideScrollport(nextDecade, port, 5);
    await page.keyboard.press("End");
    const lastYear = list.locator('[data-period-kind="year"]').last();
    await expectFrameInsideScrollport(lastYear, port, 5);
    expect(await list.evaluate((element) => element.scrollTop)).toBeGreaterThan(0);
    const firstYear = list.locator('[data-period-kind="year"]').first();
    await page.keyboard.press("Home");
    await page.keyboard.press(locale === "ar" ? "ArrowLeft" : "ArrowRight");
    await expect(firstYear).toBeFocused();
    await firstYear.press("ArrowDown");
    await expect(list.locator(`[data-period-kind="year"][data-period-year="${2001 + columns}"]`)).toBeFocused();
    await expect(decade).toHaveAttribute("aria-pressed", "true");
  });
}

test("view buttons paint their own focus frame before and after wrapping", async ({ page }) => {
  await mountCalendar(page, "en", 520);
  const group = page.locator(".chrono-notes-view-mode");
  const buttons = group.getByRole("button");
  await buttons.first().click();
  await page.keyboard.press("Tab");
  await page.keyboard.press("Shift+Tab");
  await expect(buttons.first()).toBeFocused();
  await expectPaintedFrame(page, buttons.first(), 2);
  await group.evaluate((element) => { element.style.maxWidth = "130px"; });
  for (let index = 1; index < await buttons.count(); index++) await page.keyboard.press("Tab");
  await expect(buttons.last()).toBeFocused();
  expect((await buttons.last().boundingBox())!.y).toBeGreaterThan((await buttons.first().boundingBox())!.y);
  await expectPaintedFrame(page, buttons.last(), 2);
});

for (const locale of ["en", "ar"] as const) {
  test(`month picker keeps one keyboard stop and follows ${locale} reading order`, async ({ page }) => {
    await mountCalendar(page, locale, 520);
    const trigger = page.locator(".chrono-notes-calendar-picker-trigger.is-month");
    await trigger.click();
    const grid = page.locator(".chrono-notes-month-picker-grid");
    const buttons = grid.getByRole("button");
    await expect(grid.locator('[tabindex="0"]')).toHaveCount(1);
    await expect(buttons.nth(13)).toBeFocused(); // Q4, October, November, December
    await page.keyboard.press(locale === "en" ? "ArrowRight" : "ArrowLeft");
    await expect(buttons.nth(14)).toBeFocused();
    await page.keyboard.press("Alt+Enter");
    await expect(buttons.nth(14)).toBeFocused();
    await expect(buttons.nth(13)).toHaveAttribute("aria-pressed", "true");
    await page.keyboard.press("ArrowUp");
    await expect(buttons.nth(10)).toBeFocused();
    await page.keyboard.press("Home");
    await expect(buttons.first()).toBeFocused();
    await page.keyboard.press("End");
    await expect(buttons.last()).toBeFocused();
    await buttons.last().click({ button: "right", modifiers: ["Control"] });
    await expect(grid).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(trigger).toBeFocused();
  });
}

test("selecting a year retains the browsed month when switching to Week", async ({ page }) => {
  await mountCalendar(page, "en", 520);
  const next = page.getByRole("button", { name: "Next month", exact: true });
  await next.click();
  await next.click();
  await page.getByRole("button", { name: "Choose a year: 2026" }).click();
  await page.getByRole("button", { name: "Select 2027", exact: true }).click();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("button", { name: "Choose a month: Dec" })).toBeVisible();
  await page.locator(".chrono-notes-view-mode").getByRole("button", { name: "Week", exact: true }).click();
  await expect(page.locator('.chrono-notes-week-day[aria-pressed="true"]')).toHaveAttribute("aria-labelledby", /2027-12-01/);
});

test("a pointer can close the open picker or switch directly to its neighbour", async ({ page }) => {
  await mountCalendar(page, "en", 520);
  const year = page.locator(".chrono-notes-calendar-picker-trigger").first();
  const month = page.getByRole("button", { name: /^Choose a month: / });
  const picker = page.getByRole("dialog");

  await year.click();
  await expect(picker.locator('[data-selected="true"]')).toBeFocused();
  await year.click();
  await expect(picker).toHaveCount(0);
  await expect(year).toBeFocused();

  await year.click();
  await month.click();
  await expect(year).toHaveAttribute("aria-expanded", "false");
  await expect(month).toHaveAttribute("aria-expanded", "true");
  await expect(picker.locator('[data-selected="true"]')).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(picker).toHaveCount(0);
  await expect(month).toBeFocused();
});

test("week picker scrolls the full keyboard frame into view at both ends", async ({ page }) => {
  await mountCalendar(page, "en", 520);
  await page.locator(".chrono-notes-view-mode").getByRole("button", { name: "Week", exact: true }).click();
  const trigger = page.getByRole("button", { name: /^Choose a week:/ });
  await trigger.click();
  const port = ".chrono-notes-week-picker-grid";
  const weeks = page.locator(port).getByRole("button");
  await page.keyboard.press("Home");
  await expectFrameInsideScrollport(weeks.first(), port, 3);
  await page.keyboard.press("End");
  await expectFrameInsideScrollport(weeks.last(), port, 3);
  await expectPaintedFrame(page, weeks.last(), 2);
  await page.keyboard.press("Escape");
  await expect(trigger).toBeFocused();
});

test("week picker leaves modified arrows and digits to Obsidian", async ({ page }) => {
  await mountCalendar(page, "en", 520);
  await page.locator(".chrono-notes-view-mode").getByRole("button", { name: "Week", exact: true }).click();
  await page.getByRole("button", { name: /^Choose a week:/ }).click();
  const selected = page.locator(".chrono-notes-week-picker-grid [data-selected=true]");
  await expect(selected).toBeFocused();
  for (const key of ["ArrowRight", "2"]) {
    expect(await selected.evaluate((button, key) => button.dispatchEvent(new KeyboardEvent("keydown", {
      key,
      altKey: true,
      bubbles: true,
      cancelable: true,
    })), key)).toBe(true);
    await expect(selected).toBeFocused();
  }
  await selected.press("Home");
  await expect(page.locator(".chrono-notes-week-picker-grid").getByRole("button").first()).toBeFocused();
});

test("modified Enter leaves Week dates available to the host without opening a note", async ({ page }) => {
  await mountCalendar(page, "en", 520);
  await page.locator(".chrono-notes-view-mode").getByRole("button", { name: "Week", exact: true }).click();
  const day = page.locator('.chrono-notes-week-day[aria-pressed="true"]');
  await day.focus();
  for (const shortcut of ["Control+Enter", "Meta+Enter", "Alt+Enter"]) {
    await page.keyboard.press(shortcut);
    expect(await page.evaluate(() => window.chronoCalendarOpenTargets), shortcut).toEqual([]);
  }

  await page.keyboard.press("Enter");
  await day.click({ modifiers: ["Control"] });
  expect(await page.evaluate(() => window.chronoCalendarOpenTargets)).toEqual(["daily:default", "daily:tab"]);
});

test("modified Enter leaves the Week picker open without selecting a week", async ({ page }) => {
  await mountCalendar(page, "en", 520);
  await page.locator(".chrono-notes-view-mode").getByRole("button", { name: "Week", exact: true }).click();
  await page.getByRole("button", { name: /^Choose a week:/ }).click();
  const picker = page.getByRole("dialog");
  await expect(picker.locator("[data-selected=true]")).toBeFocused();

  await page.keyboard.press("Control+Enter");
  await expect(picker).toBeVisible();
  await page.keyboard.press("Enter");
  await expect(picker).toHaveCount(0);
});

test("forced colors distinguish selection from focus after keyboard navigation", async ({ page }) => {
  await page.emulateMedia({ forcedColors: "active" });
  await mountCalendar(page, "en", 520);
  const modes = page.locator(".chrono-notes-view-mode");
  await modes.getByRole("button", { name: "Century" }).click();
  const decades = page.locator('[data-period-kind="decade"]');
  await decades.first().click();
  await decades.first().press("Home");
  await expect(decades.first()).toHaveCSS("outline-style", "double");
  await expectFrameInsideScrollport(decades.first(), ".chrono-notes-long-period", 6);
  await page.keyboard.press("ArrowDown");
  await expect(decades.first()).toHaveAttribute("aria-pressed", "true");
  await expect(decades.first()).toHaveCSS("outline-width", "2px");
  await expect(decades.nth(1)).toBeFocused();
  await expect(decades.nth(1)).toHaveCSS("outline-offset", "3px");
  await modes.getByRole("button", { name: "Week", exact: true }).click();
  await page.getByRole("button", { name: /^Choose a week:/ }).click();
  const selected = page.locator(".chrono-notes-week-picker-grid button.is-selected");
  await page.keyboard.press("Home");
  await expect(selected).toHaveAttribute("aria-pressed", "true");
  expect(await selected.evaluate((button) => getComputedStyle(button, "::after").borderTopStyle)).toBe("solid");
});

test("leaving the picker in an existing popout keeps focus on the destination", async ({ page }) => {
  await page.setContent(fixture.html);
  await page.addScriptTag({ content: fixture.script });
  const opened = page.waitForEvent("popup");
  const host = await page.evaluateHandle(() => window.open("about:blank")!);
  const popout = await opened;
  await popout.setContent(fixture.html);
  await page.evaluate((host) => window.mountChronoCalendar("en", 520, { ownerDocument: host.document }), host);
  await popout.getByRole("button", { name: "Week", exact: true }).click();
  const trigger = popout.getByRole("button", { name: /^Choose a week:/ });
  const picker = popout.getByRole("dialog");
  await trigger.click();
  await expect(picker.locator("[data-selected=true]")).toBeFocused();
  await popout.keyboard.press("Tab");
  await expect(picker).toHaveCount(0);
  await expect(popout.getByRole("button", { name: "Next week", exact: true })).toBeFocused();
  await trigger.click();
  await popout.keyboard.press("Escape");
  await expect(picker).toHaveCount(0);
  await expect(trigger).toBeFocused();
});

test("typing Arabic digits focuses the requested week without selecting it", async ({ page }) => {
  await mountCalendar(page, "ar", 320);
  await page.getByRole("button", { name: "الأسبوع", exact: true }).click();
  const trigger = page.getByRole("button", { name: /^اختر أسبوعًا/ });
  await expect(trigger).toHaveAttribute("aria-haspopup", "dialog");
  await trigger.click();
  const weeks = page.locator(".chrono-notes-week-picker-grid button");
  const selected = page.locator(".chrono-notes-week-picker-grid [aria-pressed=true]");
  await expect(selected).toHaveCount(1);
  const original = await selected.getAttribute("data-week-index");
  await selected.dispatchEvent("keydown", { key: "٣" });
  await expect(weeks.nth(2)).toBeFocused();
  await weeks.nth(2).dispatchEvent("keydown", { key: "٠" });
  await expect(weeks.nth(29)).toBeFocused();
  expect(await selected.getAttribute("data-week-index")).toBe(original);
});
