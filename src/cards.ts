import { displayDate } from "./calendar";
import { icon } from "./icons.mjs";
import { labels } from "./labels";
import { link } from "./presentation";
import { datePlus, dayPath, escape } from "./shared.mjs";
import { type CalendarView, type DayView, type Language, category, doorMedallion, heart, localPath, medallion, shortDate, skinFor } from "./view";

const ordinal = new Intl.PluralRules("en-GB", { type: "ordinal" });
const month = new Intl.DateTimeFormat("en-GB", { month: "long", timeZone: "UTC" });
const czechDate = new Intl.DateTimeFormat("cs-CZ", { day: "numeric", month: "long", timeZone: "UTC" });

function listDate(date: string, lang: Language) {
  const value = new Date(date + "T00:00:00Z");
  if (lang === "cs") return czechDate.format(value);
  const day = value.getUTCDate();
  const suffix = { one: "st", two: "nd", few: "rd", other: "th", many: "th", zero: "th" }[ordinal.select(day)];
  return `${day}${suffix} ${month.format(value)}`;
}

function card(calendar: CalendarView, day: number, date: string, entry: DayView | undefined,
  today: string, lang: Language, preference?: Language, embedded = false) {
  const ui = labels(lang);
  const skin = skinFor(calendar);
  const path = dayPath(calendar.slug, day);
  const href = localPath(path, preference);
  const isToday = date === today && calendar.view !== "gallery";
  const number = `<span class="door-number">${day}</span>`;
  const aiDate = skin === "ai"
    ? `<span class="ghost-number" aria-hidden="true">${day}</span><time class="list-date" datetime="${date}">${listDate(date, lang)}</time>` : "";
  if (!entry) {
    const dateLabel = `${ui.opens} ${shortDate(date, lang)}`;
    return `<article class="door is-locked">
      <a class="door-link" href="${href}" data-locked aria-label="${escape(`${ui.door} ${day}. ${dateLabel}`)}"
        data-locked-name="${ui.door} ${day}" data-opens-label="${escape(dateLabel)}">${number}${aiDate}
        <span class="door-rule">${medallion("lock")}</span>
        <span class="card-opens"><span>${ui.opens}</span><time datetime="${date}">${escape(shortDate(date, lang))}</time></span></a>
    </article>`;
  }
  const image = calendar.view === "gallery" && entry.door.image
    ? `<img class="door-photo" src="${path}${escape(entry.door.image)}" alt="" loading="lazy">` : "";
  const art = doorMedallion(entry);
  const state = isToday ? ui.today : ui.openUnvisited;
  const label = category(entry, lang);
  const key = dayPath(calendar.id, day);
  return `<article class="door${day % 2 === 0 ? " even" : ""}${isToday ? " today" : ""}${image ? " food-door" : ""}">
    <a class="door-link" href="${href}"${embedded ? ' target="_blank" rel="noopener"' : ` data-door data-door-key="${key}"`}${isToday ? ' aria-current="date"' : ""}>
      ${number}${aiDate}
      <span class="door-rule">${image}${art}</span>${label ? `<span class="card-label">${escape(label)}</span>` : ""}
      <span class="card-title" lang="${calendar.language}">${escape(entry.title)}</span>
      <span class="door-state"><span data-unvisited>${state}</span><span data-visited hidden>${icon("check")} ${ui.visited}</span></span>
    </a>${embedded ? "" : heart(key, lang, "door-heart")}
  </article>`;
}

export function cardGrid(calendar: CalendarView, entries: DayView[], today: string, lang: Language, preference?: Language) {
  const ui = labels(lang);
  const open = new Map(entries.map(entry => [entry.day, entry]));
  const current = calendar.view === "gallery" ? undefined : entries.find(entry => entry.date === today);
  const starts = today < calendar.start && calendar.view !== "gallery";
  const days = Array.from({ length: calendar.days }, (_, offset) => {
    const day = offset + 1;
    const date = datePlus(calendar.start, offset);
    return card(calendar, day, date, open.get(day), today, lang, preference);
  });
  return `<section class="card-grid" aria-labelledby="month-title">
    <div class="month-head"><div><h2 id="month-title">${calendar.view === "gallery" ? ui.gallery : ui.doors}</h2>
    ${starts ? `<p>${ui.opens} ${escape(displayDate(calendar.start, lang))}</p>` : ""}</div>
    ${current ? link(localPath(dayPath(calendar.slug, current.day), preference), ui.openToday, "right", "button primary", " data-door") : ""}</div>
    <div class="month-progress" aria-hidden="true">${days.map((_, offset) => `<span${open.has(offset + 1) ? ' class="done"' : ""}></span>`).join("")}</div>
    <div class="grid">${days.join("")}</div>
    <div class="empty" data-no-favourites hidden><h2>${ui.noFavourites}</h2><p>${ui.saveDoor}</p>
    <button class="button" type="button" data-show-all>${icon("grid")}${ui.showAll}</button></div>
  </section>`;
}

export function embedCard(calendar: CalendarView, entries: DayView[], today: string, lang: Language, preference?: Language) {
  const ui = labels(lang);
  const entry = entries.find(item => item.date === today);
  if (entry) return card(calendar, entry.day, today, entry, today, lang, preference, true);
  return `<div class="simple">${medallion(today < calendar.start ? "lock" : "calendar")}
    ${today < calendar.start ? `<p>${ui.opens} ${escape(displayDate(calendar.start, lang))}</p>` : ""}
    ${link(localPath(`/${calendar.slug}/`, preference), ui.openCalendar, "right", "button", ' target="_blank" rel="noopener"')}
  </div>`;
}
