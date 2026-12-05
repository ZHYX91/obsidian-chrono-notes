# Chrono Notes

[English](https://github.com/ZHYX91/obsidian-chrono-notes/blob/main/README.md) · [简体中文](https://github.com/ZHYX91/obsidian-chrono-notes/blob/main/docs/i18n/README.zh-CN.md) · [繁體中文](https://github.com/ZHYX91/obsidian-chrono-notes/blob/main/docs/i18n/README.zh-TW.md) · [日本語](https://github.com/ZHYX91/obsidian-chrono-notes/blob/main/docs/i18n/README.ja-JP.md) · [한국어](https://github.com/ZHYX91/obsidian-chrono-notes/blob/main/docs/i18n/README.ko-KR.md) · [Deutsch](https://github.com/ZHYX91/obsidian-chrono-notes/blob/main/docs/i18n/README.de-DE.md) · [Français](https://github.com/ZHYX91/obsidian-chrono-notes/blob/main/docs/i18n/README.fr-FR.md) · [Español](https://github.com/ZHYX91/obsidian-chrono-notes/blob/main/docs/i18n/README.es-ES.md) · [Português (Brasil)](https://github.com/ZHYX91/obsidian-chrono-notes/blob/main/docs/i18n/README.pt-BR.md) · [Русский](https://github.com/ZHYX91/obsidian-chrono-notes/blob/main/docs/i18n/README.ru-RU.md) · [Tiếng Việt](https://github.com/ZHYX91/obsidian-chrono-notes/blob/main/docs/i18n/README.vi-VN.md) · [العربية](https://github.com/ZHYX91/obsidian-chrono-notes/blob/main/docs/i18n/README.ar.md) · [فارسی](https://github.com/ZHYX91/obsidian-chrono-notes/blob/main/docs/i18n/README.fa.md) · [עברית](https://github.com/ZHYX91/obsidian-chrono-notes/blob/main/docs/i18n/README.he.md) · [አማርኛ](https://github.com/ZHYX91/obsidian-chrono-notes/blob/main/docs/i18n/README.am.md) · [हिन्दी](https://github.com/ZHYX91/obsidian-chrono-notes/blob/main/docs/i18n/README.hi.md)

Chrono Notes adds a calendar to Obsidian for daily, weekly, and other periodic notes. View tasks, holidays, statistics, and notes that span multiple days alongside your calendar.

> **Version guide.** This page describes the **0.11.0 source version**. If you installed the **0.10.2 release**, follow the [0.10.2 guide](https://github.com/ZHYX91/obsidian-chrono-notes/blob/0.10.2/README.md). In 0.10.2, configure your first daily note under **Periodic notes → Daily notes**; **Create missing periodic notes from links** is on by default. The 0.11.0 source adds **Set up daily notes** below the month calendar and places automatic creation from links under **General → Obsidian click actions**, off by default in new vaults. Upgrades preserve saved choices.

**Open your first daily note** · [Installation](#installation)

1. Open the Chrono Notes calendar, select a date in Month view, and choose **Set up daily notes** below the grid. Use the suggested `[Daily]/YYYY-MM-DD` or enter the pattern of your existing daily notes. Review the preview and choose **Save daily note settings**.
2. Choose **Create daily note** and review the destination before creating it, or choose **Open daily note** to open an existing note.

## Features

Calendar preview in a wide pane and a narrow pane.

![Chrono Notes · 840 px](https://raw.githubusercontent.com/ZHYX91/obsidian-chrono-notes/main/docs/assets/chrono-notes-calendar-wide-en.png)

![Chrono Notes · 340 px](https://raw.githubusercontent.com/ZHYX91/obsidian-chrono-notes/main/docs/assets/chrono-notes-calendar-narrow-en.png)

- Browse weekly, monthly, yearly and century views. Open a daily, weekly, monthly, quarterly, yearly, decadal or century note, with an optional template.
- See tasks beside their dates, mark them done or change a due date in the source note. Heatmaps show activity over time.
- Drag across dates to create a range note for a trip or project. Display events from local, read-only ICS files alongside it.
- Add traditional calendar dates and observances, or choose up to three of [22 regional holiday schedules](https://github.com/ZHYX91/obsidian-chrono-notes/blob/main/docs/holiday-data.md). Some calendar extensions cover only certain dates. [Check the supported years](https://github.com/ZHYX91/obsidian-chrono-notes/blob/main/docs/calendar-boundaries.md#5-calendar-extension-date-support).
- Change how date properties appear in Obsidian, keep their saved values, and optionally open the corresponding daily note.

## Requirements and compatibility

- Obsidian 1.12.7 or later on desktop or mobile.
- Local ICS sources inside the Vault work across supported platforms; explicitly configured paths outside the Vault are desktop-only.
- Some calendars, including Japanese era years, use the calendar data supplied by Obsidian’s runtime.

## Installation

### Community Plugins (recommended)

In Obsidian, open **Settings → Community plugins → Browse**, search for **Chrono Notes**, select **Install**, then **Enable**. You can also open the [Chrono Notes community listing](https://obsidian.md/plugins?id=chrono-notes). No ZIP extraction is needed for this route.

### Manual installation

Download `chrono-notes-<version>.zip` from the [latest release](https://github.com/ZHYX91/obsidian-chrono-notes/releases/latest) and extract it into `Vault/.obsidian/plugins/`. The archive contains the `chrono-notes/` directory with `main.js`, `manifest.json`, and `styles.css`. Reload Obsidian, then enable Chrono Notes under Community plugins.

### Upgrade

Back up and preserve `Vault/.obsidian/plugins/chrono-notes/data.json` when it exists. Replace only `main.js`, `manifest.json`, and `styles.css`; delete `data.json` only when you explicitly want to reset all plugin preferences.

## Usage

**Open your first note**

Open the calendar from the ribbon or run **Open calendar** in the command palette. Click a date to select it; double-click or press Enter to open or create its periodic note. Right-click opens date actions; when ICS events exist, **View calendar events** shows the complete event list. On a touch screen, long-press a date to open its menu. If no menu appears, releasing your finger opens or creates the daily note. Long-pressing a week, month, or other period entry opens its note directly.

In a vault with no saved Chrono Notes settings, the Obsidian interface language sets the initial choices. Japanese enables Japan’s traditional lunisolar calendar and public holidays. Chinese, Korean and Vietnamese enable their respective lunar calendars. Persian, Hebrew and Amharic enable the Persian, Hebrew and Ethiopian calendars, respectively, when the host supports them. English prioritizes suggested regions in the settings list and leaves them off. Other language-specific suggestions remain available to enable manually. Changing the interface language later preserves your choices, including calendars you have turned off.

The main calendar, month selectors, and date dialogs always use the Gregorian calendar. Changing the interface language translates month names and digits; it does not select a different calendar. Choose calendar extensions separately to show additional date information.

To go directly to a day, run **Jump to date** from the command palette and enter a Gregorian date, for example `2026-07-19`.

**Before adding ICS events**　Chrono Notes displays one-off events from local calendar files. It skips recurring series (`RRULE` and `RDATE`) and their exceptions (`RECURRENCE-ID`). Settings show the skipped count. A source path outside the Vault is desktop-only.

In **Extensions & integrations**, turn on **Show ICS events**. Under **Local ICS sources**, enter one file path per line (for example, `Calendars/team.ics`), then choose **Refresh now**.

Select a date in Month view to read its note status, calendar details, holidays, and complete ICS event list with sources below the grid. When creation confirmation is enabled, the dialog shows the target path and any larger-period notes that will be created or kept.

### Tasks on the calendar

Add a checkbox task to a note and include a date marker:

```markdown
- [ ] Submit the weekly report 📅 2026-10-20
- [ ] Prepare the materials 🛫 2026-10-18 ⏳ 2026-10-19 📅 2026-10-20
```

`🛫` marks the start date, `⏳` the scheduled date, and `📅` the due date. Use `YYYY-MM-DD` dates. Week view lists tasks whose start, scheduled, or due date falls in the displayed week. A task appears on each distinct date; multiple markers for the same day share one entry. Tasks without dates still count toward their note's task progress.

Use the due-date dropdown in Week view to move a deadline to another day of the displayed week. On desktop, you can also drag a due-date task onto a day. These actions change the task's existing due date in its source note.

In Week view, tick a task to change its completion state in the source note. While an update runs, that task’s checkbox, due-date control, and drag action are disabled; a message beside the task explains any failure or saving warning. Check the source note before retrying an uncertain update. Lists longer than 100 entries have Previous tasks and Next tasks buttons, with the full count retained.

### Decadal and century notes

The century view opens at the selected year. Use **This century** to return to the current decade.

Enable these note types in settings, then select Century in the sidebar. Use the decade cells on the left to access decadal notes; the enabled century note has its own cell. The view tabs are Week, Month, Year and Century. Period cells share the year view's note dots, task progress, selection and preview. Click to select; double-click or press Enter to open or create the note. Ctrl/Cmd-click or middle-click opens a new tab; touch supports long press. Use the view tabs to browse the selected period. Default paths are `[diary]/DEC[s]` (2020s) and `[diary]/[C]CEN` (C21).

Decades span 2020–2029; century 21 spans 2001–2100. `DEC` and `CEN` are Chrono Notes extensions that output fixed digits. Prefer either century or decade folders: 2000s crosses C20/C21, and its decade note uses the first year (2000, in C20). Existing notes stay in place.

Templates use the same formats: `{{date:DEC[s]}}`, `{{date:[C]CEN}}`, and `{{start:YYYY}}–{{end:YYYY}}`. All periodic templates support start/end dates and inclusive `{{days}}`; each note settings page lists its placeholders, meanings, examples, and Templater equivalents. General > Template settings explains shared syntax and default formats.

### Range notes

Range notes are saved in `Calendar/Range Notes` by default. You can change the folder under **Settings → Chrono Notes → Range notes**. On desktop, drag from a start date to a different end date in the month calendar to create a range note. In a date menu, choose **Create range note**. From the command palette, choose **Open range note list**, then **Create range note**. Creation requires at least two calendar days; reversed dates are put in chronological order.

To make an existing note appear as a range, add these properties at the top of its Markdown file:

```yaml
---
chrono-notes: interval
start: 2026-10-18
end: 2026-10-20
---
```

Use complete `YYYY-MM-DD` dates, with the start no later than the end. The displayed range includes both dates. Existing notes may also use complete ISO date-time values with at least hours and minutes, or a range within one day.

A range note must contain valid `start` and `end` properties. New range notes created by Chrono
Notes also write `chrono-notes: interval` and are recognized anywhere in the Vault. A note without
the `chrono-notes` property is recognized only within the configured unmarked range-note scope. A
different `chrono-notes` value excludes the note from range-note recognition. Existing notes are
not modified automatically.

## Settings

In **General**, select **View guide** in the **User guide** row. To report a problem, select **Report an issue**.

Settings cover periodic-note paths and templates, calendar and holiday extensions, task and statistics display, local ICS sources, time-range notes, and Obsidian Date and Date & time property display. Plugin settings are stored in `data.json`; note content and properties remain in the Vault.

In **Chrono Notes → General → Obsidian click actions**, enable **Create missing periodic notes from date links**. New Vaults start with this option off, and upgrades keep the previous behavior. In Reading view or Live Preview, follow the link using the normal Obsidian gesture. Editing the link text does not create a note. When Folder Nodes also handles missing links, Chrono Notes takes priority for matching periodic notes. Existing files open normally. A link to a missing file creates a periodic note only when its name or its final, consecutive path segments identify exactly one enabled pattern. Aliases keep their display text. Disabled types, incomplete or ambiguous paths and explicit relative paths follow Obsidian’s normal behavior.

With the daily pattern `[Journal]/YYYY-MM-DD/YYYY-MM-DD`, `[[2026-11-19|Today]]` and `[[2026-11-19/2026-11-19]]` can create the daily note. `[[Meetings/2026-11-19]]` stays a regular link. `[[2026-11-19#Plan]]` and `[[2026-11-19#^todo]]` create the matching note and pass the heading or block reference to Obsidian. `[[#Plan]]` points inside the current note.

## Limitations

- ICS sources are local read-only files. One refresh reads at most 32 configured sources by default and reports any excess sources as omitted. Recurring events, including exceptions, and events with invalid or unsupported time-zone definitions are skipped and counted. [ICS event and time-zone support](https://github.com/ZHYX91/obsidian-chrono-notes/blob/main/docs/calendar-boundaries.md)
- Month and Week show the year and affected regions when the plugin has an incomplete holiday schedule. Individual holiday records remain visible.
- Calendar extensions change the display only. Note names, date navigation, and task dates still use the Gregorian calendar. Extensions that Obsidian's runtime cannot provide are hidden.
- Mobile interactions and layouts can vary with the Obsidian app, device, and input method.

## Privacy and security

Chrono Notes lists Markdown files and reads relevant notes in your Vault to show note status, calendars, tasks, statistics, and path suggestions. It also reads the local ICS files you select. It does not upload notes, tasks, calendars, or ICS data and does not require an account. The saved note index stays on your device in IndexedDB, can be rebuilt from your notes, and is not included in Vault sync. The plugin writes a formatted date to the system clipboard only after you choose **Copy date**; it never reads the clipboard.

## Development

Development requires exactly Node.js 24.19.0 and npm 11.17.0.

```bash
npm ci
npm run check
npm exec playwright -- install chromium
npm run test:browser
```

Developer references:

- [Product requirements](https://github.com/ZHYX91/obsidian-chrono-notes/blob/main/docs/product-requirements.md)
- [UX specification](https://github.com/ZHYX91/obsidian-chrono-notes/blob/main/docs/ux-spec.md)
- [Architecture](https://github.com/ZHYX91/obsidian-chrono-notes/blob/main/docs/architecture.md)
- [Testing strategy](https://github.com/ZHYX91/obsidian-chrono-notes/blob/main/docs/testing-strategy.md)
- [Changelog](https://github.com/ZHYX91/obsidian-chrono-notes/blob/main/CHANGELOG.md)
- [Contributing guide](https://github.com/ZHYX91/obsidian-chrono-notes/blob/main/CONTRIBUTING.md)
- [Security policy](https://github.com/ZHYX91/obsidian-chrono-notes/blob/main/SECURITY.md)

## Support

- [Q&A](https://github.com/ZHYX91/obsidian-chrono-notes/discussions/categories/q-a): Usage and configuration questions.
- [Ideas](https://github.com/ZHYX91/obsidian-chrono-notes/discussions/categories/ideas): Early feature and workflow ideas.
- [Show and tell](https://github.com/ZHYX91/obsidian-chrono-notes/discussions/categories/show-and-tell): Tips, workflows, and reference implementations.
- Use the structured [GitHub issue forms](https://github.com/ZHYX91/obsidian-chrono-notes/issues/new/choose) for reproducible bugs and concrete feature requests.
- Report vulnerabilities only through GitHub's [private vulnerability reporting](https://github.com/ZHYX91/obsidian-chrono-notes/security/advisories/new); see the [security policy](https://github.com/ZHYX91/obsidian-chrono-notes/security/policy) for details.

Never post real private Vault paths, note or task content, calendar or ICS data, source URLs, credentials, or personal information publicly.

## License

[MIT](https://github.com/ZHYX91/obsidian-chrono-notes/blob/main/LICENSE) © ZhengYX

## Acknowledgements

Chrono Notes draws inspiration from:

- Liam Cain: [Calendar](https://github.com/liamcain/obsidian-calendar-plugin)
- a-nano-dust (纳米级尘埃): [Dust Calendar](https://github.com/a-nano-dust/dust-obsidian-calendar)
