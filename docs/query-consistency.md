---
source_language: zh-CN
translation_of: query-consistency.zh-CN.md
translation_status: synced
---

# Calendar query consistency

## 1. Single rules

Periodic-note queries and dependency collection share one path resolution with all enabled rules, including each rule's `pathLocale` and the weekly note convention. Interface language has no effect on path identity. Memo dependencies include all enabled rules, since changing even a period outside the active view can resolve a path conflict in that view.

Month, week, year and century requests prepare their path lookups once. Rebuilding a view from the same request reuses the resolved paths. An index notification checks the current entries at uniquely assigned paths, including Markdown extension variants, and the index readiness before notifying the view.

The range list, calendar queries, and calendar cache dependencies share `isIntervalNoteInScope()`. Valid explicitly marked `chrono-notes: interval` notes are visible throughout the Vault; scan folders constrain only unmarked compatibility notes. An empty scan folder does not exclude explicit ranges. Other explicit markers are already excluded during parsing and must not re-enter as unmarked ranges.

## 2. Creation and scanning

New range notes write the explicit range marker. Their destination must satisfy the existing creation configuration requirements, but need not be inside the unmarked-note scan folder. An empty or missing scan folder may produce a diagnostic, but must not replace a valid creation action with a settings action. A missing creation destination still requires setup.

## 3. Cache and memory

NoteIndex is the sole derived note index. Query caches retain immutable index entries and dependency references, never reread the Vault, and own no second copy of note facts. NoteIndex live no-op detection retains fixed-size canonical-document fingerprints rather than long-lived body or frontmatter strings for that detection. Persistent caching stores only discardable derived data.

`NoteIndexCacheWriter` serializes cache writes separately from query publication. An unchanged restart skips the write unless the local cache needs upgrading or compaction. After a live edit, the Obsidian adapter persists the affected paths.

A folder notification updates all affected Markdown paths together. On a move, subscribers see the old descendants disappear with the index already marked as indexing when it discovers new paths. The index returns to ready after the pending reads finish.

The year store prepares grid geometry and canonical paths once per request. An unrelated note edit checks the entries at those paths. Only month and week views subscribe to ICS updates. Selecting another day in the displayed week reuses the weekly query. When day details change, the query reuses the complete task list if the seven task buckets and the date used to calculate overdue status still match. The UI renders one page at a time and preserves the total count. Month selected-day details reuse the same queried day. Pending and error feedback is local interaction state keyed by complete task identity and cannot replace the indexed checkbox or due date.

Month and week views allocate only the configured number of visible range-note lanes. Later ranges reuse the lowest available visible lane. The overflow list retains every hidden note in index order. Lane allocation, range filtering and sorting all use the civil dates written in the note, including for timestamps with an explicit offset. Each Month row shares its previous result only when the prefix of ranges starting no later than that row is unchanged.

Month and week requests reuse their visible range-note references while the interval projection stays unchanged. The range-note list searches and sorts the complete result, and shows up to 100 matches per page.

## 4. Regression verification

`calendar-query-consistency.test.ts` compares cached business values with direct selector results. Provenance version fields are excluded from the business comparison; all other values must agree. Tests cover non-English paths across periodic-note types, modifications and deletions while readiness remains ready, and month/week updates to out-of-scope explicit range boundaries, moves, deletions, and marker changes. React regressions keep each view open while changing only its path language and require immediate note-state updates in Month, Week, Year, and Century. `interval-list-setup.test.ts` independently verifies that unmarked scanning does not block creation eligibility.

Full verification still requires `npm run check` and editing, moving, and deleting notes while the calendar remains open in real Obsidian, observing previews, statistics, and Gantt updates. Source tests do not substitute for host interaction verification.
