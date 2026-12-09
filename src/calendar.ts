import { datePlus } from "./shared.mjs";

export interface ScheduleEntry {
  day: number;
  date: string;
  title: string;
  draft?: true;
}

export interface Day extends ScheduleEntry {
  subtitle?: string;
  summary: string;
  kind: "song" | "video" | "article";
  door: { icon?: string; image?: string };
  media: {
    youtube?: { id: string; start?: number; end?: number };
    audio?: string;
    video?: string;
    captions?: string;
    captionWords?: string;
    poster?: string;
    timing?: "audio" | "youtube";
    duration?: string;
  };
  links: { title: string; url: string }[];
  files: Record<string, number>;
}

export interface Calendar<Entry extends ScheduleEntry = Day> {
  id: string;
  title: string;
  language: "cs" | "en";
  readerLanguage: "cs" | "en";
  uiLanguages?: ("cs" | "en")[];
  start: string;
  days: number;
  timezone: "Europe/London";
  view: "calendar" | "gallery";
  kindDefault: Day["kind"] | "gallery";
  palette: "midnight-gold" | "teal-copper";
  description?: string;
  credits?: string;
  entries: Entry[];
}

const timezone = "Europe/London";
const london = new Intl.DateTimeFormat("en-GB", {
  timeZone: timezone, year: "numeric", month: "2-digit", day: "2-digit",
});
const londonOffset = new Intl.DateTimeFormat("en-GB", { timeZone: timezone, timeZoneName: "longOffset" });

export function londonDate(now: Date) {
  const parts = Object.fromEntries(london.formatToParts(now).map(({ type, value }) => [type, value]));
  return `${parts.year}-${parts.month}-${parts.day}`;
}

export function londonMidnight(date: string) {
  const utcMidnight = new Date(date + "T00:00:00Z");
  // London changes its clocks after midnight, so this also works on transition dates.
  const offset = londonOffset.formatToParts(utcMidnight).find(part => part.type === "timeZoneName")!.value;
  return new Date(date + "T00:00:00" + (offset === "GMT" ? "Z" : offset.slice(3)));
}

export function displayDate(date: string, language: Calendar["readerLanguage"]) {
  return new Intl.DateTimeFormat(language === "cs" ? "cs-CZ" : "en-GB", {
    timeZone: "UTC", weekday: "long", day: "numeric", month: "long", year: "numeric",
  }).format(new Date(date + "T00:00:00Z"));
}

export function openEntries<T extends ScheduleEntry>(calendar: Calendar<T>, through: string, includeDrafts = false) {
  return calendar.entries.filter(day => (includeDrafts || !day.draft) && (calendar.view === "gallery" || day.date <= through));
}

export function calendarOrder(calendar: Calendar<ScheduleEntry>, today: string) {
  if (calendar.view === "gallery") return 3;
  if (today < calendar.start) return 1;
  return today <= datePlus(calendar.start, calendar.days - 1) ? 0 : 2;
}
