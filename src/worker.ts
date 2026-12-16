import { type Calendar, type ScheduleEntry, calendarOrder, londonDate, openEntries } from "./calendar";
import { calendarFile } from "./calendar-file";
import { embedCard } from "./cards";
import { type CalendarData, type CalendarView, type ExternalCalendar, type HubEntry, home, subscription } from "./view";
import { jsonFeed, rss, sitemap } from "./feeds";
import { labels } from "./labels";
import { mediaResponse } from "./media";
import * as pages from "./pages";
import { calendarSocial, socialImage } from "./presentation";
import { calendarIdPattern, datePlus, dayPath, mediaPathPattern, padded, validDate } from "./shared.mjs";

export interface Env {
  ASSETS: { fetch(request: Request): Promise<Response> };
  PREVIEW_OPEN_UNTIL?: string;
}

interface Site {
  title: string;
  calendars: string[] | "all";
  slugs?: Record<string, string>;
}

interface Sites {
  hosts: Record<string, Site>;
  default: Site;
}

const fresh = "public, max-age=0, must-revalidate";
const internalOrigin = "https://assets.internal";
const xml = "application/xml; charset=utf-8";
// frame-src also applies to redirects inside a frame: myadvent's public links answer 302 to a second host.
const frameRedirects: Record<string, string> = { "https://calendar.myadvent.net": "https://app.myadvent.net" };

function frameSources(source: string) {
  const { origin } = new URL(source);
  return Object.hasOwn(frameRedirects, origin) ? `${origin} ${frameRedirects[origin]}` : origin;
}

const validators = ["range", "if-range", "if-none-match", "if-modified-since", "if-match", "if-unmodified-since"];

async function asset(env: Env, path: string, request?: Request) {
  const headers = new Headers();
  if (request) {
    for (const key of validators) {
      const value = request.headers.get(key);
      if (value !== null) headers.set(key, value);
    }
  }
  return env.ASSETS.fetch(new Request(internalOrigin + path, { method: request?.method ?? "GET", headers }));
}

async function assetJson<T>(env: Env, path: string): Promise<T | undefined> {
  const response = await asset(env, path);
  return response.status === 200 ? response.json() : undefined;
}

function fragmentMediaPaths(html: string, id: string, day: number, destination: string) {
  const source = dayPath(id, day);
  if (destination === source) return html;
  // Built fragments are shared by all hosts. Change the generated day media attributes at render time.
  return html.replace(new RegExp(`( (?:src|href|poster|data-caption-words)=")${source}`, "g"), `$1${destination}`);
}

export async function handleRequest(request: Request, env: Env, now: Date): Promise<Response> {
  const url = new URL(request.url);
  const today = londonDate(now);
  const preview = validDate(env.PREVIEW_OPEN_UNTIL) ? env.PREVIEW_OPEN_UNTIL : undefined;
  const through = preview && preview > today ? preview : today;
  const visible = <T extends ScheduleEntry>(calendar: Calendar<T>) => openEntries(calendar, through, Boolean(preview));
  const reveal = /^\/[^/]+(?:\/[^/]+)?\/reveal(?:\/|$)/.test(url.pathname);
  const cache = preview || reveal ? "no-store" : fresh;

  function response(body: BodyInit | null, type: string, status = 200, cacheControl = cache, headers = new Headers()) {
    headers.set("content-type", type);
    headers.set("cache-control", cacheControl);
    headers.set("x-content-type-options", "nosniff");
    if (reveal) headers.set("x-robots-tag", "noindex, nofollow");
    else if (preview) headers.set("x-robots-tag", "noindex");
    return new Response(request.method === "HEAD" ? null : body, { status, headers });
  }
  const plain = "text/plain; charset=utf-8";
  const missing = () => response("Not found\n", plain, 404, "no-store");
  if (/^\/_(?:data|days)(?:\/|$)/.test(url.pathname)) return missing();
  if (request.method !== "GET" && request.method !== "HEAD") {
    return response("Method not allowed\n", plain, 405, "no-store", new Headers({ allow: "GET, HEAD" }));
  }

  const { pathname, origin } = url;
  if (pathname === "/robots.txt") {
    return response(preview ? "User-agent: *\nDisallow: /\n" : `User-agent: *\nAllow: /\nDisallow: /*/reveal/\nSitemap: ${origin}/sitemap.xml\n`, plain);
  }
  const sites = await assetJson<Sites>(env, "/_data/sites.json");
  if (!sites) return response("Site configuration unavailable\n", plain, 503, "no-store");
  const host = url.hostname.replace(/\.$/, "");
  const site = Object.hasOwn(sites.hosts, host) ? sites.hosts[host] : sites.default;
  const allowed = (id: string) => site.calendars === "all" || site.calendars.includes(id);
  const slugFor = (id: string) => site.slugs && Object.hasOwn(site.slugs, id) ? site.slugs[id] : id;
  const locale = url.searchParams.get("lang");
  let lang: "en" | "cs" | undefined = locale === "en" || locale === "cs" ? locale : undefined;
  const svg = "image/svg+xml; charset=utf-8";
  const cardPath = (slug?: string) => slug ? home(slug) + "social.svg" : "/social.svg";

  // Calendars that are not live are left out of a production build; this also hides them if preview assets reach production.
  const externalCalendars = async () => (await assetJson<ExternalCalendar[]>(env, "/_data/external.json") ?? [])
    .filter(calendar => calendar.live || preview);

  // The row appears on the newest calendar of a configured host. The default host borrows the grouping of those hosts.
  async function earlierYears(current: CalendarData) {
    const family = new Set(site.calendars !== "all" ? site.calendars
      : Object.values(sites!.hosts).flatMap(item => item.calendars !== "all" && item.calendars.includes(current.id) ? item.calendars : []));
    family.delete(current.id);
    if (!family.size) return [];
    const year = (start: string) => Number(start.slice(0, 4));
    const native = (await assetJson<CalendarData<HubEntry>[]>(env, "/_data/index.json") ?? [])
      .filter(item => family.has(item.id)).map(item => ({ id: item.id, title: item.title, year: year(item.start) }));
    const related = [...native, ...(await externalCalendars()).filter(item => family.has(item.id))];
    const currentYear = year(current.start);
    if (related.some(item => item.year > currentYear)) return [];
    return related
      .filter(item => item.year < currentYear)
      .sort((a, b) => b.year - a.year)
      .map(({ id, title, year }) => ({ slug: slugFor(id), title, year }));
  }

  function html(path: string, title: string, body: string, options: {
    calendar?: CalendarView<ScheduleEntry>; hubCalendars?: CalendarView<HubEntry>[];
    description?: string; image?: string; locked?: boolean; embed?: boolean; noindex?: boolean; frame?: string;
  } = {}) {
    const { calendar, description, image, locked, embed, frame } = options;
    const theme = url.searchParams.get("theme");
    const headers = new Headers({
      "content-security-policy": `default-src 'self'; object-src 'none'; base-uri 'none'; form-action 'none'; script-src 'self' https://www.youtube.com https://static.cloudflareinsights.com; frame-src https://www.youtube-nocookie.com${frame ? " " + frame : ""}; img-src 'self' https://i.ytimg.com; style-src 'self' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com`,
      "referrer-policy": "strict-origin-when-cross-origin",
    });
    return response(pages.page(title, body, {
      calendar, hubCalendars: options.hubCalendars, lang, embed, theme: embed && (theme === "light" || theme === "dark") ? theme : undefined, siteTitle: site.title, url: origin + path,
      description: description ?? calendar?.description ?? calendar?.title ?? site.title,
      image: origin + (image ?? cardPath(calendar?.slug)),
      robots: reveal ? "noindex, nofollow" : preview || locked || options.noindex ? "noindex" : undefined,
    }), "text/html; charset=utf-8", 200, locked ? "no-store" : cache, headers);
  }

  if (pathname === cardPath()) return response(socialImage(site.title, "songs", 6), svg);
  if (["/", "/llms.txt", "/sitemap.xml"].includes(pathname)) {
    const index = await assetJson<CalendarData<HubEntry>[]>(env, "/_data/index.json");
    if (!index) return response("Calendar index unavailable\n", plain, 503, "no-store");
    const calendars = index.filter(calendar => allowed(calendar.id))
      .map(calendar => ({ ...calendar, slug: slugFor(calendar.id) }));
    if (pathname === "/") {
      calendars.sort((a, b) => calendarOrder(a, today) - calendarOrder(b, today) ||
        b.start.localeCompare(a.start) || a.title.localeCompare(b.title));
      return html("/", site.title, pages.hub(site.title, calendars, today, visible, lang), {
        hubCalendars: calendars,
        description: calendars.length ? calendars.map(calendar => calendar.title).join(" · ") : site.title,
      });
    }
    if (pathname === "/sitemap.xml") return response(sitemap(origin, calendars, visible), xml);
    const links = calendars.map(calendar => {
      const address = origin + home(calendar.slug);
      return `- ${calendar.title.replace(/\s+/g, " ")}: ${address} (RSS: ${address}feed.xml, JSON Feed: ${address}feed.json)`;
    });
    return response(`# ${site.title.replace(/\s+/g, " ")}\n\n${links.join("\n")}\n`, plain);
  }

  // External calendars are matched on the whole address first, because a slug can have two segments (2025/apps).
  const address = /^\/([a-z0-9-]+(?:\/[a-z0-9-]+)?)\/?$/.exec(pathname)?.[1];
  if (address) {
    const found = (await externalCalendars()).find(item => allowed(item.id) && (address === slugFor(item.id) || address === item.id));
    if (found) {
      const path = home(slugFor(found.id));
      if (address !== slugFor(found.id)) {
        url.pathname = path;
        return response(null, plain, 301, cache, new Headers({ location: url.href }));
      }
      return html(path, found.title, pages.external(found, lang), {
        description: found.description, frame: frameSources(found.sourceUrl),
      });
    }
  }

  const route = /^\/([^/]+)(?:\/(.*))?$/.exec(pathname);
  if (!route || !calendarIdPattern.test(route[1]) || route[1] === "static") return missing();
  const [, segment, rest = ""] = route;
  const id = site.calendars === "all" ? segment : site.calendars.find(id => id === segment || slugFor(id) === segment);
  if (!id) return missing();
  const data = await assetJson<CalendarData>(env, `/_data/${id}/manifest.json`);
  if (!data || data.id !== id) return missing();
  const slug = slugFor(id);
  if (segment !== slug) {
    url.pathname = "/" + slug + pathname.slice(segment.length + 1);
    return response(null, plain, 301, cache, new Headers({ location: url.href }));
  }
  const calendar = { ...data, slug };
  if (lang && calendar.uiLanguages && !calendar.uiLanguages.includes(lang)) lang = undefined;

  if (pathname === cardPath(slug)) return response(calendarSocial(calendar), svg);

  const entries = visible(calendar);
  const ui = labels(lang ?? calendar.readerLanguage);
  if (!rest) {
    const body = pages.front(origin, calendar, entries, today, lang, url.searchParams.get("view"), await earlierYears(calendar));
    return html(home(slug), calendar.title, body, { calendar });
  }
  if (rest === "subscribe" || rest === "subscribe/") {
    return html(subscription(slug), ui.subscribe, pages.subscribe(origin, calendar, lang), { calendar });
  }
  if (rest === "feed.xml") return response(rss(origin, calendar, entries), "application/rss+xml; charset=utf-8");
  if (rest === "feed.json") return response(jsonFeed(origin, calendar, entries), "application/feed+json; charset=utf-8");

  if (rest === "calendar.ics") {
    return response(calendarFile(calendar, origin, now, url.searchParams), "text/calendar; charset=utf-8", 200, cache,
      new Headers({ "content-disposition": `attachment; filename="${id}.ics"` }));
  }
  if (rest === "embed" || rest === "embed/") {
    return html(home(slug) + "embed/", calendar.title, embedCard(calendar, entries, today, lang ?? calendar.readerLanguage, lang), { calendar, embed: true, noindex: true });
  }

  if (rest === "reveal/all" || rest === "reveal/all/") {
    return html(home(slug) + "reveal/all", calendar.title, pages.revealList(calendar, lang), { calendar });
  }

  const revealDay = rest.startsWith("reveal/");
  const dayRoute = /^(0?[1-9]|[12][0-9]|3[01])(?:\/(.*))?$/.exec(revealDay ? rest.slice("reveal/".length) : rest);
  if (!dayRoute) return missing();
  const day = Number(dayRoute[1]);
  if (day > calendar.days) return missing();
  const file = dayRoute[2];
  // Review routes use delivered entries. Normal pages and media keep the selected environment's gate.
  const dayEntries = revealDay ? calendar.entries : entries;
  const entry = dayEntries.find(item => item.day === day);
  if (revealDay && !entry) return missing();
  const folder = `/_days/${id}/${padded(day)}`;

  if (file) {
    if (!entry || !mediaPathPattern.test(file) || !Object.hasOwn(entry.files, file)) return missing();
    const media = await asset(env, `${folder}/${file}`, request);
    if (![200, 206, 304, 412, 416].includes(media.status)) return missing();
    const { body, headers, status } = await mediaResponse(request, media, entry.files[file]);
    return response(body, headers.get("content-type") ?? "application/octet-stream", status, cache, headers);
  }

  const path = dayPath(revealDay ? slug + "/reveal" : slug, day);
  if (!entry) {
    const date = datePlus(calendar.start, day - 1);
    return html(path, `${ui.door} ${day}`, pages.locked(origin, calendar, day, date, through, lang), {
      calendar, locked: true, description: pages.lockedDescription(calendar, date, through, lang),
    });
  }

  if (!revealDay && url.searchParams.get("view") === "summary") {
    const preview = entry.preview && { ...entry.preview, openingHtml: fragmentMediaPaths(entry.preview.openingHtml, id, day, path) };
    return html(path, entry.title, pages.dayPreview(calendar, { ...entry, preview }, lang), { calendar, description: entry.summary, noindex: true });
  }

  const variant = lang && lang !== calendar.readerLanguage ? `-${lang}` : "";
  const fragment = await asset(env, `${folder}/fragment${variant}.html`);
  if (fragment.status !== 200) return response("Door unavailable\n", plain, 503, "no-store");
  const image = entry.door.image ?? entry.media.poster;
  const body = fragmentMediaPaths(await fragment.text(), id, day, path);
  return html(path, entry.title, pages.article(calendar, entry, dayEntries, body, lang, revealDay ? today : undefined), {
    calendar, description: entry.summary,
    image: image ? path + image : undefined,
  });
}

export default {
  fetch(request: Request, env: Env) {
    return handleRequest(request, env, new Date());
  },
};
