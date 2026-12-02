import { displayDate } from "./calendar";
import { cardGrid } from "./cards";
import { icon } from "./icons.mjs";
import { labels } from "./labels";
import { button, link } from "./presentation";
import { calendarScene } from "./scenes/index.mjs";
import { datePlus, dayPath, escape } from "./shared.mjs";
import { type CalendarView, type DayView, type HubEntry, type Language, coverIcon, doorMedallion, home, localPath, shortDate } from "./view";

function pictureDoor(calendar: CalendarView, day: number, entry: DayView | undefined, today: string, lang: Language, preference?: Language) {
  const ui = labels(lang);
  const path = dayPath(calendar.slug, day);
  const href = localPath(path, preference);
  const name = `${ui.door} ${day}`;
  const leaf = `<span class="picture-perforation"></span><span class="picture-leaf"><span>${day}</span></span>`;
  if (!entry) {
    const opens = `${ui.opens} ${shortDate(datePlus(calendar.start, day - 1), lang)}`;
    return `<a class="picture-door picture-locked" data-slot="${day}" href="${href}" data-locked
      aria-label="${escape(`${name}, ${opens.charAt(0).toLocaleLowerCase(lang)}${opens.slice(1)}`)}" data-locked-name="${name}" data-opens-label="${escape(opens)}">${leaf}</a>`;
  }

  const current = entry.date === today && calendar.view !== "gallery";
  const title = escape(entry.title);
  const art = calendar.view === "gallery" && entry.door.image
    ? `<img src="${path}${escape(entry.door.image)}" alt="" loading="lazy">`
    : `<span class="picture-door-content">${doorMedallion(entry)}<span class="picture-door-title" lang="${calendar.language}">${title}</span></span>`;
  return `<a class="picture-door picture-open${current ? ' picture-today' : ''}" data-slot="${day}" href="${href}" data-door data-door-key="${dayPath(calendar.id, day)}"
    aria-label="${name}, ${title}" title="${title}"${current ? ' aria-current="date"' : ''}>
    <span class="picture-window">${art}<span class="picture-chip" aria-hidden="true">${day}</span></span>${leaf}
    <span class="picture-fav" aria-hidden="true" hidden>${icon("heart")}</span>
    <span class="picture-new" aria-hidden="true"></span>
    ${current ? `<span class="picture-ribbon" aria-hidden="true">${ui.today}</span>` : ""}
  </a>`;
}

export function calendarPoster(calendar: CalendarView<HubEntry>, entries: HubEntry[], today: string) {
  const { name, scene } = calendarScene(calendar);
  if (scene.slots.length !== calendar.days) return "";
  const open = new Map(entries.map(entry => [entry.day, entry]));
  const doors = scene.slots.map(([, , , , , , day]) => {
    const entry = open.get(day);
    const current = entry?.date === today && calendar.view !== "gallery";
    if (!entry || current) return `<span class="mini-door${current ? " mini-today" : ""}" data-slot="${day}"><span class="mini-number">${day}</span></span>`;
    const art = entry.coverImage
      ? `<img src="${dayPath(calendar.slug, day)}${escape(entry.coverImage)}" alt="" loading="lazy">` : icon(coverIcon(calendar));
    return `<span class="mini-door mini-open" data-slot="${day}">${art}<span>${day}</span></span>`;
  });
  return `<div class="poster poster-mini poster-${name}" aria-hidden="true"><div class="poster-art"></div>
    ${doors.join("")}</div>`;
}

export function calendarFront(calendar: CalendarView, entries: DayView[], today: string, lang: Language, preference?: Language,
  requestedView?: string | null) {
  const ui = labels(lang);
  const { name, scene } = calendarScene(calendar);
  if (scene.slots.length !== calendar.days) {
    return { tabs: "", body: cardGrid(calendar, entries, today, lang, preference) };
  }

  const list = requestedView === "list";
  const viewUrl = (view: string) => `${home(calendar.slug)}?view=${view}${preference ? `&lang=${preference}` : ""}`;
  const tabs = `<nav class="picture-tabs" aria-label="${ui.calendar}" data-front-view="${list ? "list" : "picture"}">
    <a href="${escape(viewUrl("picture"))}"${list ? "" : ' aria-current="true"'}>${icon("gallery")}${ui.picture}</a>
    <a href="${escape(viewUrl("list"))}"${list ? ' aria-current="true"' : ""}>${icon("grid")}${ui.list}</a>
  </nav>`;
  if (list) return { tabs, body: cardGrid(calendar, entries, today, lang, preference) };

  const open = new Map(entries.map(entry => [entry.day, entry]));
  const current = calendar.view === "gallery" ? undefined : entries.find(entry => entry.date === today);
  const doors = Array.from({ length: calendar.days }, (_, i) => pictureDoor(calendar, i + 1, open.get(i + 1), today, lang, preference));
  const progress = ui.count(entries.length, calendar.days);
  const gallery = calendar.view === "gallery";
  const starts = !gallery && today < calendar.start;
  const status = gallery ? ui.finished : starts ? ui.opens : current ? `${ui.today} · ${shortDate(today, lang)}` : ui.doors;
  const heading = starts ? displayDate(calendar.start, lang) : current ? `${ui.door} ${current.day}` : progress;
  const todayLink = current ? link(localPath(dayPath(calendar.slug, current.day), preference), ui.openToday,
    "right", "button primary", " data-door data-picture-today") : "";
  const ticks = doors.map((_, i) => `<span${current?.day === i + 1 ? ' class="current"' : open.has(i + 1) ? ' class="done"' : ""}></span>`).join("");
  const states = gallery ? [["gallery", ui.visited], ["heart", ui.favourite]]
    : [["lock", ui.locked], ["sun", ui.today], ["door", ui.openUnvisited], ["check", ui.visited], ["heart", ui.favourite]];
  const aside = `<aside class="picture-aside">
    <section class="picture-status"><div><div class="picture-kicker">${status}</div><h2>${escape(heading)}</h2></div>
      <div class="picture-ticks" aria-hidden="true">${ticks}</div>
      ${todayLink || (!gallery ? link(localPath(home(calendar.slug) + "subscribe/", preference), ui.subscribe, "rss") : "")}
    </section>
    <section class="picture-key"><h2>${ui.windowStates}</h2>
      <ul>${states.map(([symbol, label]) => `<li><span>${icon(symbol)}</span>${label}</li>`).join("")}</ul>
    </section>
  </aside>`;
  const body = `<section class="picture-front" aria-label="${ui.picture}" data-visited="${ui.visited}" data-favourite="${ui.favourite}">
      ${aside}<div class="picture-stage">
      ${button(ui.showAll, "grid", "data-show-all data-show-all-picture hidden")}
      <div class="empty" data-no-favourites hidden><h2>${ui.noFavourites}</h2><p>${ui.saveDoor}</p>
      ${button(ui.showAll, "grid", "data-show-all")}</div>
      <div class="poster-frame">
        <div class="poster poster-${name}${calendar.view === "gallery" ? " poster-gallery" : ""}">
          <div class="poster-art" aria-hidden="true"></div><div class="poster-fold" aria-hidden="true">${icon("scissors")}</div><div class="poster-art poster-right" aria-hidden="true"></div>
          ${doors.join("")}
        </div>
      </div>
      <div class="poster-cap">${link(viewUrl("list"), ui.numberOrder, "grid")}</div></div>
    </section>`;
  return { tabs, body };
}
