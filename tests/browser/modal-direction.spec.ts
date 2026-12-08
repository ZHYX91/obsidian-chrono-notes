import { fileURLToPath } from "node:url";
import { build } from "esbuild";
import { expect, test } from "@playwright/test";
import type { ModalKind } from "./modal-entry";

let script: string;
test.beforeAll(async () => {
  const bundled = await build({
    entryPoints: [fileURLToPath(new URL("./modal-entry.ts", import.meta.url))],
    bundle: true, write: false, format: "iife", platform: "browser",
    alias: { obsidian: fileURLToPath(new URL("./obsidian-host.ts", import.meta.url)) },
  });
  script = bundled.outputFiles[0]!.text;
});

const kinds: readonly ModalKind[] = ["guide", "periodic", "interval", "range", "ics", "jump", "setup"];
for (const locale of ["ar", "fa", "he", "en"] as const) {
  for (const kind of kinds) {
    test(`${kind} dialog follows ${locale} rather than the opposite host direction`, async ({ page }, testInfo) => {
      const direction = locale === "en" ? "ltr" : "rtl";
      await page.setContent(`<html dir="${direction === "ltr" ? "rtl" : "ltr"}"><head><style>
        body { font: 16px Arial,sans-serif; background:#f5f4f9; color:#222; }
        .audit-modal { width:320px; margin:20px; padding:18px; border:1px solid #ccc; background:white; }
        .audit-modal-title { font-weight:bold; margin-bottom:16px; }
        .setting-item { display:flex; flex-wrap:wrap; justify-content:space-between; gap:8px; padding:10px 0; }
        .setting-item-description { font-size:13px; color:#666; }
        .setting-item-control { display:flex; gap:8px; } input { max-width:100%; }
        button { padding:6px 10px; } .mod-cta { background:#7155d8; color:white; }
        code { overflow-wrap:anywhere; }
      </style></head><body></body></html>`);
      await page.addScriptTag({ content: script });
      await page.evaluate(({ kind, locale }) => window.mountChronoModal(kind, locale), { kind, locale });
      const dialog = page.getByRole("dialog");
      await expect(dialog).toBeVisible();
      await expect(dialog.locator(".audit-modal-title")).not.toHaveText("");
      if (locale === "ar" && (kind === "guide" || kind === "periodic" || kind === "setup")) {
        await dialog.screenshot({ path: testInfo.outputPath(`${kind}-${locale}.png`) });
      }
      await expect(dialog).toHaveAttribute("lang", locale);
      await expect(dialog).toHaveCSS("direction", direction);
      await expect(dialog.locator(".audit-modal-title")).toHaveCSS("direction", direction);
      await expect(dialog.locator(".audit-modal-content")).toHaveCSS("direction", direction);
      if (kind === "jump") {
        await dialog.getByRole("textbox").fill("2026-12-09");
        await dialog.getByRole("textbox").press("Enter");
        await expect(dialog).toHaveCount(0);
        expect(await page.evaluate(() => window.chronoModalOutcome)).toEqual({ year: 2026, month: 12, day: 9 });
      } else if (kind === "periodic" || kind === "interval") {
        await dialog.getByRole("checkbox").check();
        await dialog.getByRole("button").first().click();
        await expect(dialog).toHaveCount(0);
        expect(await page.evaluate(() => window.chronoModalOutcome)).toEqual({ confirmed: false, suppressFutureConfirmation: false });
      } else if (kind === "range") {
        await dialog.getByRole("textbox").first().fill("2026-12-07");
        await dialog.getByRole("button").last().click();
        await expect(dialog).toHaveCount(0);
        expect(await page.evaluate(() => window.chronoModalOutcome)).toEqual({
          start: { year: 2026, month: 12, day: 7 }, end: { year: 2026, month: 12, day: 9 },
        });
      } else if (kind === "setup") {
        await dialog.getByRole("button").last().click();
        await expect(dialog).toHaveCount(0);
        expect(await page.evaluate(() => window.chronoModalOutcome)).toEqual({ pattern: "[Daily]/YYYY-MM-DD", path: "Daily/2026-12-08.md" });
      }
    });
  }
}
