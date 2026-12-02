import { datePlus, dayPath } from "./shared.mjs";

type Schedule = { id: string; slug: string; title: string; start: string; days: number; timezone: "Europe/London" };

function text(value: string) {
  return value.replace(/\\/g, "\\\\").replace(/\r\n|\r|\n/g, "\\n").replace(/[;,]/g, "\\$&");
}

function fold(line: string) {
  const encoder = new TextEncoder();
  let result = "";
  let bytes = 0;
  for (const char of line) {
    const length = encoder.encode(char).length;
    if (bytes + length > 75) {
      result += "\r\n ";
      bytes = 1;
    }
    result += char;
    bytes += length;
  }
  return result;
}

// London's March and October transitions for the Gregorian schedules this engine publishes.
const london = [
  "BEGIN:VTIMEZONE", "TZID:Europe/London",
  "BEGIN:DAYLIGHT", "DTSTART:19960331T010000", "RRULE:FREQ=YEARLY;BYMONTH=3;BYDAY=-1SU",
  "TZOFFSETFROM:+0000", "TZOFFSETTO:+0100", "TZNAME:BST", "END:DAYLIGHT",
  "BEGIN:STANDARD", "DTSTART:19961027T020000", "RRULE:FREQ=YEARLY;BYMONTH=10;BYDAY=-1SU",
  "TZOFFSETFROM:+0100", "TZOFFSETTO:+0000", "TZNAME:GMT", "END:STANDARD", "END:VTIMEZONE",
];

export const defaultCalendarTime = "08:00";

export function calendarFile({ id, slug, title, start, days, timezone }: Schedule, origin: string, now: Date, options?: URLSearchParams) {
  const time = options?.get("time") ?? "";
  const localTime = /^(?:[01]\d|2[0-3]):[0-5][05]$/.test(time) ? time : defaultCalendarTime;
  const startTime = localTime.replace(":", "") + "00";
  const alarm = options?.get("alarm") === "1";
  const stamp = now.toISOString().replace(/[-:]|\.\d{3}/g, "");
  const lines = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Advent Calendars//Door schedule//EN", "CALSCALE:GREGORIAN", ...london];
  for (let day = 1; day <= days; day++) {
    const date = datePlus(start, day - 1).replace(/-/g, "");
    const url = origin + dayPath(slug, day);
    const uid = origin + dayPath(id, day);
    const summary = text(`${title}: door ${day}`);
    lines.push("BEGIN:VEVENT", `UID:${uid}`, `DTSTAMP:${stamp}`, `DTSTART;TZID=${timezone}:${date}T${startTime}`, "DURATION:PT15M",
      `SUMMARY:${summary}`, `URL:${url}`);
    if (alarm) lines.push("BEGIN:VALARM", "ACTION:DISPLAY", "TRIGGER:PT0S", `DESCRIPTION:${summary}`, "END:VALARM");
    lines.push("END:VEVENT");
  }
  return [...lines, "END:VCALENDAR", ""].map(fold).join("\r\n");
}
