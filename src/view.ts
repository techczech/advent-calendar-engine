import type { Calendar, Day, ScheduleEntry } from "./calendar";
import { icon } from "./icons.mjs";
import { labels } from "./labels";
import { escape, skinFor } from "./shared.mjs";
import type { SceneName } from "./scenes/index.mjs";
export { skinFor };

export type Language = Calendar["readerLanguage"];
export type Skin = "songs" | "ai" | "foods";
export type CalendarData<Entry extends ScheduleEntry = DayView> = Calendar<Entry> & { titleLocal?: string; skin?: Skin; scene?: SceneName };
export type CalendarView<Entry extends ScheduleEntry = DayView> = CalendarData<Entry> & { slug: string };
export type HubEntry = ScheduleEntry & { coverImage?: string };
export type DayView = Day & {
  door: Day["door"] & { category?: string; iconSvg?: string };
  images?: { file: string; alt: string; caption?: string; credit: string; licence: string; source_url?: string }[];
  preview?: {
    openingHtml: string;
    stanza?: { language: string; lines: string[]; translationLanguage?: string; translations?: string[] };
  };
};

export type ExternalCalendar = {
  id: string; title: string; year: number; madeWith: string; sourceUrl: string; description: string; live: boolean;
};
export type EarlierYear = { slug: string; year: number; title: string };

export const home = (slug: string) => `/${slug}/`;
export const subscription = (slug: string) => home(slug) + "subscribe/";

export function coverIcon(calendar: CalendarView<ScheduleEntry>) {
  return ({ songs: "music", ai: "puzzle", foods: "gallery" } as const)[skinFor(calendar)];
}

export function category(day: DayView, lang: Language): string {
  return day.door.category ?? (day.kind === "article" ? "" : labels(lang)[day.kind]);
}

export function medallion(name: string): string {
  return `<span class="medallion">${icon(name)}</span>`;
}

export function doorMedallion(day: DayView): string {
  const fallback = ({ song: "music", video: "video", article: "book-open" } as const)[day.kind];
  return `<span class="medallion">${day.door.iconSvg ?? icon(day.door.icon ?? fallback, fallback)}</span>`;
}

export function localPath(path: string, lang?: Language) {
  return lang ? `${path}?lang=${lang}` : path;
}

export function shortDate(date: string, lang: Language) {
  return new Intl.DateTimeFormat(lang === "cs" ? "cs-CZ" : "en-GB", {
    timeZone: "UTC", weekday: "short", day: "numeric", month: "short",
  }).format(new Date(date + "T00:00:00Z"));
}

export function heart(path: string, lang: Language, extra = "") {
  const title = escape(labels(lang).favourite);
  return `<button type="button" class="icon-button heart ${extra}" aria-label="${title}" title="${title}" aria-pressed="false" data-heart="${escape(path)}" hidden>${icon("heart")}</button>`;
}
