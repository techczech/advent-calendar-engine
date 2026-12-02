import { type Day, type ScheduleEntry, londonMidnight } from "./calendar";
import { dayPath, escape } from "./shared.mjs";
import { type CalendarView, home, subscription } from "./view";

const xml = '<?xml version="1.0" encoding="UTF-8"?>\n';
const xmlText = (value: string) => escape(value.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\uFFFE\uFFFF]/g, ""));
const absolute = (origin: string, path: string) => origin + path;

export function rss(origin: string, calendar: CalendarView, days: Day[]) {
  const address = absolute(origin, home(calendar.slug));
  const items = [...days].reverse().map(day => {
    const url = xmlText(absolute(origin, dayPath(calendar.slug, day.day)));
    // These permalinks still resolve via the old address. Readers use their exact values as IDs.
    const guid = xmlText(absolute(origin, dayPath(calendar.id, day.day)));
    return `<item><title>${xmlText(day.title)}</title><description>${xmlText(day.summary)}</description><link>${url}</link><guid isPermaLink="true">${guid}</guid><pubDate>${londonMidnight(day.date).toUTCString()}</pubDate></item>`;
  });
  return `${xml}<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom"><channel>
<title>${xmlText(calendar.title)}</title>
<link>${xmlText(address)}</link>
<description>${xmlText(calendar.description ?? calendar.title)}</description>
<language>${calendar.readerLanguage}</language>
<atom:link href="${xmlText(address)}feed.xml" rel="self" type="application/rss+xml"/>
${items.join("\n")}
</channel></rss>`;
}

export function jsonFeed(origin: string, calendar: CalendarView, days: Day[]) {
  const address = absolute(origin, home(calendar.slug));
  return JSON.stringify({
    version: "https://jsonfeed.org/version/1.1",
    title: calendar.title,
    home_page_url: address,
    feed_url: address + "feed.json",
    description: calendar.description,
    language: calendar.readerLanguage,
    items: [...days].reverse().map(day => {
      const url = absolute(origin, dayPath(calendar.slug, day.day));
      const id = absolute(origin, dayPath(calendar.id, day.day));
      return { id, url, title: day.title, summary: day.summary, content_text: day.summary,
        date_published: londonMidnight(day.date).toISOString() };
    }),
  });
}

export function sitemap(origin: string, calendars: CalendarView<ScheduleEntry>[], visible: (calendar: CalendarView<ScheduleEntry>) => ScheduleEntry[]) {
  const paths = ["/"];
  for (const calendar of calendars) {
    paths.push(home(calendar.slug), subscription(calendar.slug));
    paths.push(...visible(calendar).map(day => dayPath(calendar.slug, day.day)));
  }
  return `${xml}<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${paths.map(path =>
    `  <url><loc>${xmlText(absolute(origin, path))}</loc></url>`).join("\n")}\n</urlset>`;
}
