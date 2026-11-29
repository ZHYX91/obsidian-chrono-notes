import { cp, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { afterEach, beforeEach, describe, expect, it } from "vitest";

// @ts-expect-error The README checker is an executable JavaScript module.
import { checkReadmeI18n } from "../../scripts/check-readme-i18n.mjs";

import { getPluginCommandMessages } from "../../src/app/plugin-presentation";
import { formatPeriodicNotePath, parsePeriodicNotePath } from "../../src/core/periodic/periodic-note-path";
import { createDefaultSettings } from "../../src/shared/settings";
import { createTranslator } from "../../src/shared/i18n";
import { PLUGIN_LANGUAGE_OPTIONS } from "../../src/shared/plugin-languages";

const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const temporaryDirectories: string[] = [];
let fixtureRoot = "";

beforeEach(async () => {
  fixtureRoot = await mkdtemp(path.join(tmpdir(), "chrono-notes-readme-"));
  temporaryDirectories.push(fixtureRoot);
  await Promise.all([
    cp(path.join(projectRoot, "CHANGELOG.md"), path.join(fixtureRoot, "CHANGELOG.md")),
    cp(path.join(projectRoot, "CONTRIBUTING.md"), path.join(fixtureRoot, "CONTRIBUTING.md")),
    cp(path.join(projectRoot, "README.md"), path.join(fixtureRoot, "README.md")),
    cp(path.join(projectRoot, "SECURITY.md"), path.join(fixtureRoot, "SECURITY.md")),
    cp(path.join(projectRoot, "manifest.json"), path.join(fixtureRoot, "manifest.json")),
    cp(path.join(projectRoot, "LICENSE"), path.join(fixtureRoot, "LICENSE")),
    cp(path.join(projectRoot, "docs"), path.join(fixtureRoot, "docs"), { recursive: true }),
  ]);
});

afterEach(async () => {
  await Promise.all(
    temporaryDirectories.splice(0).map((directory) =>
      rm(directory, { force: true, recursive: true }),
    ),
  );
});

describe("README marketplace link contract", () => {
  it("accepts the synchronized repository READMEs", () => {
    expect(checkReadmeI18n(fixtureRoot)).toEqual([]);
  });

  it("keeps a complete cross-language navigation bar in every README", async () => {
    const files = ["README.md", "docs/i18n/README.zh-CN.md", "docs/i18n/README.zh-TW.md", "docs/i18n/README.ja-JP.md", "docs/i18n/README.ko-KR.md", "docs/i18n/README.de-DE.md", "docs/i18n/README.fr-FR.md", "docs/i18n/README.es-ES.md", "docs/i18n/README.pt-BR.md", "docs/i18n/README.ru-RU.md", "docs/i18n/README.vi-VN.md", "docs/i18n/README.ar.md", "docs/i18n/README.fa.md", "docs/i18n/README.he.md", "docs/i18n/README.am.md", "docs/i18n/README.hi.md"];
    const names = ["English", "简体中文", "繁體中文", "日本語", "한국어", "Deutsch", "Français", "Español", "Português (Brasil)", "Русский", "Tiếng Việt", "العربية", "فارسی", "עברית", "አማርኛ", "हिन्दी"];
    for (const name of files) {
      const content = await readFile(path.join(fixtureRoot, name), "utf8");
      const nav = content.split(/\r?\n/u)[2];
      for (const label of names) expect(nav).toContain(`[${label}](`);
      expect(content).not.toContain("__NAV__");
    }
  });

  it("detects incomplete installation steps and missing screenshots", async () => {
    await replaceInReadme(
      "docs/i18n/README.de-DE.md",
      "### Über Community-Plugins",
      "**Über Community-Plugins**",
    );
    await replaceInReadme(
      "docs/i18n/README.de-DE.md",
      "../assets/chrono-notes-calendar-narrow-en.png",
      "../assets/missing-android-screenshot.png",
    );
    const issues = checkReadmeI18n(fixtureRoot);
    expect(issues).toContain(
      "docs/i18n/README.de-DE.md must include 3 installation and 3 usage subsections",
    );
    expect(issues).toContain(
      "docs/i18n/README.de-DE.md must link screenshot chrono-notes-calendar-narrow-en.png",
    );
  });

  it("requires the ICS recurrence warning in the first-use guidance", async () => {
    await replaceInReadme(
      "README.md",
      "does not expand `RRULE` or `RDATE` recurring events",
      "does not expand recurring events",
    );
    expect(checkReadmeI18n(fixtureRoot)).toContain(
      "README.md must explain skipped recurring ICS events before daily use",
    );
  });

  it("identifies compact guides without relying only on language navigation", async () => {
    await replaceInReadme(
      "docs/i18n/README.ja-JP.md",
      "[英語の完全版](../../README.md)",
      "英語の完全版",
    );
    expect(checkReadmeI18n(fixtureRoot)).toContain(
      "docs/i18n/README.ja-JP.md must identify its full-language reference ../../README.md",
    );
  });

  it("rejects a missing translated README", async () => {
    await rm(path.join(fixtureRoot, "docs/i18n/README.de-DE.md"));
    expect(checkReadmeI18n(fixtureRoot)).toContain(
      "Missing README file: docs/i18n/README.de-DE.md",
    );
  });

  it("rejects a repository-relative target in the English marketplace README", async () => {
    await replaceInReadme(
      "README.md",
      "[English](https://github.com/ZHYX91/obsidian-chrono-notes/blob/main/README.md)",
      "[English](README.md)",
    );

    expect(checkReadmeI18n(fixtureRoot)).toContain(
      "README.md must use a canonical absolute GitHub target for repository content: README.md",
    );
  });

  it("rejects an absolute repository target in a translated README", async () => {
    await replaceInReadme(
      "docs/i18n/README.zh-CN.md",
      "[English](../../README.md)",
      "[English](https://github.com/ZHYX91/obsidian-chrono-notes/blob/main/README.md)",
    );

    expect(checkReadmeI18n(fixtureRoot)).toContain(
      "docs/i18n/README.zh-CN.md must use a relative target for repository content: https://github.com/ZHYX91/obsidian-chrono-notes/blob/main/README.md",
    );
  });

  it("rejects a missing translated repository target", async () => {
    await replaceInReadme(
      "docs/i18n/README.zh-CN.md",
      "../../LICENSE",
      "../../MISSING-LICENSE",
    );

    expect(checkReadmeI18n(fixtureRoot)).toContain(
      "docs/i18n/README.zh-CN.md contains a missing relative target: ../../MISSING-LICENSE",
    );
  });
});

async function replaceInReadme(filePath: string, search: string, replacement: string) {
  const absolutePath = path.join(fixtureRoot, filePath);
  const source = await readFile(absolutePath, "utf8");
  expect(source).toContain(search);
  await writeFile(absolutePath, source.replace(search, replacement));
}

it("names the actual range list command and creation action in every user guide", async () => {
  for (const { value: locale } of PLUGIN_LANGUAGE_OPTIONS) {
    const file = locale === "en" ? "README.md" : `docs/i18n/README.${locale}.md`;
    const guide = await readFile(path.join(projectRoot, file), "utf8");
    const { t } = createTranslator(locale, locale);
    const section = guide.split(/^#{2,3} /mu).find((text) => text.includes("chrono-notes: interval"));
    expect(section, file).toContain(t("pluginCommand.openRangeList"));
    expect(section, file).toContain(t("intervalList.createRange"));
  }
});

it("documents the periodic-link switch and distinguishes file, heading and block links in every guide", async () => {
  for (const { value: locale } of PLUGIN_LANGUAGE_OPTIONS) {
    const file = locale === "en" ? "README.md" : `docs/i18n/README.${locale}.md`;
    const guide = await readFile(path.join(projectRoot, file), "utf8");
    const { t } = createTranslator(locale, locale);
    expect(guide, file).toContain(t("settings.periodic.createFromLinks"));
    expect(guide, file).toMatch(/\[\[2026-11-19\|[^\]]+\]\]/u);
    for (const link of ["[Journal]/YYYY-MM-DD/YYYY-MM-DD", "[[2026-11-19/2026-11-19]]", "[[Meetings/2026-11-19]]", "[[2026-11-19#Plan]]", "[[2026-11-19#^todo]]", "[[#Plan]]"]) {
      expect(guide, file).toContain(link);
    }
  }
});

it("lets readers make a first daily note with the actual command, labels and a usable path", async () => {
  const defaults = createDefaultSettings();
  const date = { year: 2026, month: 11, day: 29 };
  for (const { value: locale } of PLUGIN_LANGUAGE_OPTIONS) {
    const file = locale === "en" ? "README.md" : `docs/i18n/README.${locale}.md`;
    const guide = await readFile(path.join(projectRoot, file), "utf8");
    const introduction = guide.split(/^## /mu)[0]!;
    const { t } = createTranslator(locale, locale);
    const labels = [
      t("settings.tab.periodic"),
      t("settings.periodic.daily"),
      t("settings.periodic.pathPattern"),
      getPluginCommandMessages(t).openPeriodic("daily"),
    ];
    for (const label of labels) {
      expect(introduction, file).toContain(label);
    }
    const pattern = introduction.match(/`([^`]*YYYY-MM-DD[^`]*)`/u)?.[1];
    expect(pattern, file).toBeDefined();
    const rule = { noteType: "daily" as const, pattern: pattern! };
    const options = { locale, weekStartDay: defaults.weekStartDay };
    const notePath = formatPeriodicNotePath(date, rule, options);
    expect(notePath, file).toMatch(/^Daily\/.+[.]md$/u);
    expect(parsePeriodicNotePath(notePath!, rule, options), file).toEqual(date);
    expect(guide, file).toContain(defaults.rangeNotes.folder);
  }
});

it("names the current calendar, ICS and help controls in every guide", async () => {
  const labelDelimiters = [
    ["**", "**"], ["«", "»"], ["「", "」"], ["‘", "’"], ["״", "״"], ["“", "”"],
  ];
  for (const { value: locale } of PLUGIN_LANGUAGE_OPTIONS) {
    const guide = locale === "en" ? "README.md" : `docs/i18n/README.${locale}.md`;
    const markdown = await readFile(path.join(projectRoot, guide), "utf8");
    const example = markdown.split("\n\n").find((paragraph) => paragraph.includes("`Calendars/team.ics`"));
    const { t } = createTranslator(locale, locale);
    expect(markdown, guide).toContain(t("pluginCommand.openCalendar"));
    const help = markdown.split("\n\n").find((paragraph) =>
      paragraph.includes(t("settings.general.firstUseGuide")) &&
      paragraph.includes(t("settings.general.reportIssue")),
    );
    expect(help, guide).toContain(t("settings.tab.general"));
    const guideAction = t("settings.general.showFirstUseGuide");
    const mentionsGuideAction = labelDelimiters.some(([open, close]) =>
      help?.includes(`${open}${guideAction}${close}`),
    );
    expect(mentionsGuideAction, `${guide} should name the ${guideAction} button`).toBe(true);
    for (const key of [
      "settings.tab.extensionsAndIntegrations",
      "settings.ics.showEvents",
      "settings.ics.sources",
      "settings.ics.refreshNow",
    ] as const) {
      expect(example, guide).toContain(t(key));
    }
  }
});
