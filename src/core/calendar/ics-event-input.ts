import ICAL from "ical.js";

type Component = InstanceType<typeof ICAL.Component>;
type EventInput = Component | "cancelled" | "recurring" | "invalid";

export interface IcsTimezoneInput {
  readonly lines: string[];
  readonly tzidLines: string[];
}

type ScopedComponent = {
  readonly depth: number;
  readonly lines: string[];
} & ({ readonly kind: "vevent" } | ({ readonly kind: "vtimezone" } & IcsTimezoneInput));

/** Keep component boundaries at source scope and property decoding at component scope. */
export function separateIcsComponents(unfolded: string): {
  calendar: string;
  events: EventInput[];
  timezones: IcsTimezoneInput[];
} {
  const stack: string[] = [];
  const calendar: string[] = [];
  const events: EventInput[] = [];
  const timezones: IcsTimezoneInput[] = [];
  let component: ScopedComponent | null = null;
  for (const line of unfolded.split(/\r\n|\n|\r/u)) {
    if (line.length === 0) continue;
    const marker = /^(BEGIN|END):([A-Z0-9-]+)$/iu.exec(line);
    if (marker === null) {
      if (component === null) calendar.push(line);
      else if (component.kind === "vtimezone") {
        component.lines.push(line);
        if (stack.length === component.depth && /^TZID[;:]/iu.test(line)) component.tzidLines.push(line);
      } else if (stack.length === component.depth) component.lines.push(line);
      continue;
    }
    const name = marker[2]!.toLowerCase();
    if (marker[1]!.toUpperCase() === "BEGIN") {
      if (component?.kind === "vtimezone") component.lines.push(line);
      else if (component === null) {
        const insideCalendar = stack.length === 1 && stack[0] === "vcalendar";
        const depth = stack.length + 1;
        if (name === "vtimezone" && insideCalendar) {
          component = { kind: "vtimezone", depth, lines: [line], tzidLines: [] };
        } else {
          calendar.push(line);
          if (name === "vevent" && (stack.length === 0 || insideCalendar)) {
            component = { kind: "vevent", depth, lines: [] };
          }
        }
      }
      stack.push(name);
    } else {
      if (stack.at(-1) !== name) throw new Error("Mismatched ICS component boundaries");
      if (component?.kind === "vtimezone") {
        component.lines.push(line);
        if (component.depth === stack.length) {
          timezones.push(component);
          component = null;
        }
      } else {
        if (component !== null && component.depth === stack.length) {
          events.push(parseEventProperties(component.lines));
          component = null;
        }
        if (component === null) calendar.push(line);
      }
      stack.pop();
    }
  }
  if (stack.length !== 0) throw new Error("Unclosed ICS component");
  return { calendar: calendar.join("\r\n"), events, timezones };
}

function parseEventProperties(lines: readonly string[]): EventInput {
  try {
    const status = lines.find((line) => /^STATUS[;:]/iu.test(line));
    if (status !== undefined &&
      String(ICAL.Property.fromString(status).getFirstValue()).toUpperCase() === "CANCELLED") {
      return "cancelled";
    }
    // Import only one-off events. An override is part of a recurring series
    // even when the source omits the parent event or recurrence rules.
    if (lines.some((line) => /^(RRULE|RDATE|RECURRENCE-ID)[;:]/iu.test(line))) return "recurring";
    const component = new ICAL.Component("vevent");
    for (const line of lines) {
      const property = ICAL.Property.fromString(line);
      if (property.name === "dtstart" || property.name === "dtend" || property.name === "duration") {
        if (component.hasProperty(property.name) || !validTimeField(line, property)) return "invalid";
      }
      component.addProperty(property);
    }
    return component;
  } catch {
    return "invalid";
  }
}

// RFC 5545 duration components have a fixed order. Weeks stand alone.
const DURATION = /^[+-]?P(?:\d+W|\d+D|(?:\d+D)?T(?:\d+H(?:\d+M(?:\d+S)?)?|\d+M(?:\d+S)?|\d+S))$/u;

export function getIcsPropertyValue(line: string): string | undefined {
  // A quoted parameter may contain colons before the property value.
  return /^(?:[^":]|"[^"]*")*:(.*)$/u.exec(line)?.[1];
}

function validTimeField(line: string, property: InstanceType<typeof ICAL.Property>): boolean {
  // jCal may already have dropped an offset or trailing data.
  const raw = getIcsPropertyValue(line);
  if (raw === undefined) return false;
  if (property.name === "duration") return property.type === "duration" && DURATION.test(raw);
  const tzid = property.getFirstParameter("tzid");
  if (property.type === "date") return tzid === undefined && /^\d{8}$/u.test(raw);
  return property.type === "date-time" && /^\d{8}T\d{6}Z?$/u.test(raw) &&
    !(raw.endsWith("Z") && tzid !== undefined);
}
