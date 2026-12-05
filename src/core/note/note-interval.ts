import { DateTime } from "luxon";

import { toDateTime, type LocalDate } from "../periodic/periodic-date";

type NoteIntervalField = "start" | "end";

export type NoteIntervalIssue =
  | Readonly<{ reason: "missing-boundary"; field: NoteIntervalField | "both" }>
  | Readonly<{ reason: "invalid-type" | "invalid-value"; field: NoteIntervalField }>
  | Readonly<{ reason: "reversed-range"; field: "both" }>;

export interface NoteIntervalBoundary {
  readonly value: string;
  readonly date: LocalDate;
  readonly dateKey: string;
  readonly hasTime: boolean;
  readonly epochMillis: number;
}

export interface NoteInterval {
  readonly recognition: NoteIntervalRecognition;
  readonly start: NoteIntervalBoundary;
  readonly end: NoteIntervalBoundary;
  readonly dayCount: number;
}

export type NoteIntervalRecognition = "explicit" | "unmarked";

export type NoteIntervalParseFailure = NoteIntervalIssue & Readonly<{
  name: "NoteIntervalError";
  message: string;
}>;

export interface ParsedNoteInterval {
  readonly value: NoteInterval | null;
  readonly error: NoteIntervalParseFailure | null;
}

const EMPTY_RESULT: ParsedNoteInterval = Object.freeze({ value: null, error: null });
export const CHRONO_NOTES_PROPERTY = "chrono-notes";
export const CHRONO_NOTES_INTERVAL_VALUE = "interval";
const COMPLETE_DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/u;
const COMPLETE_DATE_TIME_PATTERN =
  /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2}(?:[.,]\d+)?)?(?:Z|[+-](?:[01]\d|2[0-3])(?::?[0-5]\d)?)?$/u;

export function parseNoteInterval(
  frontmatter: Readonly<Record<string, unknown>> | null,
): ParsedNoteInterval {
  if (frontmatter === null) return EMPTY_RESULT;
  const hasChronoNotes = Object.hasOwn(frontmatter, CHRONO_NOTES_PROPERTY);
  if (
    hasChronoNotes &&
    frontmatter[CHRONO_NOTES_PROPERTY] !== CHRONO_NOTES_INTERVAL_VALUE
  ) {
    return EMPTY_RESULT;
  }
  const hasStart = Object.hasOwn(frontmatter, "start");
  const hasEnd = Object.hasOwn(frontmatter, "end");
  if (!hasStart && !hasEnd && !hasChronoNotes) return EMPTY_RESULT;
  if (!hasStart || !hasEnd) {
    const field = !hasStart && !hasEnd ? "both" : hasStart ? "end" : "start";
    const missing = field === "both" ? "start and end" : field;
    return failure(
      { reason: "missing-boundary", field },
      `Interval frontmatter requires both start and end properties; missing ${missing}`,
    );
  }

  const start = parseBoundary(frontmatter.start, "start");
  if ("error" in start) return start.error;
  const end = parseBoundary(frontmatter.end, "end");
  if ("error" in end) return end.error;

  const calendarOrder = toDateTime(end.value.date).diff(
    toDateTime(start.value.date),
    "days",
  ).days;
  if (calendarOrder < 0 || start.value.epochMillis > end.value.epochMillis) {
    return failure(
      { reason: "reversed-range", field: "both" },
      "Interval start must not be later than end",
    );
  }

  return Object.freeze({
    value: Object.freeze({
      recognition: hasChronoNotes ? "explicit" : "unmarked",
      start: start.value,
      end: end.value,
      dayCount: Math.floor(calendarOrder) + 1,
    }),
    error: null,
  });
}

function parseBoundary(
  input: unknown,
  property: NoteIntervalField,
): Readonly<
  | { value: NoteIntervalBoundary }
  | { error: ParsedNoteInterval }
> {
  if (typeof input !== "string") {
    return { error: invalidBoundary("invalid-type", property, `Interval ${property} must be an ISO string`) };
  }
  const value = input.trim();
  if (value.length === 0) {
    return { error: invalidBoundary("invalid-value", property, `Interval ${property} must not be empty`) };
  }
  const hasTime = COMPLETE_DATE_TIME_PATTERN.test(value);
  if (!COMPLETE_DATE_PATTERN.test(value) && !hasTime) {
    return {
      error: invalidBoundary(
        "invalid-value",
        property,
        `Interval ${property} must be a complete ISO calendar date or date-time`,
      ),
    };
  }
  const parsed = DateTime.fromISO(value, { zone: "UTC", setZone: true });
  if (!parsed.isValid) {
    return { error: invalidBoundary("invalid-value", property, `Interval ${property} is not a valid ISO value`) };
  }
  const date = Object.freeze({
    year: parsed.year,
    month: parsed.month,
    day: parsed.day,
  });
  return Object.freeze({
    value: Object.freeze({
      value,
      date,
      dateKey: parsed.toFormat("yyyy-MM-dd"),
      hasTime,
      epochMillis: parsed.toMillis(),
    }),
  });
}

function invalidBoundary(
  reason: "invalid-type" | "invalid-value",
  field: NoteIntervalField,
  message: string,
): ParsedNoteInterval {
  return failure({ reason, field }, message);
}

function failure(issue: NoteIntervalIssue, message: string): ParsedNoteInterval {
  return Object.freeze({
    value: null,
    error: Object.freeze({ name: "NoteIntervalError", ...issue, message }),
  });
}
