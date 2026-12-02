import { displayDate, type ScheduleEntry } from "./calendar";
import { defaultCalendarTime } from "./calendar-file";
import { calendarFront, calendarPoster } from "./calendar-front";
import { icon } from "./icons.mjs";
import { labels } from "./labels";
import { recordingHtml, videoHtml } from "./media-markup.mjs";
import { button, link } from "./presentation";
import { dayPath, escape } from "./shared.mjs";
import { type CalendarView, type DayView, type EarlierYear, type ExternalCalendar, type HubEntry, type Language, category, coverIcon, doorMedallion, heart, home, localPath, medallion, shortDate, skinFor, subscription } from "./view";

const paragraph = (text?: string) => text ? `<p>${escape(text)}</p>` : "";
const activeButton = (label: string, image: string, attrs: string) => button(label, image, attrs + " hidden");
const tool = (label: string, image: string, attributes: string) =>
  `<button class="icon-button" type="button" ${attributes} title="${escape(label)}" aria-label="${escape(label)}">${icon(image)}</button>`;

interface PageOptions {
  siteTitle: string;
  url: string;
  description: string;
  image: string;
  calendar?: CalendarView<ScheduleEntry>;
  hubCalendars?: CalendarView<ScheduleEntry>[];
  lang?: Language;
  robots?: "noindex" | "noindex, nofollow";
  embed?: boolean;
  theme?: "dark" | "light";
}

function fontFamilies({ calendar, hubCalendars }: PageOptions) {
  const display = {
    songs: "Fraunces:ital,opsz,wght@0,9..144,400;0,9..144,600;0,9..144,700;1,9..144,400;1,9..144,600",
    ai: "Baloo+2:wght@600;700;800",
    foods: "Gelasio:ital,wght@0,500;0,700;1,500;1,700",
  };
  const faces = calendar ? [display[skinFor(calendar)]] : hubCalendars
    ? [...new Set(hubCalendars.map(item => display[skinFor(item)]))]
    : [display.songs];
  return [...faces, "Source+Sans+3:ital,wght@0,400;0,600;0,700;1,400"].join("&amp;family=");
}

function head(title: string, options: PageOptions) {
  const { calendar, robots, siteTitle, url, description, image } = options;
  const fullTitle = title === siteTitle ? title : `${title} · ${siteTitle}`;
  const feed = calendar ? `<link rel="alternate" type="application/rss+xml" title="${escape(calendar.title)}" href="/${calendar.slug}/feed.xml">
<link rel="alternate" type="application/feed+json" title="${escape(calendar.title)}" href="/${calendar.slug}/feed.json">` : "";
  const card = [
    ["og:type", "website"], ["og:title", fullTitle], ["og:description", description], ["og:image", image],
    ["og:url", url], ["og:site_name", siteTitle],
    ["twitter:card", "summary_large_image"], ["twitter:title", fullTitle], ["twitter:description", description], ["twitter:image", image],
  ].map(([key, value]) => `<meta ${key.startsWith("og:") ? "property" : "name"}="${key}" content="${escape(value)}">`).join("\n");
  return `<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
${robots ? `<meta name="robots" content="${robots}">` : ""}
<title>${escape(fullTitle)}</title>
<meta name="description" content="${escape(description)}">
<link rel="canonical" href="${escape(url)}">
${card}
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=${fontFamilies(options)}&amp;display=swap">
<link rel="stylesheet" href="/static/tokens.css">
<link rel="stylesheet" href="/static/base.css">
<link rel="stylesheet" href="/static/picture.css">
<link rel="stylesheet" href="/static/scenes.css">
<link rel="stylesheet" href="/static/song.css">
<link rel="stylesheet" href="/static/studio.css">
${feed}
<script src="/static/site.js" type="module"></script>
</head>`;
}

export function page(title: string, body: string, options: PageOptions) {
  const { calendar, lang, embed, theme, siteTitle } = options;
  const language = lang ?? calendar?.readerLanguage ?? "en";
  const ui = labels(language);
  const opening = `<!doctype html>
<html lang="${calendar?.language ?? "en"}"${theme ? ` data-theme="${theme}"` : ""}${calendar?.uiLanguages && calendar.uiLanguages.length < 2 ? ` data-ui-languages="${calendar.uiLanguages.join(" ")}"` : ""}>
${head(title, options)}`;
  const skin = `skin-${calendar ? skinFor(calendar) : "site"}`;
  if (embed) return `${opening}<body class="${skin} embed"><header class="embed-header" lang="${language}">${themePicker(language)}</header><main lang="${language}">${body}</main></body></html>`;

  return `${opening}
<body class="${skin}">
<a class="skip" href="#main" lang="${language}">${ui.skip}</a>
<div class="snow" aria-hidden="true"><i></i><i></i><i></i></div>
<header class="top" lang="${language}"><div class="shell">
  <a class="brand" href="${localPath("/", lang)}">${icon("snow")}${escape(siteTitle)}</a>
  <div class="top-actions">
    ${themePicker(language)}
    ${tool(ui.search, "search", 'data-dialog="search" hidden')}
    ${tool(ui.shortcuts, "keyboard", 'data-dialog="shortcuts" hidden')}
  </div>
</div></header>
<main id="main" tabindex="-1" lang="${language}">${body}</main>
<footer class="shell footer" lang="${language}">${escape(siteTitle)} · Dominik Lukeš</footer>
${shortcuts(language)}
${dialog("search", ui.search, language, `<label for="search-query">${ui.searchInput}</label>
<input id="search-query" type="search" class="field" data-search-input autofocus>
<ul class="search-results" data-results></ul><p data-no-results hidden>${ui.noResults}</p>`)}
${dialog("share", ui.copyLink, language, `<div class="form-line"><input type="url" class="field" data-share-address aria-label="${ui.copyLink}" readonly>
${activeButton(ui.copy, "copy", "data-copy-field")}</div><p data-copy-status role="status"></p>`)}
${dialog("picture", ui.enlargePhoto, language, '<div data-enlarged-photo></div>')}
<div class="toast" role="status" data-toast hidden
  data-copied="${ui.copied}" data-select="${ui.copyFallback}" data-load-error="${ui.openingError}"></div>
</body></html>`;
}

function dialog(id: string, title: string, lang: Language, body: string) {
  return `<dialog id="${id}" class="utility" lang="${lang}" aria-labelledby="${id}-heading">
    <div class="dialog-bar"><h2 id="${id}-heading">${escape(title)}</h2>${tool(labels(lang).close, "close", "data-close-dialog")}</div>
    <div class="dialog-body">${body}</div>
  </dialog>`;
}

function shortcuts(lang: Language) {
  const ui = labels(lang);
  return dialog("shortcuts", ui.shortcuts, lang, `<dl class="keymap">
    <dt><kbd>?</kbd></dt><dd>${ui.shortcuts}</dd><dt><kbd>/</kbd></dt><dd>${ui.search}</dd>
    <dt><kbd>←</kbd> <kbd>→</kbd></dt><dd>${ui.adjacentDoors}</dd>
    <dt><kbd>J</kbd> <kbd>K</kbd></dt><dd>${ui.adjacentLines}</dd><dt><kbd>Space</kbd></dt><dd>${ui.playFocused}</dd>
    <dt><kbd>F</kbd></dt><dd>${ui.favourite}</dd><dt><kbd>Esc</kbd></dt><dd>${ui.escapeCloses}</dd>
  </dl><label><input type="checkbox" data-single-keys checked> ${ui.singleKeys}</label>`);
}

function themePicker(lang: Language) {
  const ui = labels(lang);
  return `<label class="theme" hidden>${icon("sun")}<select data-theme-picker aria-label="${ui.theme}">
    <option value="system">${ui.system}</option><option value="light">${ui.light}</option><option value="dark">${ui.dark}</option>
  </select></label>`;
}

function switchLanguage(path: string, lang: Language, calendar?: CalendarView) {
  if (calendar?.uiLanguages && calendar.uiLanguages.length < 2) return "";
  return `<a class="button" href="${localPath(path, lang === "cs" ? "en" : "cs")}" data-language>${lang === "en" ? '<span class="flag" aria-hidden="true"></span>' : icon("languages")}${labels(lang).languageSwitch}</a>`;
}

function calendarLink(id: string, lang: Language, style = "button") {
  return link(home(id) + "calendar.ics", labels(lang).addCalendar, "calendar", style, ' data-dialog="add-calendar"');
}

function addCalendar(origin: string, slug: string, lang: Language) {
  const ui = labels(lang);
  const path = home(slug) + "calendar.ics";
  return dialog("add-calendar", ui.addCalendar, lang, `
    <div class="button-row calendar-options">
      <label>${ui.calendarTime} <input type="time" step="300" value="${defaultCalendarTime}" required data-calendar-time></label>
      <label><input type="checkbox" data-calendar-alarm> ${ui.calendarAlarm}</label>
    </div>
    <p>${ui.calendarPrivacy}</p>
    <p>${ui.calendarMethods}</p>
    <div class="button-row">
      ${link(path, ui.downloadCalendar, "calendar", "button primary", " download")}
      ${link(origin.replace(/^https?:/, "webcal:") + path, ui.subscribeCalendar, "calendar", "button", " data-calendar-subscribe")}
    </div>`);
}

export function searchIndex(entries: { title: string; path: string }[], lang?: Language) {
  return `<template data-search-index>${entries.map(entry =>
    `<li><a href="${escape(localPath(entry.path, lang))}" data-door>${escape(entry.title)}</a></li>`).join("")}</template>`;
}

export function hub(
  title: string, calendars: CalendarView<HubEntry>[], today: string,
  visible: (calendar: CalendarView<HubEntry>) => HubEntry[], preference?: Language,
) {
  const ui = labels(preference);
  const search: { title: string; path: string }[] = [];
  const rows = calendars.map(calendar => {
    const entries = visible(calendar);
    search.push(...entries.map(day => ({ title: day.title, path: dayPath(calendar.slug, day.day) })));
    const gallery = calendar.view === "gallery";
    const current = gallery ? undefined : entries.find(day => day.date === today);
    const skin = skinFor(calendar);
    const status = ui.count(entries.length, calendar.days);
    const href = localPath(home(calendar.slug), preference);
    const cover = entries.find(day => day.coverImage);
    const poster = calendarPoster(calendar, entries, today);
    const art = poster || (cover
      ? `<img src="${dayPath(calendar.slug, cover.day)}${escape(cover.coverImage)}" alt="">`
      : `<span class="art-emblem">${icon(coverIcon(calendar))}</span>`);
    return `<article class="cover skin-${skin}${gallery ? " cover-gallery" : ""}">
      <a class="cover-art" href="${href}" aria-label="${escape(calendar.title)}">${art}${poster ? "" : '<span class="art-frame"></span>'}</a>
      <div class="cover-body"><h2><a href="${href}">${escape(calendar.title)}</a></h2>
      ${calendar.titleLocal ? `<p class="second-title" lang="${calendar.language}">${escape(calendar.titleLocal)}</p>` : ""}${paragraph(calendar.description)}
      <div class="cover-meta"><div class="subtle">${gallery ? ui.finished + " · " : ""}${status}</div>
      ${current ? `<div>${ui.today}: ${current.day} — ${escape(current.title)}</div>
        ${link(localPath(dayPath(calendar.slug, current.day), preference), ui.openToday, "right", "button primary")}`
        : link(href, gallery ? ui.browseGallery : ui.openCalendar, "right")}</div></div>
    </article>`;
  });
  return `<div class="shell"><header class="site-head"><h1>${escape(title)}</h1></header>
    ${rows.length ? `<div class="site-list">${rows.join("")}</div>` : ""}${searchIndex(search, preference)}</div>`;
}

function earlierYears(earlier: EarlierYear[], lang: Language, preference?: Language) {
  if (!earlier.length) return "";
  const label = labels(lang).earlierYears;
  const shared = (year: number) => earlier.filter(item => item.year === year).length > 1;
  return `<nav class="earlier-years" aria-label="${label}"><span>${label}</span><ul>${earlier.map(item =>
    `<li><a href="${localPath(home(item.slug), preference)}" title="${escape(item.title)}">${item.year}${shared(item.year)
      ? ` · ${escape(item.title)}` : ""}</a></li>`).join("")}</ul></nav>`;
}

export function external(calendar: ExternalCalendar, preference?: Language) {
  const ui = labels(preference);
  const source = escape(calendar.sourceUrl);
  return `<div class="shell external-head">
    <nav class="calendar-crumb" aria-label="${ui.site}"><a href="${localPath("/", preference)}">${escape(ui.site)}</a><span aria-hidden="true">›</span><span>${calendar.year}</span></nav>
    <h1>${escape(calendar.title)} · ${calendar.year}</h1>
    <p>${escape(ui.madeWith(calendar.madeWith, calendar.year))} ${ui.alsoAt} <a href="${source}">${source}</a></p>
  </div>
  <iframe class="external-frame" src="${source}" title="${escape(calendar.title)}" loading="lazy" allow="fullscreen"></iframe>
  <p class="shell external-open">${link(calendar.sourceUrl, ui.ownWindow, "right", "button", ' target="_blank" rel="noopener"')}</p>`;
}

export function front(origin: string, calendar: CalendarView, entries: DayView[], today: string, preference?: Language, requestedView?: string | null, earlier: EarlierYear[] = []) {
  const lang = preference ?? calendar.readerLanguage;
  const ui = labels(lang);
  const path = home(calendar.slug);
  const gallery = calendar.view === "gallery";
  const frame = `<iframe src="${escape(origin + path + "embed/")}" title="${escape(calendar.title)}" width="320" height="330" loading="lazy"></iframe>`;
  const secondaryActions = `${gallery ? "" : calendarLink(calendar.slug, lang)}
    ${activeButton(ui.share, "share", `data-share="${path}"`)}
    ${gallery ? "" : activeButton(ui.embed, "code", 'data-dialog="embed-code"')}
    ${link(localPath(subscription(calendar.slug), preference), ui.subscribe, "rss")}`;
  const { tabs, body } = calendarFront(calendar, entries, today, lang, preference, requestedView);
  return `<div class="shell">
    <nav class="calendar-crumb" aria-label="${ui.site}"><a href="${localPath("/", preference)}">${escape(ui.site)}</a><span aria-hidden="true">›</span><span>${escape(calendar.title)}</span></nav>
    <header class="masthead"><h1>${escape(calendar.title)}</h1>
      ${calendar.titleLocal ? `<p class="second-title" lang="${calendar.language}">${escape(calendar.titleLocal)}</p>` : ""}
      <div class="front-toolbar">
        ${tabs}<span class="front-count">${escape(ui.count(entries.length, calendar.days))}</span>
        <div class="actions">${switchLanguage(path, lang, calendar)}
          ${activeButton(ui.favourites, "heart", 'data-favourites aria-pressed="false"')}
          <div class="desktop-actions">${secondaryActions}</div>
          <div class="mobile-actions">${activeButton(ui.moreActions, "more", 'data-dialog="calendar-more"')}
            <noscript><details><summary class="button">${ui.moreActions}</summary><div class="mobile-action-menu">${secondaryActions}</div></details></noscript></div>
        </div>
      </div>
    </header>
    ${body}
    ${earlierYears(earlier, lang, preference)}
    ${dialog("calendar-more", ui.moreActions, lang, `<div class="mobile-action-menu">${secondaryActions}</div>`)}
    ${calendar.credits ? `<div class="credits">${paragraph(calendar.credits)}</div>` : ""}
    ${gallery ? "" : addCalendar(origin, calendar.slug, lang)}
    ${gallery ? "" : dialog("embed-code", ui.embed, lang, `<p>${ui.embedHint}</p><label for="iframe-code">${ui.embedCode}</label>
    <div class="form-line"><textarea id="iframe-code" class="field" readonly rows="4">${escape(frame)}</textarea>
    ${activeButton(ui.copy, "copy", "data-copy-field")}</div><p data-copy-status role="status"></p>`)}
    ${dialog("door-locked", ui.locked, lang, '<p class="locked-popup-date" data-date-notice></p>')}
    <dialog id="day-panel" class="quick-dialog" aria-label="${ui.door}"></dialog>
  </div>`;
}

export function lockedDescription(calendar: CalendarView, date: string, through: string, preference?: Language) {
  const lang = preference ?? calendar.readerLanguage;
  const ui = labels(lang);
  const prefix = date > through ? ui.opens : ui.unavailable;
  return `${prefix} ${displayDate(date, lang)}`;
}

export function locked(origin: string, calendar: CalendarView, day: number, date: string, through: string, preference?: Language) {
  const lang = preference ?? calendar.readerLanguage;
  const ui = labels(lang);
  return `<div class="shell"><div class="locked-page">
    ${back(calendar, preference)}
    <div class="locked-card">
      <div class="locked-leaf" aria-hidden="true"><b>${day}</b>${icon("lock")}</div>
      <div><h1>${ui.door} ${day}</h1>
      <p>${escape(lockedDescription(calendar, date, through, preference))}</p>
      <div class="button-row">${calendar.view === "gallery" ? "" : calendarLink(calendar.slug, lang, "button primary")}${link(localPath(subscription(calendar.slug), preference), ui.subscribe, "rss")}</div></div>
    </div>
    ${rssAddress(origin, calendar, lang)}
    ${calendar.view === "gallery" ? "" : addCalendar(origin, calendar.slug, lang)}
  </div></div>`;
}

function back(calendar: CalendarView<ScheduleEntry>, preference?: Language) {
  const ui = labels(preference ?? calendar.readerLanguage);
  return link(localPath(home(calendar.slug), preference), calendar.view === "gallery" ? ui.backGallery : ui.back, "left", "breadcrumb");
}

export function dayPreview(calendar: CalendarView, day: DayView, preference?: Language) {
  const lang = preference ?? calendar.readerLanguage;
  const ui = labels(lang);
  const path = dayPath(calendar.slug, day.day);
  const image = day.door.image ?? day.media.poster;
  const label = category(day, lang);
  const media = day.kind === "song" && day.media.youtube
    ? `<div class="studio-screen">${recordingHtml(day.media.youtube, lang, { preview: true })}</div>`
    : day.kind === "video" ? videoHtml(day.media, file => path + escape(file), lang)
      : image ? `<img class="preview-picture" src="${path}${escape(image)}" alt="">` : "";
  const stanza = day.preview?.stanza;
  const verse = stanza ? stanza.lines.map((line, i) => {
    const translation = stanza.translations?.[i];
    return `<p class="preview-verse" lang="${escape(stanza.language)}">${escape(line)}</p>${translation
      ? `<p class="preview-translation" lang="${escape(stanza.translationLanguage ?? "en")}">${escape(translation)}</p>` : ""}`;
  }).join("") : "";
  const options = day.kind === "song" ? `<div class="studio-preview-options">
    <span>${icon("music")} ${lang === "cs" ? "Text písně" : "Lyrics"}</span>${day.media.audio
      ? `<span>${icon("audio-lines")} ${lang === "cs" ? "Čtený text" : "Spoken reading"}</span>` : ""}
    <span>${icon("languages")} ${lang === "cs" ? "Význam slov" : "Word meanings"}</span>
    ${stanza && new Set(stanza.lines).size > 1 ? `<span>${icon("puzzle")} ${lang === "cs" ? "Cvičení" : "Exercises"}</span>` : ""}</div>` : "";
  const key = dayPath(calendar.id, day.day);
  return `<article class="day-preview studio-preview${media ? " studio-preview-with-media" : ""}" data-day-preview data-visited-door="${key}" aria-labelledby="preview-title">
    ${tool(ui.close, "close", "data-close-day hidden")}
    ${media ? `<div class="preview-media">${media}${options}</div>` : ""}
    <div class="studio-preview-detail">
      <header class="preview-header">
        <div class="preview-title-group">
          <div class="day-kicker">${ui.door} ${day.day}${label ? ` · ${escape(label)}` : ""} · ${escape(shortDate(day.date, lang))}</div>
          <h2 id="preview-title" lang="${calendar.language}">${escape(day.title)}</h2>
          ${day.subtitle ? `<p class="preview-credit">${escape(day.subtitle)}</p>` : ""}
        </div>
      </header>
      <p class="preview-summary">${escape(day.summary)}</p>
      ${verse || day.preview?.openingHtml ? `<div class="preview-opening prose">
        <h3 class="studio-label">${lang === "cs" ? "Jak to začíná" : "How it begins"}</h3>
        ${verse || day.preview?.openingHtml || ""}</div>` : ""}
      <div class="button-row preview-actions">
        ${link(localPath(path, preference), ui.openFullPage, "book-open", "button primary preview-primary")}
        ${heart(key, lang)}${tool(ui.copyLink, "copy", `data-copy-link="${path}" hidden`)}
      </div>
      <nav class="studio-preview-nav" data-preview-nav aria-label="${ui.doors}" hidden></nav>
      <p data-copy-status class="day-copy-status" role="status"></p>
    </div>
  </article>`;
}

const draftBadge = '<span class="draft-badge">Draft</span>';
const reviewHome = (slug: string) => home(slug) + "reveal/all";

export function revealList(calendar: CalendarView, preference?: Language) {
  const lang = preference ?? calendar.readerLanguage;
  const ui = labels(lang);
  const rows = calendar.entries.map(day => `<li>
    <div class="review-meta">${ui.door} ${day.day} · <time datetime="${day.date}">${escape(displayDate(day.date, lang))}</time> ·
      <span>${ui[day.kind]}</span> ${day.draft ? draftBadge : ""}</div>
    <h2><a href="${localPath(dayPath(calendar.slug + "/reveal", day.day), preference)}">${escape(day.title)}</a></h2>
    <p>${escape(day.summary)}</p>
  </li>`).join("");
  const notice = lang === "cs" ? "Náhled ke kontrole: všechna dosud dodaná okénka včetně těch, která se teprve otevřou, a rozpracovaných verzí."
    : "Review copy: every day delivered so far, including days not yet open and drafts.";
  return `<div class="shell"><header class="site-head"><h1>${escape(calendar.title)}</h1><p>${notice}</p></header>
    <ul class="review-list">${rows}</ul></div>`;
}

export function article(calendar: CalendarView, day: DayView, entries: DayView[], fragment: string, preference?: Language, reviewToday?: string) {
  const lang = preference ?? calendar.readerLanguage;
  const ui = labels(lang);
  const review = reviewToday !== undefined;
  const slug = review ? calendar.slug + "/reveal" : calendar.slug;
  const path = dayPath(slug, day.day);
  const backPath = review ? reviewHome(calendar.slug) : home(calendar.slug);
  const backLabel = review ? (lang === "cs" ? "Zpět na přehled náhledů" : "Back to review list")
    : calendar.view === "gallery" ? ui.backGallery : ui.back;
  const notice = reviewToday !== undefined && day.date > reviewToday
    ? `<p class="review-band">${lang === "cs" ? "Náhled ke kontrole, otevře se" : "Review copy, opens"} ${escape(displayDate(day.date, lang))}</p>` : "";
  const index = entries.indexOf(day);
  const previous = entries[index - 1];
  const next = entries[index + 1];
  const links = day.links.length ? `<section class="prose related"><h2>${ui.more}</h2><ul>${day.links.map(item =>
    `<li><a href="${escape(item.url)}">${escape(item.title)}</a></li>`).join("")}</ul></section>` : "";
  const titleLang = day.kind === "video" ? calendar.readerLanguage : calendar.language;
  const label = category(day, lang);
  const textPage = day.kind === "article";
  const adjacent = (entry: DayView | undefined, direction: "previous" | "next") => entry
    ? `<a href="${localPath(dayPath(slug, entry.day), preference)}" class="icon-button studio-adjacent" rel="${direction === "previous" ? "prev" : "next"}" data-door
        aria-label="${escape(`${ui[direction]} · ${entry.day} · ${entry.title}`)}">${icon(direction === "previous" ? "left" : "right")}<span>${ui.door} ${entry.day}</span></a>` : "";
  const lead = textPage && calendar.view !== "gallery" ? `<p class="day-lead prose">${escape(day.summary)}</p>` : "";
  const textContent = `<div class="day-inner">${lead}${fragment}${links}</div>`;
  const key = dayPath(review ? calendar.id + "/reveal" : calendar.id, day.day);
  return `<article class="day-page day-${day.kind} studio-day" data-visited-door="${key}" aria-labelledby="day-title">
    <header class="day-head studio-head">
      <a class="icon-button studio-back" href="${localPath(backPath, preference)}" aria-label="${backLabel}">${icon("left")}</a>
      <div class="day-heading">
        <p class="day-kicker"><span class="studio-calendar">${escape(calendar.title)} · </span>${ui.door} ${day.day}${label ? ` · ${escape(label)}` : ""} · ${escape(shortDate(day.date, lang))}</p>
        <div class="studio-title"><h1 id="day-title" lang="${titleLang}">${escape(day.title)}</h1>${review && day.draft ? draftBadge : ""}${day.subtitle && calendar.view !== "gallery"
          ? `<p class="credit">${escape(day.subtitle)}</p>` : ""}</div>
      </div>
      <nav class="day-tools" aria-label="${ui.doors}">${adjacent(previous, "previous")}${adjacent(next, "next")}${heart(key, lang)}
        ${tool(ui.copyLink, "copy", `data-copy-link="${path}" hidden`)}${switchLanguage(path, lang, calendar)}${themePicker(lang)}</nav>
    </header>
    ${notice}<p data-copy-status class="day-copy-status" role="status" hidden></p>
    ${textPage ? textContent : fragment}
  </article>${searchIndex(entries.map(item => ({ title: item.title, path: dayPath(slug, item.day) })), preference)}`;
}

function rssAddress(origin: string, calendar: CalendarView, lang: Language) {
  const ui = labels(lang);
  const feed = origin + home(calendar.slug) + "feed.xml";
  return `<div class="rss"><p>${ui.rssHint}</p><label for="rss-address">${ui.rssAddress}</label>
    <div class="form-line"><input id="rss-address" class="field" type="url" readonly value="${escape(feed)}">
    ${activeButton(ui.copy, "copy", `data-copy-feed data-copy-field aria-label="${ui.copyRss}"`)}</div>
    <p data-copy-status role="status"></p></div>`;
}

function emailLink(origin: string, calendar: CalendarView, lang: Language) {
  const ui = labels(lang);
  const feed = origin + home(calendar.slug) + "feed.xml";
  const href = "https://feedmail.org/subscriptions/new?url=" + encodeURIComponent(feed);
  return `<p>${ui.emailHint}</p><p><a class="button" href="${escape(href)}" rel="noopener">${ui.getByEmail}</a></p>`;
}

export function subscribe(origin: string, calendar: CalendarView, preference?: Language) {
  const lang = preference ?? calendar.readerLanguage;
  const ui = labels(lang);
  return `<div class="shell"><div class="simple subscribe-page">
    ${back(calendar, preference)}<h1>${escape(ui.subscribeTo(calendar.title))}</h1>
    <section class="subscribe-card"><h2>${icon("rss")} RSS</h2>${rssAddress(origin, calendar, lang)}</section>
    <section class="subscribe-card"><h2>${icon("mail")} ${ui.email}</h2>${emailLink(origin, calendar, lang)}</section>
    ${calendar.view === "gallery" ? "" : `<section class="subscribe-card">${calendarLink(calendar.slug, lang)}${addCalendar(origin, calendar.slug, lang)}</section>`}
  </div></div>`;
}
