import { compareLocalDate, toLocalDate, toDateTime, type LocalDate } from "../../core/periodic/periodic-date";
import type { IntervalNoteItem } from "./interval-note-query";
import type { IntervalNoteIssueRef } from "../notes/note-index-projections";

export type IntervalListScope = "all" | "month" | "year";
export type IntervalListSort = "start-asc" | "start-desc";

export interface IntervalListOptions {
  readonly query: string;
  readonly scope: IntervalListScope;
  readonly sort: IntervalListSort;
  readonly referenceDate: LocalDate;
}

export function filterIntervalNoteItems(
  items: readonly IntervalNoteItem[],
  options: IntervalListOptions,
): readonly IntervalNoteItem[] {
  const query = options.query.trim().toLocaleLowerCase();
  const reference = toDateTime(options.referenceDate);
  const period = options.scope === "all" ? null : options.scope;
  const scopeStart = period === null ? null : toLocalDate(reference.startOf(period));
  const scopeEnd = period === null ? null : toLocalDate(reference.endOf(period));
  const direction = options.sort === "start-desc" ? -1 : 1;
  const filtered = items.filter((item) => matchesIntervalSearch(item, query) &&
    (scopeStart === null || scopeEnd === null || (
      compareLocalDate(item.end.date, scopeStart) >= 0 &&
      compareLocalDate(item.start.date, scopeEnd) <= 0
    )));
  filtered.sort((left, right) =>
    direction * compareLocalDate(left.start.date, right.start.date) ||
    direction * compareLocalDate(left.end.date, right.end.date) ||
    left.title.localeCompare(right.title) ||
    left.path.localeCompare(right.path));
  return Object.freeze(filtered);
}

export function filterIntervalNoteIssues(
  issues: readonly IntervalNoteIssueRef[],
  search: string,
): readonly IntervalNoteIssueRef[] {
  const query = search.trim().toLocaleLowerCase();
  return query === "" ? issues : Object.freeze(issues.filter((issue) =>
    matchesIntervalSearch(issue, query)));
}

function matchesIntervalSearch(
  item: Pick<IntervalNoteItem, "title" | "path">,
  query: string,
): boolean {
  return query === "" || `${item.title}\n${item.path}`.toLocaleLowerCase().includes(query);
}
