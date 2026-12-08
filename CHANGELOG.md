# Changelog

Notable changes to Chrono Notes are documented in this file. The repository's numeric Git tags are the evidence for released versions; an entry without a corresponding local tag remains unreleased even if the manifests already contain that version.

## Unreleased

- Use the plugin language and its text direction for dialog titles, instructions and controls when it differs from Obsidian's interface language.
- Clarify the Hebrew action for opening an existing daily note and use the same label in its first-use guide.

## 0.11.0

### Upgrading

- When more than three calendars and observance groups were active, all previous choices remain active until you save up to three in Calendars and festivals.
- Existing weekly notes keep their previous week convention. Change the calendar's first day in General or the weekly note convention in Periodic notes.
- Find both date link actions under General → Obsidian click actions. Existing Vaults keep their settings. New Vaults can enable each action separately.

### Calendar and notes

- Choose up to three ordered calendars or observance groups together. The first region in Regional holidays and workday changes supplies the day-cell marker, and details show the schedules of all selected regions.
- Set up, open or create a daily note from the selected date in Month view. The setup previews the file path before saving.
- Detect shared periodic-note paths so that the calendar and creation commands report an ambiguous file instead of assigning it to a period.
- Choose whether each calendar pane follows the active note. Pinned panes keep their browse position.
- Show a single formatted date in Android Properties and retain the native date editor and daily-note icon.
- Preserve the text displayed in Reading view when toggling or rescheduling a calendar task. Bind the same note to an editor before writing, and stop if the note, pane, or operation changes during that transition.
- Arrange range notes by the dates written in the note. The range list's Needs attention filter explains invalid dates in explicitly marked notes.
- Show one-off events from local ICS files and skip recurring series along with their changed occurrences.
- Start the shared Markdown index when a view or command needs note contents.

## 0.10.2

- Keep accepted settings changes in order when the plugin is disabled and enabled again. The replacement runtime waits for pending saves, and disposed runtimes cannot start new settings writes.
- Keep Obsidian shortcuts available while focus is on calendar dates, periods, or pickers.
- Read small local ICS files with less temporary memory while keeping the 5 MiB source limit.
- Order holiday suggestions by the selected locale's territory, correct the revised mainland China Labour Day schedule for 2003, and distinguish the two Coptic years numbered 1.
- Keep mainland China, Hong Kong, Macao, and Taiwan together in the holiday dropdowns.
- Use consistent Chinese region names and label days off from all schedules as holidays in date details.
- Improve the contrast of holiday labels and calendar status messages in light and dark themes.
- Clarify Hong Kong’s Christmas holiday label in Chinese and document the separate notice for India’s 2026 Ambedkar holiday.
- Show Umm al-Qura dates within ICU’s supported table and document all first-install calendar defaults.
- Keep the Chinese Hijri era consistent across Obsidian runtimes.

## 0.10.1

- Reach the first and last supported weeks without losing the underlying weekly note path. Use valid dates when creating a range at the end of year 9999.
- Keep the date selected by Jump to date when focus moves to the calendar or another pane without selecting a file.
- Keep the browsed month when selecting a year and move through the month picker with directional keys. Escape closes a picker and returns focus to its trigger in the same window. Cancel a range drag when the window loses focus.
- Reopen existing range notes with uppercase or mixed-case Markdown extensions. Keep visible link labels, punctuation and comparisons in previews, and count attachments from actual embed syntax.
- Page through large range-note lists while searching and sorting the full list. Reduce repeated calculation in open month, week and century views.
- Skip malformed embedded ICS time zones, including unreadable transition properties, while loading unrelated events. Read lowercase time separators in embedded time-zone transitions. Show timed events on the dates they actually occupy across skipped days and midnight clock changes.
- Show seven verified recurring Mexico holidays in 2028 alongside the incomplete coverage notice.
- Keep the Today button readable in narrow calendars and preserve modified keyboard shortcuts in settings tabs.
- Explain first-install calendar choices in all 16 guides. Use the current interface labels to show how to open the calendar and a first daily note, add a local ICS file, and find help.

## 0.10.0

- Show Julian, Coptic, Japanese lunisolar and era, Korean lunar, Vietnamese lunar, French Republican, K’iche’ Chol Q’ij, and Indian Panchanga dates alongside Gregorian notes. Each display follows its documented calendar and date range.
- Choose cultural and religious observances independently of calendar dates and regional holidays. Selected-day details name the calendar or observance behind each entry.
- Add 20 official regional holiday schedules for 2026 and 2027, including substitute days, adjusted working days, and employer choices where applicable. Add Japan’s official holiday history from 1955 and verified 2028 dates for supported regions, including Germany’s nationwide holidays. The calendar identifies years with incomplete coverage.
- Use the Obsidian interface language to initialize calendar choices on first install. Japanese-language vaults start with Japanese lunisolar dates and Japanese public holidays. Upgrades preserve existing choices, including empty selections.
- Keep Chinese lunar and Ganzhi dates continuous across the October 1582 Gregorian reform without changing Gregorian note dates.
- Dismiss month and week pickers reliably, and keep the correct period in previews for early years.
- Align period labels with their note indicators and display range continuation on the correct side in right-to-left calendars.
- Reduce the bundle space used by repeated keys across the 16 interface translations.

## 0.9.3

- Keep the full selection and keyboard focus frames visible when browsing centuries, switching calendar views, or choosing a week. Calendar selection remains visible in forced colors.
- Moving or deleting a folder updates the calendar index even when the vault sends only a folder notification.
- Open crowded week and month views and filter long range-note lists with less work. Hidden ranges stay available in the overflow list.
- Ignore superseded calendar navigation and ICS refresh results. Disabling the plugin during startup also stops a late settings migration from saving.
- Use the first valid task date when an earlier marker contains an impossible date. Rescheduling changes only the valid deadline, and upgrading rebuilds the old index.
- Reuse the Markdown parse for notes without removable comments to reduce indexing and preview work.
- Keep the calendar responsive while expanding long ICS events, with the existing limits and omission notices.
- Keep the current settings panel selected while paging through narrow tabs, expose names and descriptions for settings controls, and keep invalid range limits from being saved.
- Use clearer calendar, jump-to-date, and range-note labels in all 16 languages.

## 0.9.2

- When Chrono Notes is disabled, pending week-task actions stop before editing the note or focusing its tab.
- When a tab switches files while a calendar or task link is opening, stop before focusing the replacement note or moving its cursor.
- When another request is already creating the same periodic note, open its requested tab directly if every larger-period note exists. Confirm any missing notes before creating them and preserve deletions of notes marked “Keep existing.” A cascade waits for an existing note’s active template to finish before running the next template and reports rendering failures.
- Match localized periodic notes against the full configured path. Reuse existing uppercase Markdown extensions and wait for the template to finish before following a periodic link.
- Preserve URLs and link targets when rescheduling tasks. Include reference images and text after ellipses in note previews.
- Let a rebuilt index finish and save while an obsolete read is still pending. Batch snapshot updates during large deletions.
- Keep valid local ICS events when another event is malformed. Report unsupported numeric offsets instead of silently changing the displayed time.
- Keep task scheduling and note navigation within supported calendar dates.
- Keep settings controls and their focus usable after a failed save. Yield while searching file and folder suggestions in large Vaults.
- Use the arrows at the edges of the settings tabs to reveal more categories without leaving the current page. Settings tabs and arrows have touch targets at least 44 pixels high.

## 0.9.1

- Find existing daily notes with paths that combine dates with quarter or ISO week directories.
- Preserve trailing whitespace and line breaks in YAML block values when creating range notes.
- Use the theme accent to make settings guides and calendar details easier to find and expand.

## 0.9.0

- Range note list rows expand to fit their contents. Narrow dialogs wrap dates, paths and task summaries, and give filter and sort menus room for their labels. The full path is available on hover and to screen readers.
- Creating a range note from the week view now prefills the displayed week's first and last dates. Enabling a periodic note or changing the range scan scope keeps keyboard focus and scroll position beside the affected fields.
- Open matching missing periodic notes from links in Reading view, Live Preview and Properties using the configured template. This starts enabled and can be turned off in Periodic notes. Following a matched link takes priority over Folder Nodes. Short links may match the final whole path segments, including a unique filename.
- Group optional settings tutorials under compact, keyboard-accessible disclosures. Keep template requirements, live path previews and ICS warnings visible. Clarify first-note and range-note instructions in all 16 guides.
- Persist only changed note-index entries after a single-file edit and skip cache writes on an unchanged restart.
- Reuse year heatmap paths when notes change and reuse the week's task list when selecting another day. Year and Century views skip ICS updates.
- Limit date-format updates in Obsidian Properties to controls affected by a DOM change.

## 0.8.4

- Respect explicit Chinese script subtags and ignore locale extensions when following Obsidian's language; unknown host languages fall back safely to English.
- Restore period selection in eight translated first-use hints and clarify German period navigation and the Hebrew task-state action.
- Check ICS file size and type before reading. Cap desktop local reads at 5 MiB plus one detection byte and reject oversized Vault results before parsing.
- Update the Markdown parser to `@lezer/markdown` 1.8.1.
- Add the official 2027 Mainland China holidays and adjusted workdays.

## 0.8.3

Date: 2026-11-02

- Update the development-only minimatch dependencies to 11.0.4 with reviewed legacy lint-call adaptations and installed-caller regression checks.

- Protect link targets, shared reference labels, image labels and HTML tags when rescheduling tasks, while retaining dates in explicit display labels. Prevent date matches across protected syntax and rebuild older derived caches.

## 0.8.2

- Restore cached intervals in calendar year zero without rereading unchanged source notes; retain strict date and derived-interval validation.
- Fold narrow month cells to one ICS summary plus the remaining count, while preserving complete selected-day details, accessible names, and keyboard date navigation.
- Share the month and week event layout so weekly overflow counts cannot cover long summaries in narrow or wide calendars.
- Keep captured note-creation paths and template contexts stable during confirmation and asynchronous rendering, and preserve the current time in native Templater formats.
- Keep calendar navigation within supported dates while allowing legitimate week anchors across the year-one boundary.

## 0.8.1

### Fixed

- Stop pending periodic and range-note creation when the plugin unloads, including stale confirmations, queued template work, final writes, opening, and larger-period creation.
- Keep files already created before a stop and release Templater reservations without starting another write. Third-party template scripts and independent automatic-template handlers remain outside Chrono Notes cancellation control.
- Close stale creation dialogs and prevent their confirmation preferences from being saved after unload.

## 0.8.0

### Added

- Show task-level progress, failure, and save warnings while preventing duplicate task edits.
- List planned larger-period paths and existing-note status in creation confirmations.
- Show selected-day details below the month grid, including complete calendar events and ICS sources.
- Add repeatable browser measurements for 1,000/5,000 weekly tasks, real IndexedDB cache writes, pagination, and long tasks.

### Fixed

- Give weekly task text its own row in narrow calendars, with wrapping date/status details below and separate touch-sized source and date controls.
- Verify open-editor task transactions against the actual resulting buffer, original file identity, and owning view before reporting success or requesting a save.
- Keep large weekly task lists responsive with 100-item pages while preserving the complete query and task count.
- Update development-only Happy DOM to 21.0.4 and fast-uri to 3.1.9 for upstream security fixes; runtime dependencies remain unchanged.

### Changed

- Isolate serialized cache persistence from NoteIndex while retaining one authoritative publisher.
- Replace outdated host screenshots with clearly labelled current browser-fixture layouts and synchronize all 16 setup guides and the paired engineering documents.

## 0.7.9

### Fixed

- Respect Ctrl/Cmd-click on the weekly-note entry while preserving middle-click and touch opening.
- Keep escaped image and Wiki embed syntax visible in note previews without counting it as an embed; rebuild older derived caches automatically.
- Keep Gregorian dates and notes available when lunar extensions cannot represent the October 1582 reform gap.
- Skip ICS events whose occupied display dates exceed the supported year range while preserving valid neighboring events and the final supported day.
- Coordinate Templater automatic new-file templates with periodic and range-note creation, including slow rendering, concurrent requests, final-write protection, and lifecycle cleanup.

### Changed

- Explain local ICS and recurring-event limitations before first use in all 16 guides, and identify concise translations with links to the complete guides.

## 0.7.8

- Keep localized month labels, date dialogs and accessible week ranges on the primary Gregorian calendar.
- Preserve active settings-tab visibility and dropdown focus after saving calendar or holiday extension changes, including RTL interfaces.
- Add focused Chromium settings regressions and Gregorian label-to-selection contracts while retaining the existing unit and time-zone suites.
- Align language navigation, host cursor behavior, user-guide wording and issue links across supported languages.

## 0.7.7

### Added

- German, French, Spanish, Brazilian Portuguese, Russian, Japanese, Korean, and Vietnamese
  interfaces and README translations, bringing the supported interface languages and setup guides to 16.

### Fixed

- Bound embedded ICS time-zone expansion, reject incomplete definitions, and retain every RDATE
  value so malformed calendars cannot block the interface or silently shift event times.
- Reject ambiguous periodic-note path formats and refresh open calendars when the path language changes.
- Exclude Obsidian comments from task indexing and writeback, recognize tasks in all supported
  Markdown list forms, and count tags and reference links from their actual Markdown context.
- Rebuild older derived note caches after the parsing and statistics changes.
- Pass Templater's create-note mode to new-note templates and distinguish unavailable plugins from
  incompatible rendering APIs.
- Align calendar keyboard movement and navigation arrows with right-to-left layouts, and translate
  weekly-note navigation labels with the selected interface language.

### Changed

- Show actionable, localized template and ICS errors while preserving the original technical details.
- Clarify first-use gestures, settings, task-date examples, and range-note setup; synchronize the
  bilingual navigation, layout, parsing, and cache contracts.
- Update the vulnerable source-map-js development dependency to its patched version.
- Set the production JavaScript budget to 1.9 MB for the complete 16-language catalogs, while
  retaining the size limit and byte-for-byte independent rebuild check.

## 0.7.6

- Refresh all command names immediately when the interface language changes, including their plugin prefix.
- Clarify bilingual task editing, conflict and interval-note messages.

## 0.7.5

### Fixed

- Prevent an obsolete cache-startup continuation from invalidating a newer NoteIndex rebuild.
- Use CommonMark block and list boundaries for task parsing and safe writeback, excluding code
  examples while retaining nested tasks and code in task labels.
- Count Unicode words, combining characters, internal join controls, and extended Han characters
  consistently; invalidate older derived caches after the parsing and statistics changes.
- Resolve ambiguous and nonexistent ICS local times consistently for IANA and embedded time zones,
  including nominal duration endpoints and non-hour transitions.
- Enforce the ICS event-count limit after line unfolding and against parsed components.

### Changed

- Align bilingual cache, template-failure, first-use, and settings-migration contracts with current behavior.
- Update YAML and development dependencies and patch vulnerable transitive development packages.

## 0.7.4

### Added

- Open a complete, read-only list of a day's ICS events and sources from the date context menu,
  including when hover previews are disabled or the calendar cell shows `+N`.

### Fixed

- Keep calendar query cache invalidation aligned with localized periodic-note paths and explicitly
  marked range notes outside the unmarked-note scan folder.
- Allow explicit range-note creation when its folder is configured even if the unmarked-note scan
  folder is empty or elsewhere.
- Keep ICS read concurrency bounded across refreshes while promptly cancelling queued reads.
- Sort cross-day ICS continuations by the displayed local day, interpret embedded time zones and
  daylight-saving durations, and report unsupported source time zones separately from invalid events.
- Translate the fallback title for ICS events without a SUMMARY at presentation time.

### Changed

- Split host acceptance into focused scenarios and add a desktop and Android event-detail case.

## 0.7.3

### Fixed

- Keep real ICS source-read failures distinct from source/occurrence limits, and show both failure
  summaries and truncation recovery guidance when they occur together.
- Repair empty and concatenated Arabic interface strings, with a catalog-wide non-empty-message
  regression gate.
- Remove the persistent Enter/return glyph from selected calendar cells while preserving all
  keyboard, pointer, and touch opening gestures.
- Wrap calendar-extension dates in narrow cells so two-digit lunar months and days remain
  complete instead of being replaced with an ellipsis.
- Stretch decade headers across the two year columns in narrow Century calendars.

### Changed

- Use compact numeric Chinese-lunar cell text outside Chinese locales while retaining complete
  lunar wording in accessible text and previews.
- Remove outdated README screenshots and clarify that a single click selects while double-click,
  Enter, or touch long-press opens or creates a periodic note.
- Source future GitHub Release descriptions from the matching version section of `CHANGELOG.md`
  instead of GitHub auto-generated notes; reject missing, empty or duplicate sections during
  source/tag validation, candidate bundling and event preflight.

## 0.7.2

### Fixed

- Revalidate task targets immediately before closed-file writes to avoid overwriting a note
  that was replaced, renamed, or opened in an editor while the write was pending.
- Keep successfully committed task updates successful when the note opens or moves afterwards.
- Explain the 32-source ICS limit, omitted source count, and recovery actions in refresh
  notifications and settings, including when the occurrence limit is also reached.

### Changed

- Document the existing local ICS source limit and unsupported recurring-event expansion.

## 0.7.1

### Fixed

- Reject periodic paths that cannot uniquely identify their configured period, and verify
  that settings previews parse back to the same period.
- Keep each period's filename language stable when the interface language changes, preserving
  legacy localized names and digits without renaming existing files.
- Refresh path-language previews in place without resetting the settings page's scroll position.
- Preserve source-timezone calendar-day semantics across daylight-saving transitions in ICS
  durations, and keep events without an end time as points in time.
- Apply minimal task edits while preserving BOM, line endings, inline code, and comments.
- Report successful, existing, and failed cascade results together without discarding created notes.
- Bound ICS indexing to 100,000 day occurrences, cancel superseded refreshes, and explain omitted
  events and recovery actions in refresh notices and settings.
- Update ICS status and refresh controls in place when background refreshes finish.
- Restore a single keyboard entry point and directional navigation in the century calendar,
  and reserve space for selection and focus outlines beside its scrollbar.
- Reflow century years into two columns in very narrow panes or with enlarged text, keeping full
  years, navigation controls and matching vertical keyboard movement available.

### Changed

- Keep Today readable in narrow calendars, increase auxiliary text floors, and show an opening
  cue for the selected configured date or period.
- Update the vulnerable development-only js-yaml dependency and retain reproducible build checks
  with a practical production bundle budget.

## 0.7.0

### Added

- Added independently configurable decadal and century notes, including commands, templates,
  parent-period navigation, and cascade creation.
- Added fixed-digit `DEC` and `CEN` date-format extensions for note paths, built-in templates,
  and the Templater `tp_calendar` helpers.
- Added a century calendar with decade groups, five years per row, a century picker, and
  automatic navigation to the selected or current decade.

### Changed

- Unified periodic calendar cells, note indicators, task progress, previews, and pointer,
  keyboard, and touch interactions across the year and century views.
- Kept century navigation visible while the years scroll, with responsive decade labels for
  narrow sidebars and larger interface fonts.
- Separated general template syntax, periodic-note paths and placeholders, and range-note
  recognition and placeholders into focused settings guides with examples.
- Clarified complete-period template boundaries and century/decade folder behavior. Existing
  note paths and content remain unchanged; decadal and century notes are disabled by default.

### Fixed

- Centered month, quarter, year, decade, and week labels independently of note enablement or
  indicator visibility, keeping dots and progress bars above the labels.
- Improved release verification recovery for temporary GitHub read failures without retrying
  unconfirmed remote changes.

## 0.6.0

### Added

- Added the `chrono-notes: interval` identity property so explicitly marked range notes are
  recognized anywhere in the Vault.
- Added a localized Range notes guide that explains explicit identity, unmarked-note scope, and
  the no-migration behavior.

### Changed

- New range notes now write `chrono-notes: interval` with canonical `start` and `end`; existing
  notes remain unchanged and continue to use the configured unmarked range-note scope.

### Fixed

- Surfaced settings persistence failures with visible save progress and retry controls, and kept
  settings created by a newer plugin version visibly read-only instead of accepting incompatible
  edits.

## 0.5.0

### Added

- Added every formal, additional, and dynamically calculated traditional festival exposed by the pinned Chinese lunar calendar library, with simplified Chinese, traditional Chinese, and English names.

### Changed

- Limited each date cell to two visible calendar-extension events plus a `+N` summary while retaining every event in hover previews and accessibility text.
- Kept periodic-note navigation available while the note index updates; existing targets open directly and absent targets continue through the normal confirmation, template, and cascade workflow.
- Added a neutral Open or create daily note context action while a target's indexed existence remains unknown.

## 0.4.3

### Changed

- Streamlined templated periodic and interval note creation while preserving failure rollback behavior.
- Decoupled repository checks from local acceptance orchestration and clarified deployment safeguards.
- Unified task, preview, word/link/tag statistics, attachment, and embed interpretation on one Markdown body projection that masks fenced code, inline code, and HTML comments without losing source lines.
- Serialized Templater's internal render-only boundary and named its compatibility-sensitive create-note run mode.
- Bounded ICS source count, input bytes, event count, and concurrent reads.
- Clarified the interface-language setting in every supported locale, including the explicit Follow Obsidian choice.
- Refined settings guidance, tab navigation, and compact property-format controls.
- Restored warm note-index caches without rereading unchanged Vault files.
- Recorded exact-candidate desktop acceptance while keeping unavailable Templater and mobile-host coverage explicitly separate.

### Fixed

- Protected future-schema settings from destructive downgrade writes.
- Persisted the first-use guide marker only after the guide is actually displayed.
- Protected editor and deferred template writes from stale runtime operations.
- Stopped standalone Markdown punctuation from inflating word counts.

## 0.4.2

### Added

- Added lightweight opt-in index diagnostics.

## 0.4.1

### Fixed

- Restored the Chrono Notes product name and hardened the large-Vault performance gate.

## 0.4.0

### Changed

- Centralized runtime composition and added performance guardrails.
- Hardened immutable release publication, candidate binding, archive validation, settings recovery, and cache recovery.
- Hardened marketplace README links.

## 0.3.0

### Added

- Added property-date display and native settings integration.

### Changed

- Standardized README localization and community support documentation.
- Hardened runtime and release boundaries.

### Fixed

- Improved localized settings controls and property date/time editing and format handling.

## 0.2.2

### Changed

- Refined settings, calendar details, acceptance workflow, and internal module boundaries.

## 0.2.1

### Added

- Added persistent startup caching, unified extension events and previews, aligned periodic formats, and shared template configuration.

### Changed

- Simplified task progress controls, renamed the plugin, and standardized feedback and security channels.

### Fixed

- Hardened cache validation, calendar rendering, preview behavior, release handling, and settings migration.

## 0.2.0

### Added

- Added multilingual calendar extensions and a reproducible acceptance Vault.

### Fixed

- Preserved language autonyms and physical calendar status-slot placement.

## 0.1.2

### Changed

- Strengthened repository publishing and generalized calendar-extension positioning.

### Fixed

- Hardened ICS and host integration.

## 0.1.1

### Added

- Synchronized the calendar with periodic notes.

### Fixed

- Prevented mobile interval overflow overlap.

## 0.1.0

### Added

- Established the initial Chrono Notes baseline.
