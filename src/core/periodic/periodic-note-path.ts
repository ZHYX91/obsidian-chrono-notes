import {
  getPeriodAnchor,
  isSameLocalDate,
  PERIODIC_NOTE_TYPES,
  toDateTime,
  toLocalDate,
  type LocalDate,
  type PeriodicNoteType,
  type WeekStartDay,
} from "./periodic-date";
import { formatPeriodDate, parsePeriodDates } from "./period-format";
import { parseMomentFormat, quoteMomentLiteral, splitMomentFormat } from "./moment-format";

export interface PeriodicNotePathRule {
  readonly noteType: PeriodicNoteType;
  readonly pattern: string;
  readonly pathLocale?: string | undefined;
  readonly weekStartDay?: WeekStartDay | undefined;
}

export interface PeriodicNotePathOptions {
  readonly locale: string;
  readonly weekStartDay: WeekStartDay;
}

export interface PeriodicNotePathMatch {
  readonly noteType: PeriodicNoteType;
  readonly date: LocalDate;
}

export type PeriodicNotePathResolution =
  | Readonly<{ status: "unavailable"; path: null }>
  | Readonly<{ status: "valid"; path: string }>
  | Readonly<{ status: "conflict"; path: string }>;

type PeriodicNotePathConfiguration = Readonly<Record<
  PeriodicNoteType, Omit<PeriodicNotePathRule, "noteType"> & { readonly enabled: boolean }
>>;

export function getEnabledPeriodicNotePathRules(
  notes: PeriodicNotePathConfiguration,
): readonly PeriodicNotePathRule[] {
  return PERIODIC_NOTE_TYPES.filter((noteType) => notes[noteType].enabled)
    .map((noteType) => {
      const { pattern, pathLocale, weekStartDay } = notes[noteType];
      return { noteType, pattern, pathLocale, weekStartDay };
    });
}

export function resolvePeriodicNotePath(
  selectedDate: LocalDate,
  rule: PeriodicNotePathRule,
  options: PeriodicNotePathOptions,
  enabledRules: readonly PeriodicNotePathRule[],
): PeriodicNotePathResolution {
  const path = formatPeriodicNotePath(selectedDate, rule, options);
  if (path === null) return { status: "unavailable", path: null };
  return {
    status: hasConflictingPeriodicNotePath(path, rule.noteType, options, enabledRules) ? "conflict" : "valid",
    path,
  };
}

function hasConflictingPeriodicNotePath(
  path: string,
  noteType: PeriodicNoteType,
  options: PeriodicNotePathOptions,
  enabledRules: readonly PeriodicNotePathRule[],
): boolean {
  return enabledRules.some((other) => other.noteType !== noteType &&
    parsePeriodicNotePath(path, other, options) !== null);
}

export function formatPeriodicNotePath(
  selectedDate: LocalDate,
  rule: PeriodicNotePathRule,
  options: PeriodicNotePathOptions,
): string | null {
  if (!hasPeriodIdentity(rule)) return null;

  try {
    const anchor = getPeriodAnchor(selectedDate, rule.noteType, rule.weekStartDay ?? options.weekStartDay);
    const formatted = formatAnchor(anchor, rule, options);
    if (formatted === null) return null;
    const parsedAnchor = parsePathAnchor(formatted, rule, options);
    return parsedAnchor !== null && isSameLocalDate(parsedAnchor, anchor) ? formatted + ".md" : null;
  } catch {
    return null;
  }
}

export function parsePeriodicNotePath(
  path: string,
  rule: PeriodicNotePathRule,
  options: PeriodicNotePathOptions,
): LocalDate | null {
  if (!hasPeriodIdentity(rule) || !/\.md$/iu.test(path)) return null;

  try {
    return parsePathAnchor(path.slice(0, -3), rule, options);
  } catch {
    return null;
  }
}

function parsePathAnchor(
  text: string,
  rule: PeriodicNotePathRule,
  options: PeriodicNotePathOptions,
): LocalDate | null {
  const candidates = parsePeriodDates(text, rule.pattern, resolvePathLocale(rule), rule.noteType);
  let match: LocalDate | null = null;
  for (const candidate of candidates) {
    const anchor = getPeriodAnchor(toLocalDate(candidate), rule.noteType, rule.weekStartDay ?? options.weekStartDay);
    if (formatAnchor(anchor, rule, options) !== text) continue;
    if (match !== null && !isSameLocalDate(anchor, match)) return null;
    match = anchor;
  }
  return match;
}

function formatAnchor(
  anchor: LocalDate,
  rule: PeriodicNotePathRule,
  options: PeriodicNotePathOptions,
): string | null {
  const start = toDateTime(anchor);
  const filenameDate = rule.noteType === "weekly" && (rule.weekStartDay ?? options.weekStartDay) === "sunday"
    ? start.plus({ days: 1 }) : start;
  return formatPeriodDate(filenameDate.setLocale(resolvePathLocale(rule)), rule.pattern, "date", anchor.year);
}

function resolvePathLocale(rule: PeriodicNotePathRule): string {
  return rule.pathLocale?.trim() || "en";
}

/** Every pattern must identify its note period, including patterns without DEC/CEN. */
function hasPeriodIdentity(rule: PeriodicNotePathRule): boolean {
  if (rule.pattern.trim().length === 0) return false;
  const parts = parseMomentFormat(rule.pattern, "date");
  if (parts === null) return false;
  const tokens = new Set(parts.map((part) => part.token));
  const year = tokens.has("YYYY") || tokens.has("YY");
  const month = ["M", "MM", "MMM", "MMMM"].some((token) => tokens.has(token));
  const day = tokens.has("D") || tokens.has("DD");
  const week = (tokens.has("GGGG") || tokens.has("GG")) &&
    (tokens.has("W") || tokens.has("WW"));
  const weekday = tokens.has("ddd") || tokens.has("dddd");
  switch (rule.noteType) {
    case "daily": return (year && month && day) || (week && weekday);
    case "weekly": return (year && month && day) || week;
    case "monthly": return year && month;
    case "quarterly": return year && (month || tokens.has("Q"));
    case "yearly": return year;
    case "decadal": return tokens.has("DEC") || year;
    case "century": return tokens.has("CEN") || year;
  }
}

/** A file is recognized only when it belongs to one periodic note type. */
export function findPeriodicNotePathMatch(
  path: string,
  rules: readonly PeriodicNotePathRule[],
  options: PeriodicNotePathOptions,
): PeriodicNotePathMatch | null {
  let match: PeriodicNotePathMatch | null = null;
  for (const rule of rules) {
    const date = parsePeriodicNotePath(path, rule, options);
    if (date === null) continue;
    if (match !== null && match.noteType !== rule.noteType) return null;
    match = Object.freeze({ noteType: rule.noteType, date });
  }
  return match;
}

/** Match an unresolved link only when its complete trailing segments identify one enabled period. */
export function matchMissingPeriodicLink(
  linkPath: string,
  rules: readonly (PeriodicNotePathRule & { readonly enabled: boolean })[],
  options: PeriodicNotePathOptions,
): (PeriodicNotePathMatch & { readonly path: string }) | Readonly<{ conflict: true; path: string }> | null {
  const stem = /\.md$/iu.test(linkPath) ? linkPath.slice(0, -3) : linkPath;
  const segments = stem.split("/");
  if (segments.some((segment) => !segment || segment === "." || segment === "..")) return null;

  const suffixPath = `${stem}.md`;
  let match: (PeriodicNotePathMatch & { readonly path: string }) | null = null;
  const enabledRules = rules.filter((rule) => rule.enabled);
  for (const rule of enabledRules) {
    const pattern = getTrailingPathPattern(rule.pattern, segments.length);
    if (pattern === null) continue;
    const date = parsePeriodicNotePath(suffixPath, { ...rule, pattern }, options);
    if (date === null) continue;
    const path = formatPeriodicNotePath(date, rule, options);
    if (path === null || (path !== suffixPath && !path.endsWith(`/${suffixPath}`))) continue;
    // Keep an ordinary ambiguous link in Obsidian's own navigation. Claim a
    // conflict only when the suffix resolves to one path shared by note types.
    if (match !== null && match.path !== path) return null;
    match = Object.freeze({ noteType: rule.noteType, date, path });
  }
  return match !== null && hasConflictingPeriodicNotePath(match.path, match.noteType, options, enabledRules)
    ? Object.freeze({ conflict: true, path: match.path })
    : match;
}

function getTrailingPathPattern(pattern: string, segmentCount: number): string | null {
  const parts = splitMomentFormat(pattern);
  if (parts === null) return null;
  // A folder suggestion can quote several segments together, e.g. [Projects/Journal].
  // Preserve their literal meaning even if the requested suffix starts inside the brackets.
  const segments = parts.map((part) => part.token === null
    ? part.value.split("/").map(quoteMomentLiteral).join("/")
    : part.value).join("").split("/");
  return segments.length < segmentCount ? null : segments.slice(-segmentCount).join("/");
}
