import { readFile, lstat } from "node:fs/promises";
import { join } from "node:path";
import { parse } from "yaml";
import { scenes } from "../src/scenes/index.mjs";
import { calendarIdPattern, datePlus, mediaPathPattern, validDate } from "../src/shared.mjs";

export function assert(condition, message) {
  if (!condition) throw new Error(message);
}

export async function atFile(path, read) {
  try {
    return await read();
  } catch (error) {
    throw new Error(`${path}: ${error.message}`, { cause: error });
  }
}

export async function regularFile(path) {
  const stat = await lstat(path);
  assert(stat.isFile(), "expected a regular file");
  return stat;
}

export function readSource(path) {
  return atFile(path, async () => {
    await regularFile(path);
    return readFile(path, "utf8");
  });
}

export function yaml(path, validate) {
  return atFile(path, async () => {
    await regularFile(path);
    return validate(record(parse(await readFile(path, "utf8")), "file"));
  });
}

export function record(value, field) {
  assert(value && typeof value === "object" && !Array.isArray(value), `${field} must be an object`);
  return value;
}

function text(value, field, optional = false) {
  if (value === undefined && optional) return undefined;
  assert(typeof value === "string" && value.trim(), `${field} must be non-empty text`);
  return value;
}

export function httpUrl(value, field) {
  const url = URL.canParse(value) ? new URL(value) : null;
  assert(url && ["https:", "http:"].includes(url.protocol) && !url.username && !url.password, `${field} must be an HTTP(S) URL`);
  return url.href;
}

function choice(value, choices, field) {
  assert(choices.includes(value), `${field} must be one of: ${choices.join(", ")}`);
  return value;
}

const kinds = ["song", "video", "article"];
const reservedIds = ["static"];

export function calendarMeta(raw, id) {
  assert(raw.id === id && calendarIdPattern.test(id) && !reservedIds.includes(id), "id must match a non-reserved lowercase calendar folder name");
  assert(validDate(raw.start), "start must be a valid YYYY-MM-DD date");
  assert(Number.isInteger(raw.days) && raw.days >= 1 && raw.days <= 31, "days must be a whole number from 1 to 31");
  assert(raw.timezone === "Europe/London", "timezone must be Europe/London");
  const kindDefault = choice(raw.kind_default, [...kinds, "gallery"], "kind_default");
  const view = raw.view === undefined && kindDefault !== "gallery" ? "calendar"
    : choice(raw.view ?? "gallery", ["calendar", "gallery"], "view");
  const palette = choice(raw.palette === undefined ? "midnight-gold" : raw.palette,
    ["midnight-gold", "teal-copper", "songs", "ai", "foods"], "palette");
  return {
    id, title: text(raw.title, "title"), titleLocal: text(raw.title_local, "title_local", true),
    language: choice(raw.language, ["cs", "en"], "language"),
    readerLanguage: choice(raw.reader_language, ["cs", "en"], "reader_language"),
    uiLanguages: raw.ui_languages === undefined ? ["en", "cs"]
      : (assert(Array.isArray(raw.ui_languages) && raw.ui_languages.length > 0, "ui_languages must be a list such as [en]"),
        [...new Set(raw.ui_languages.map(lang => choice(lang, ["cs", "en"], "ui_languages")))]),
    start: raw.start, days: raw.days, timezone: raw.timezone, kindDefault, view,
    palette: ["songs", "ai", "foods"].includes(palette) ? "midnight-gold" : palette,
    skin: ["songs", "ai", "foods"].includes(palette) ? palette : undefined,
    scene: raw.scene === undefined ? undefined : choice(raw.scene, Object.keys(scenes), "scene"),
    description: text(raw.description, "description", true),
    credits: text(raw.credits, "credits", true),
  };
}

// Earlier-years calendars hosted elsewhere and shown in an iframe. No days, doors or feeds.
export function externalMeta(raw, id) {
  assert(calendarIdPattern.test(id) && !reservedIds.includes(id), "folder name must be a non-reserved lowercase calendar id");
  assert(Number.isInteger(raw.year) && raw.year >= 2000 && raw.year <= 2100, "year must be a four-digit year");
  assert(typeof raw.live === "boolean", "live must be true or false");
  const source = httpUrl(raw.source_url, "source_url");
  assert(source.startsWith("https://"), "source_url must use https");
  return {
    id, kind: "external", title: text(raw.title, "title"), year: raw.year, madeWith: text(raw.made_with, "made_with"),
    sourceUrl: source, description: text(raw.description, "description"), live: raw.live,
  };
}

const hostnamePattern = /^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)*[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/;

export function sitesMeta(raw) {
  function site(value, field, allowAll) {
    const { title, calendars, slugs = {} } = record(value, field);
    const siteTitle = text(title, `${field}.title`);
    const aliases = Object.entries(record(slugs, `${field}.slugs`));
    if (allowAll && calendars === "all") {
      assert(!aliases.length, `${field}.slugs requires a calendar allowlist`);
      return { title: siteTitle, calendars };
    }
    assert(Array.isArray(calendars), `${field}.calendars must list calendar IDs${allowAll ? ' or be "all"' : ""}`);
    const ids = new Set();
    for (const id of calendars) {
      assert(typeof id === "string" && calendarIdPattern.test(id) && !reservedIds.includes(id),
        `${field}.calendars contains an invalid calendar ID`);
      assert(!ids.has(id), `${field}.calendars repeats ${id}`);
      ids.add(id);
    }
    const used = new Set();
    for (const [id, slug] of aliases) {
      assert(ids.has(id), `${field}.slugs names a calendar outside the allowlist: ${id}`);
      // A second segment (2025/apps) is for external calendars only; the build checks that.
      const segments = typeof slug === "string" ? slug.split("/") : [];
      assert(segments.length >= 1 && segments.length <= 2 && segments.every(part => calendarIdPattern.test(part)) &&
        !reservedIds.includes(segments[0]), `${field}.slugs[${id}] must be one or two non-reserved lowercase path segments (got ${JSON.stringify(slug)})`);
      assert(id === slug || !ids.has(slug), `${field}.slugs[${id}] shadows calendar ID ${slug}`);
      assert(!used.has(slug), `${field}.slugs repeats slug ${slug}`);
      used.add(slug);
    }
    return { title: siteTitle, calendars: [...ids], slugs: Object.fromEntries(aliases) };
  }

  assert(Array.isArray(raw.sites), "sites must be a list");
  const hosts = new Map();
  for (const [index, value] of raw.sites.entries()) {
    const field = `sites[${index}]`;
    const entry = site(value, field, false);
    assert(Array.isArray(value.hosts) && value.hosts.length, `${field}.hosts must list at least one hostname`);
    for (const name of value.hosts) {
      const host = text(name, `${field}.hosts entry`).toLowerCase().replace(/\.$/, "");
      assert(host.length <= 253 && hostnamePattern.test(host), `${field}.hosts must contain bare DNS hostnames`);
      assert(!hosts.has(host), `hostname ${host} is assigned more than once`);
      hosts.set(host, entry);
    }
  }
  return { hosts: Object.fromEntries(hosts), default: site(raw.default, "default", true) };
}

export function mediaPath(value, field, extension) {
  assert(typeof value === "string" && mediaPathPattern.test(value) && extension.test(value),
    `${field} must be a local ${extension.source} file name`);
  return value;
}

const imageExt = /\.(?:jpe?g|webp)$/i;
export const imagePath = (value, field) => mediaPath(value, field, imageExt);

export function videoCaptionCues(captions) {
  const stamp = "(?:\\d{2,}:)?[0-5]\\d:[0-5]\\d\\.\\d{3}";
  const timing = new RegExp(`^(${stamp})[ \\t]+-->[ \\t]+(${stamp})(?:[ \\t]|$)`);
  const seconds = time => time.split(":").reduce((sum, field) => sum * 60 + Number(field), 0);
  return captions.replace(/\r\n?/g, "\n").split(/\n[ \t]*\n/).flatMap((block, position) => {
    const rows = block.split("\n");
    // Only the first block is the header; a later cue may have an identifier that starts with WEBVTT.
    if (position === 0 && /^\uFEFF?WEBVTT(?:[ \t]|$)/.test(rows[0])) return [];
    if (/^(NOTE(?:\s|$)|STYLE$|REGION$)/.test(rows[0])) return [];
    const index = rows.findIndex(row => timing.test(row));
    if (index < 0 || index > 1) return [];
    const [, start, end] = timing.exec(rows[index]);
    return [{ start: seconds(start), end: seconds(end), stamp: start, text: rows.slice(index + 1).join("\n") }];
  });
}

export const videoCaptionWordsFile = captions => captions.replace(/\.vtt$/i, ".words.json");

const captionEntities = { amp: "&", lt: "<", gt: ">", lrm: "\u200e", rlm: "\u200f", nbsp: "\u00a0" };

export function videoCaptionWords(words, captions, duration) {
  assert(Array.isArray(words) && words.length > 0, "expected a non-empty array of video word timings");
  let offset = 0;
  for (const [index, cue] of videoCaptionCues(captions).entries()) {
    const label = `cue ${index + 1}`;
    const tokens = cue.text.replace(/<[^>]*>/g, "").replace(/&(amp|lt|gt|lrm|rlm|nbsp);/g,
      (_, entity) => captionEntities[entity]).match(/\S+/g) ?? [];
    const group = words.slice(offset, offset + tokens.length);
    assert(group.length > 0 && group.length === tokens.length &&
      group.every((word, i) => word?.cue === index && word.w === tokens[i]), `${label} words must match the caption text`);
    assert(Math.abs(group[0].t - cue.start) <= 0.150000001, `${label} first word must start within 150 ms of the caption start`);
    let previousEnd = 0;
    for (const { t, e } of group) {
      assert(Number.isFinite(t) && Number.isFinite(e) && previousEnd <= t && t < cue.end && e > t &&
        e <= (duration ?? Infinity), `${label} word intervals must be ordered, within the video, and start before the cue ends`);
      previousEnd = e;
    }
    offset += group.length;
  }
  assert(offset === words.length, "video word timings include words without a matching caption cue");
}

export function videoChapters(chapters, sections, duration, videoDuration) {
  const declared = duration?.split(":").reduce((seconds, part) => seconds * 60 + Number(part), 0);
  const limit = Math.min(declared ?? Infinity, videoDuration ?? Infinity);
  let previous = -1;
  const matched = new Set();
  return chapters.map(({ title, start }, index) => {
    const field = `media.chapters chapter ${index + 1} (${JSON.stringify(title)})`;
    const matches = sections.filter(section => section.title.trim() === title);
    assert(matches.length === 1, `${field} must match exactly one ## heading in body.md`);
    const section = sections.indexOf(matches[0]) + 1;
    assert(!matched.has(section), `${field} names a heading already used by a chapter`);
    assert(start < limit, `${field} must start before the video duration (${limit}s)`);
    assert(start > previous, `${field} start must be strictly increasing`);
    matched.add(section);
    previous = start;
    return { title, start, section };
  });
}

function mediaMeta(value, kind) {
  const raw = record(value ?? {}, "media");
  const media = {};
  if (raw.youtube !== undefined) {
    const youtube = record(raw.youtube, "media.youtube");
    assert(typeof youtube.id === "string" && /^[A-Za-z0-9_-]{11}$/.test(youtube.id),
      "media.youtube.id must be an 11-character YouTube ID");
    assert(youtube.start === undefined || (Number.isFinite(youtube.start) && youtube.start >= 0),
      "media.youtube.start must be a non-negative number");
    assert(youtube.end === undefined || (Number.isFinite(youtube.end) && youtube.end > (youtube.start ?? 0)),
      "media.youtube.end must be a number greater than start");
    media.youtube = { id: youtube.id, start: youtube.start, end: youtube.end };
  }
  if (raw.audio !== undefined) media.audio = mediaPath(raw.audio, "media.audio", /\.mp3$/i);
  if (raw.timing !== undefined) {
    const timing = choice(raw.timing, ["audio", "youtube"], "media.timing");
    assert(media[timing], "media.timing must refer to an available playback source");
    media.timing = timing;
  } else if (media.audio || media.youtube) {
    media.timing = media.audio ? "audio" : "youtube";
  }
  if (kind === "video" || raw.video !== undefined) {
    assert(raw.video, "media.video is required on video days");
    assert(raw.captions, "media.captions is required with any video");
    assert(raw.poster, "media.poster is required with any video");
    assert(kind === "video", "media.video requires kind: video");
    media.video = mediaPath(raw.video, "media.video", /\.mp4$/i);
    media.captions = mediaPath(raw.captions, "media.captions", /\.vtt$/i);
    media.poster = imagePath(raw.poster, "media.poster");
  } else {
    assert(raw.captions === undefined && raw.poster === undefined, "media.captions and media.poster require media.video");
  }
  assert(kind === "song" || !(media.audio || media.youtube), "media.audio and media.youtube require kind: song");
  if (raw.duration !== undefined) {
    assert(typeof raw.duration === "string" && /^(?:\d+:)?\d+:[0-5]\d$/.test(raw.duration), "media.duration must use M:SS or H:MM:SS");
    media.duration = raw.duration;
  }
  if (raw.chapters !== undefined) {
    assert(kind === "video", "media.chapters requires kind: video");
    assert(Array.isArray(raw.chapters) && raw.chapters.length, "media.chapters must be a non-empty list");
    media.chapters = raw.chapters.map((value, index) => {
      const field = `media.chapters chapter ${index + 1}`;
      const chapter = record(value, field);
      const title = text(chapter.title, `${field} title`).trim();
      const start = chapter.start;
      assert(Number.isFinite(start) && start >= 0, `${field} (${JSON.stringify(title)}) start must be a non-negative number of seconds`);
      assert(index !== 0 || start === 0, `${field} (${JSON.stringify(title)}) must start at 0 seconds`);
      return { title, start };
    });
  }
  return media;
}

function dayImages(value, legacyPhoto) {
  if (value === undefined) return undefined;
  assert(Array.isArray(value), "images must be a list");
  const images = [];
  for (const [index, item] of value.entries()) {
    const field = `images[${index}]`;
    const image = record(item, field);
    const file = imagePath(image.file, `${field}.file`);
    const alt = text(image.alt, `${field}.alt`);
    // The legacy gallery already publishes this door photo under its recorded exception.
    if (file === legacyPhoto && Object.keys(image).every(key => key === "file" || key === "alt")) continue;
    images.push({
      file, alt,
      caption: text(image.caption, `${field}.caption`, true),
      credit: text(image.credit, `${field}.credit`),
      licence: text(image.licence, `${field}.licence`),
      source_url: image.source_url === undefined ? undefined : httpUrl(image.source_url, `${field}.source_url`),
    });
  }
  return images;
}

export function dayMeta(raw, calendar, day) {
  const status = choice(raw.status, ["draft", "ready"], "status");

  assert(raw.day === day && day <= calendar.days, "day must match its NN directory and fit the calendar");
  assert(raw.date === datePlus(calendar.start, day - 1), "date must equal calendar start + day − 1");
  const kind = choice(raw.kind ?? (calendar.kindDefault === "gallery" ? "article" : calendar.kindDefault), kinds, "kind");
  const summary = text(raw.summary, "summary");
  assert([...summary].length <= 280, "summary must be at most 280 characters");
  const door = record(raw.door ?? {}, "door");
  const icon = text(door.icon, "door.icon", true);
  assert(icon === undefined || calendarIdPattern.test(icon), "door.icon must be a Lucide icon name");
  const image = door.image === undefined ? undefined : imagePath(door.image, "door.image");
  const media = mediaMeta(raw.media, kind);

  const rights = raw.rights ?? [];
  assert(Array.isArray(rights), "rights must be a list");
  const seen = new Map();
  const recordingItems = new Set([...(media.youtube ? ["youtube"] : []),
    ...(media.audio ? ["audio", media.audio] : []), ...(media.video ? ["video", media.video] : [])]);
  const recordingNotes = [];
  for (const value of rights) {
    const entry = record(value, "rights entry");
    const item = text(entry.item, "rights.item");
    assert(!seen.has(item), `duplicate rights entry for ${item}`);
    const isLegacyGalleryPhoto = calendar.view === "gallery" && kind === "article" && item === image;
    const allowed = ["embed", "own", "licensed", "public-domain", "cc-by"];
    const basis = choice(entry.basis, isLegacyGalleryPhoto ? [...allowed, "unrecorded"] : allowed, "rights.basis");
    const note = text(entry.note, "rights.note");
    if (basis === "cc-by") {
      const url = note.match(/https?:\/\/[^\s)>]+/)?.[0];
      httpUrl(url, "CC BY licence");
    }
    seen.set(item, basis);
    if (recordingItems.has(item)) recordingNotes.push(note);
  }
  function checkRights(slot, file = slot) {
    const basis = seen.get(slot) ?? seen.get(file);
    assert(basis, `missing rights entry for ${slot}`);
    assert(slot === "youtube" ? basis === "embed" : basis !== "embed", `invalid rights basis for ${slot}`);
  }
  for (const [slot, file] of Object.entries(media)) {
    if (!["duration", "timing", "chapters"].includes(slot)) checkRights(slot, file);
  }
  if (image) checkRights("door.image", image);

  const links = raw.links ?? [];
  assert(Array.isArray(links), "links must be a list");
  const related = links.map(value => {
    const item = record(value, "link");
    return { title: text(item.title, "link.title"), url: httpUrl(item.url, "link.url") };
  });
  if (raw.tags !== undefined) {
    assert(Array.isArray(raw.tags), "tags must be a list");
    raw.tags.forEach(tag => text(typeof tag === "number" ? String(tag) : tag, "tag")); // YAML reads tags: [1968] as a number
  }

  return {
    draft: status === "draft" ? true : undefined,
    day, date: raw.date, title: text(raw.title, "title"), subtitle: text(raw.subtitle, "subtitle", true),
    summary, kind, door: { icon, image, category: text(door.category, "door.category", true) }, media, links: related, recordingNotes,
    images: dayImages(raw.images, seen.get(image) === "unrecorded" ? image : undefined),
  };
}

export function dayFile(folder, file) {
  return join(folder, ...file.split("/"));
}

export function songVocabulary(raw, lineCount) {
  const { items } = record(raw, "vocab");
  assert(Array.isArray(items) && items.length > 0, "vocab.items must be a non-empty list");
  return items.map((value, index) => {
    const field = `vocab.items[${index}]`;
    const item = record(value, field);
    assert(Number.isInteger(item.line) && item.line >= 1 && item.line <= lineCount,
      `${field}.line must refer to a lyric line (1–${lineCount})`);
    return {
      cz: text(item.cz, `${field}.cz`),
      en: text(item.en, `${field}.en`),
      pos: text(item.pos, `${field}.pos`, true),
      form: text(item.form, `${field}.form`),
      line: item.line,
      note: text(item.note, `${field}.note`, true),
    };
  });
}

export function gapWordParts(original) {
  const [, prefix, core, suffix] = /^([\p{P}\p{S}\s]*)(.*?)([\p{P}\p{S}\s]*)$/su.exec(original);
  return { prefix, core, suffix };
}

function gapWordKey(word) {
  return word.normalize("NFC").replace(/[\p{P}\p{S}]/gu, "").trim().toLowerCase();
}

export function songGaps(raw, song) {
  const { lines } = record(raw, "gaps");
  assert(Array.isArray(lines), "gaps.lines must be a list");
  const lyrics = song.stanzas.flat();
  const result = new Map();
  for (const value of lines) {
    const { line, gaps } = record(value, "gaps.lines entry");
    const field = `line ${JSON.stringify(line)}`;
    assert(Number.isInteger(line) && line >= 1 && line <= lyrics.length,
      `${field} must refer to a lyric line (1–${lyrics.length})`);
    assert(!result.has(line), `${field} appears more than once`);
    assert(Array.isArray(gaps) && gaps.length >= 1 && gaps.length <= 2, `${field} must have one or two gaps`);
    const words = lyrics[line - 1].words.map(({ original }) => original).filter(original => gapWordParts(original).core);
    const indexes = new Set();
    const validated = gaps.map(gap => {
      const { index, word, options, hint } = record(gap, `${field} gap`);
      const location = `${field}, index ${JSON.stringify(index)}`;
      assert(Number.isInteger(index) && index >= 0 && index < words.length,
        `${location} does not refer to a word in this line (0–${words.length - 1})`);
      assert(!indexes.has(index), `${location} appears more than once`);
      indexes.add(index);
      const key = gapWordKey(text(word, `${location} word`));
      assert(key && key === gapWordKey(words[index]),
        `${location}: word ${JSON.stringify(word)} does not match lyric word ${JSON.stringify(words[index])}`);
      assert(Array.isArray(options) && options.length >= 2 && options.length <= 6,
        `${location} must have two to six options`);
      const choices = options.map(option => text(option, `${location} option`).trim());
      const keys = choices.map(gapWordKey);
      assert(keys.every(Boolean) && new Set(keys).size === keys.length,
        `${location} options must be distinct words`);
      assert(keys.includes(key), `${location} options must include ${JSON.stringify(word)}`);
      return { index, options: choices, answer: choices[keys.indexOf(key)], hint: text(hint, `${location} hint`, true) };
    });
    result.set(line, validated.sort((a, b) => a.index - b.index));
  }
  return result;
}
