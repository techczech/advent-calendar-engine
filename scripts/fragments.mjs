import { Marked, Parser } from "marked";
import sanitizeHtml from "sanitize-html";
import { icon } from "../src/icons.mjs";
import { recordingHtml, videoHtml } from "../src/media-markup.mjs";
import { songRates, videoRates, speedLabel } from "../src/static/studio-speed.js";
import { escape } from "../src/shared.mjs";
import { assert, gapWordParts, imagePath, record, videoCaptionCues } from "./contract.mjs";

function photoCredit({ caption, credit, licence, source_url }) {
  const label = escape(credit) + " · " + escape(licence);
  const source = source_url ? '<a href="' + escape(source_url) + '">' + label + "</a>" : label;
  return (caption ? "<span>" + escape(caption) + "</span>" : "") + "<small>" + source + "</small>";
}

export function prepareBody(markdown, mediaUrl, images, illustrations = []) {
  assert(markdown.trim(), "body.md must contain reading text");
  const illustratedFiles = new Map(illustrations.map(image => [image.file, image]));
  const inlineIllustrations = new Set();
  const marked = new Marked({
    gfm: false,
    renderer: {
      html() { return ""; },
      heading({ depth, tokens }) {
        const level = Math.max(depth, 2);
        return `<h${level}>${this.parser.parseInline(tokens)}</h${level}>\n`;
      },
      image({ href, text }) {
        const file = imagePath(href.replace(/^\.\//, ""), "Markdown image");
        assert(text.trim(), `${file} needs alt text`);
        images.add(file);
        const image = `<img src="${mediaUrl(file)}" alt="${escape(text)}" loading="lazy">`;
        const attribution = illustratedFiles.get(file);
        if (!attribution) return image;
        inlineIllustrations.add(file);
        return '<span class="studio-inline-image">' + image + photoCredit(attribution) + "</span>";
      },
    },
  });
  const render = tokens => sanitizeHtml(marked.parser(tokens), {
    allowedTags: ["p", "h2", "h3", "h4", "h5", "h6", "ul", "ol", "li", "a", "em", "strong", "blockquote", "img", "span", "small", "br", "code", "pre", "hr"],
    allowedAttributes: { a: ["href", "title"], span: ["class"], img: ["src", "alt", "loading"], ol: ["start"] },
    allowedSchemes: ["http", "https", "mailto"],
    allowProtocolRelative: false,
  });
  const tokens = marked.lexer(markdown);
  const firstParagraph = tokens.find(token => token.type === "paragraph");
  const introduction = [];
  const blocks = [];
  let current = introduction;
  const headingParser = new Parser({});
  const headingText = headingParser.textRenderer;
  headingText.html = () => "";
  for (const token of tokens) {
    if (token.type === "heading" && token.depth === 2) {
      current = [];
      blocks.push({ title: headingParser.parseInline(token.tokens, headingText), tokens: current });
    } else {
      current.push(token);
    }
  }
  return {
    html: render(tokens),
    openingHtml: firstParagraph ? render([firstParagraph]) : "",
    introductionHtml: render(introduction),
    inlineIllustrations,
    // `title` is plain text taken from the heading (it may contain < or &): templates must use `titleHtml`.
    sections: blocks.map(({ title, tokens }) => ({ title, titleHtml: escape(title), html: render(tokens) })),
  };
}

function nonEmptyList(value, field) {
  assert(Array.isArray(value) && value.length, `${field} must be a non-empty list`);
  return value;
}

function string(value, field, required = false) {
  assert(typeof value === "string" && (!required || value.trim()), `${field} must be text`);
  return value;
}

function timings(data, stanzas) {
  if (data === undefined) return { cues: new Map() };
  record(data, "slideshowData");
  string(data.youtubeUrl, "slideshowData.youtubeUrl");
  assert(Array.isArray(data.timecodes), "slideshowData.timecodes must be a list");
  const seen = new Set();
  const lineCues = [];
  for (const value of data.timecodes) {
    const cue = record(value, "timecode");
    assert(typeof cue.itemId === "string" && /^(?:s\d+(?:-l\d+)?|sent-\d+-\d+-\d+|sent-final-\d+)$/.test(cue.itemId),
      "timecode.itemId must be an Above the Line item ID");
    assert(!seen.has(cue.itemId), `duplicate timecode for ${cue.itemId}`);
    seen.add(cue.itemId);
    assert(Number.isFinite(cue.startTime) && cue.startTime >= 0, `invalid startTime for ${cue.itemId}`);
    assert(cue.endTime === null || (Number.isFinite(cue.endTime) && cue.endTime >= cue.startTime), `invalid endTime for ${cue.itemId}`);
    const match = /^s(\d+)-l(\d+)$/.exec(cue.itemId);
    if (match) lineCues.push({ ...cue, stanza: Number(match[1]), line: Number(match[2]) });
  }
  const fits = offset => lineCues.every(cue => lineFits(stanzas, cue, offset));
  // The portable player writes zero-based IDs. Accept one-based sets that only fit the contract's numbering.
  const offset = fits(0) ? 0 : 1;
  assert(fits(offset), "line timecodes refer to lines outside the annotation");
  return { cues: byLineId(lineCues.filter(cue => cue.endTime > cue.startTime && cue.endTime !== null), offset),
    offset: lineCues.length ? offset : undefined };
}

function lineFits(stanzas, { stanza, line }, offset) {
  return line >= offset && Boolean(stanzas[stanza - offset]?.lines[line - offset]);
}

function byLineId(cues, offset) {
  return new Map(cues.map(cue => [`s${cue.stanza - offset}-l${cue.line - offset}`, cue]));
}

export function prepareYoutubeTimings(value, { song, offset }) {
  assert(Array.isArray(value), "expected a list of YouTube line timecodes");
  const seen = new Set();
  const cues = value.map(item => {
    const cue = record(item, "YouTube timecode");
    const match = typeof cue.itemId === "string" && /^s(0|[1-9]\d*)-l(0|[1-9]\d*)$/.exec(cue.itemId);
    assert(match && Object.keys(cue).length === 3, "YouTube timecode must contain itemId, startTime and endTime");
    assert(!seen.has(cue.itemId), `duplicate YouTube timecode for ${cue.itemId}`);
    seen.add(cue.itemId);
    assert(Number.isFinite(cue.startTime) && cue.startTime >= 0 &&
      Number.isFinite(cue.endTime) && cue.endTime > cue.startTime, `invalid YouTube times for ${cue.itemId}`);
    return { ...cue, stanza: Number(match[1]), line: Number(match[2]) };
  });
  const fits = base => cues.every(cue => lineFits(song.annotation.stanzas, cue, base));
  const base = offset ?? (fits(1) ? 1 : 0);
  assert(fits(base), "YouTube timecodes must refer to annotated lines using the same numbering as the song");
  return byLineId(cues, base);
}

function portableSong(raw) {
  const result = record(raw, "song");
  for (const field of ["id", "title", "sourceLang", "targetLang", "timestamp"]) string(result[field], field, true);
  string(result.sourceText, "sourceText");
  assert(/^\d{4}-\d{2}-\d{2}T/.test(result.timestamp) && Number.isFinite(Date.parse(result.timestamp)), "timestamp must be an ISO date-time");
  const annotation = record(result.annotation, "annotation");
  assert(["poem", "prose", "dialogue"].includes(annotation.textType), "invalid annotation.textType");
  const stanzas = nonEmptyList(annotation.stanzas, "annotation.stanzas").map(value => {
    const stanza = record(value, "stanza");
    return nonEmptyList(stanza.lines, "stanza.lines").map(value => {
      const line = record(value, "line");
      if (line.speaker !== undefined) string(line.speaker, "line.speaker");
      if (line.idiomaticTranslation !== undefined) string(line.idiomaticTranslation, "line.idiomaticTranslation");
      nonEmptyList(line.words, "line.words").forEach(value => {
        const word = record(value, "word");
        string(word.original, "word.original", true);
        string(word.translation, "word.translation");
        string(word.grammar, "word.grammar");
      });
      return line;
    });
  });
  const lang = /^[A-Za-z]{2,8}(?:-[A-Za-z0-9]{1,8})*$/;
  assert(lang.test(result.sourceLang) && lang.test(result.targetLang), "song languages must be language tags");
  if (result.studyHistory !== undefined) {
    assert(Array.isArray(result.studyHistory), "studyHistory must be a list");
    for (const value of result.studyHistory) {
      const session = record(value, "studyHistory session");
      for (const field of ["score", "totalWords", "durationSeconds"]) {
        assert(Number.isFinite(session[field]) && session[field] >= 0, `invalid studyHistory.${field}`);
      }
      assert(typeof session.completedAt === "string" && Number.isFinite(Date.parse(session.completedAt)), "invalid studyHistory.completedAt");
      assert(["translation", "grammar"].includes(session.gameMode), "invalid studyHistory.gameMode");
      assert(["stanza", "line"].includes(session.studyUnit), "invalid studyHistory.studyUnit");
    }
  }
  return { ...result, stanzas };
}

function section(title, markup, style = "", action = "") {
  return `<section class="panel ${style}"><div class="panel-head"><h2>${escape(title)}</h2>${action}</div>${markup}</section>`;
}

export function readingHtml(title, html) {
  return section(title, `<div class="panel-content prose">${html}</div>`);
}

export function prepareSong(raw) {
  const song = portableSong(raw);
  return { song, ...timings(song.slideshowData, song.annotation.stanzas) };
}

const quotePairs = new Map([
  ["„", "“"], ["“", "”"], ["‚", "‘"], ["‘", "’"], ['"', '"'],
]);

function lyricUnits(words, closers) {
  const units = [];
  let prefix = "";

  function opens(mark) {
    // Czech “ and ‘ can close a low quote or open a high quote.
    if (mark === closers.at(-1)) {
      closers.pop();
      return false;
    }
    const closer = quotePairs.get(mark);
    if (closer) closers.push(closer);
    return Boolean(closer) || /^[\p{Ps}\p{Pi}]$/u.test(mark);
  }

  for (const word of words) {
    if (/^[\p{P}\p{S}\s]+$/u.test(word.original)) {
      for (const mark of word.original) {
        const opening = opens(mark);
        if (opening || prefix) {
          prefix += mark;
          continue;
        }
        const previous = units.at(-1);
        if (previous) {
          previous.original += mark;
          if (Number.isFinite(word.endTime)) previous.endTime = word.endTime;
        } else {
          units.push({ original: mark });
        }
      }
    } else {
      // Keep authored word tokens intact while tracking quotes at their edges.
      for (const edge of word.original.match(/^[„“”‚‘’"]+|[„“”‚‘’"]+$/g) ?? []) {
        for (const mark of edge) opens(mark);
      }
      units.push({ ...word, original: prefix + word.original });
      prefix = "";
    }
  }
  if (prefix) units.push({ original: prefix });
  return units;
}

function stanzaLyricLines(stanza) {
  const closers = [];
  return stanza.map(line => ({ ...line, units: lyricUnits(line.words, closers) }));
}

export function openingStanza(song) {
  if (!song) return undefined;
  const opening = [];
  for (const stanza of song.stanzas) {
    opening.push(...stanzaLyricLines(stanza.slice(0, 2 - opening.length)));
    if (opening.length === 2) break;
  }
  return {
    language: song.sourceLang,
    lines: opening.map(line => line.units.map(word => word.original).join(" ")),
    translationLanguage: song.targetLang,
    translations: opening.map(line => line.idiomaticTranslation ?? ""),
  };
}

function lyricWord({ original, startTime, endTime }, source) {
  const timing = Number.isFinite(startTime) && Number.isFinite(endTime) && endTime > startTime
    ? ` data-word-start="${startTime}" data-word-end="${endTime}"` : "";
  return `<span lang="${source}" class="original" data-reader-word${timing}>${escape(original)}</span>`;
}

function lyricWords(units, source, target) {
  return units.map(word => {
    const { translation } = word;
    const grammar = word.grammar?.trim();
    const gloss = translation ? `<span lang="${target}" class="gloss">${escape(translation)}</span>` : "";
    const pair = `${gloss}${lyricWord(word, source)}`;
    return grammar || translation
      ? `<details class="word"><summary>${pair}</summary>${grammar ? `<span lang="${target}" class="grammar">${escape(grammar)}</span>` : ""}</details>`
      : `<span class="word">${pair}</span>`;
  }).join(" ");
}

function transportButton(action, label, glyph, attributes = "") {
  return `<button type="button" class="reader-control" data-reader-action="${action}" aria-label="${label}" title="${label}" ${attributes}>${glyph}</button>`;
}

function speedMenu(cs, rates) {
  const label = cs ? "Rychlost přehrávání" : "Playback speed";
  const language = cs ? "cs" : "en";
  return `${transportButton("speed", label, `<span data-speed-value>1×</span>${icon("chevron-down")}`,
    'data-reader-speed popovertarget="studio-speed" aria-haspopup="menu" aria-expanded="false"')}
    <div id="studio-speed" class="studio-speed-menu" popover role="menu" aria-label="${label}">
      <p class="studio-label" aria-hidden="true">${label}</p>
      ${rates.map(rate => `<button type="button" role="menuitemradio" aria-checked="${rate === 1}" tabindex="-1"
        data-speed-rate="${rate}">${speedLabel(rate, language)}${icon("check")}</button>`).join("")}
    </div>`;
}

function captionsMenu(cs, hasWords) {
  const label = cs ? "Titulky" : "Captions";
  const reason = cs ? "Načasování slov zatím není ověřeno" : "Word timings not verified yet";
  const modes = [["off", cs ? "Vyp." : "Off"], ["on", cs ? "Zap." : "On"], ["word", cs ? "Slovo po slově" : "Word by word"]];
  return `${transportButton("captions", label, `${icon("captions")}<span data-caption-state></span>${icon("chevron-down")}`,
    'data-reader-captions popovertarget="studio-captions-menu" aria-haspopup="menu" aria-expanded="false"')}
    <div id="studio-captions-menu" class="studio-speed-menu studio-captions-menu" popover role="menu" aria-label="${label}">
      <p class="studio-label" aria-hidden="true">${label}</p>
      ${modes.map(([mode, text]) => {
        const unavailable = mode === "word" && !hasWords;
        return `<button type="button" role="menuitemradio" aria-checked="${mode === "on"}" tabindex="-1" data-caption-mode="${mode}"${unavailable ? ' aria-disabled="true"' : ""}>
        <span>${text}${mode === "word" ? `<small${unavailable ? "" : " hidden"}>${reason}</small>` : ""}</span>${icon("check")}</button>`;
      }).join("")}
    </div>`;
}

function noteCard(cs) {
  return `<aside id="reader-word-note" class="reader-note" data-reader-note popover="manual" aria-labelledby="reader-note-word">
    <div class="reader-note-content">
      <button type="button" class="reader-control reader-note-close" data-reader-action="close-note"
        aria-label="${cs ? "Zavřít poznámku" : "Close word note"}">${icon("close")}</button>
      <b id="reader-note-word" data-note-word></b><i data-note-gloss></i><p data-note-grammar></p>
      <blockquote data-note-extra hidden></blockquote>
      <div class="reader-note-actions"><button type="button" class="button" data-note-play hidden>${icon("play")}<span></span></button>
        <a class="button" href="https://en.wiktionary.org/" target="_blank" rel="noopener noreferrer">Wiktionary</a></div>
    </div>
  </aside>`;
}

function readerDock(cs, media) {
  const hasPlayback = Boolean(media.audio || media.youtube);
  const control = (action, label, symbol, attributes) => transportButton(action, label, icon(symbol), attributes);
  const play = cs ? "Přehrát" : "Play";
  const pause = cs ? "Pozastavit" : "Pause";
  const sourceLabel = cs ? "Zdroj přehrávání" : "Play from";
  const source = (value, name, detail, glyph) => media[value]
    ? `<label><input type="radio" name="song-source" data-song-source value="${value}"><span class="studio-source-choice"><span class="studio-source-icon">${icon(glyph)}</span><span><b>${name}</b><small>${detail}</small></span></span></label>` : "";
  const sources = source("youtube", cs ? "Píseň" : "The song", cs ? "Nahrávka na YouTube" : "Recording on YouTube", "music")
    + source("audio", cs ? "Čtený text" : "Spoken reading", (cs ? "Slova čtená pomalu" : "Words read slowly") +
      (media.timing === "audio" && media.duration ? " · " + escape(media.duration) : ""), "mic-vocal");
  return `<div class="reader-dock" data-reader-dock hidden><div class="reader-dock-inner">
    ${noteCard(cs)}
    ${hasPlayback ? `<div class="reader-source"><span class="studio-label" id="studio-source-label">${sourceLabel}</span><div class="reader-sources" role="radiogroup" aria-labelledby="studio-source-label">${sources}</div></div>
    <div class="studio-transport"><div class="studio-time"><span data-line-location></span><span data-reader-time>0:00</span></div>
    <div class="studio-track"><div data-studio-segments aria-hidden="true"></div>
      <input type="range" class="reader-track" data-reader-track min="0" max="1" step="any" value="0" aria-label="${cs ? "Poloha přehrávání" : "Playback position"}"></div>
    <p data-audio-status role="status"></p>
    <div class="reader-untimed" data-reader-untimed hidden><span role="status" data-untimed-message></span>
      <button type="button" class="reader-control" data-reader-action="read-line" hidden>${cs ? "Přečíst tento řádek" : "Read this line"}</button>
    </div>` : `<div class="studio-transport">`}
    <div class="reader-transport"${hasPlayback ? "" : " data-reader-text-only"}>
      ${control("previous", cs ? "Předchozí řádek" : "Previous line", "skip-back")}
      ${hasPlayback ? transportButton("play", play, `<span class="play-icon">${icon("play")}</span><span class="pause-icon">${icon("pause")}</span><span class="studio-play-label" data-play-text></span><span class="studio-play-short" data-play-short></span>`, `data-play-label="${play}" data-pause-label="${pause}" aria-pressed="false"`) : ""}
      ${control("next", cs ? "Další řádek" : "Next line", "skip-forward")}
      ${hasPlayback ? `<span class="studio-transport-gap"></span>${control("replay", cs ? "Přehrát řádek znovu" : "Replay this line", "replay")}
        ${control("loop", cs ? "Opakovat řádek dokola" : "Loop this line", "repeat-one", 'aria-pressed="false"')}
        ${control("stop", cs ? "Zastavit po každém řádku" : "Stop after each line", "step-forward", 'aria-pressed="false"')}
        ${speedMenu(cs, songRates)}` : ""}
    </div></div>
    <button type="button" class="reader-return" data-reader-action="follow" hidden></button>
    <button type="button" class="reader-control reader-whole" data-reader-action="whole" hidden>${icon("list")} ${cs ? "Celá píseň" : "Whole song"}</button>
  </div></div>`;
}

function stanzaNavigation(stanzas, source, cs) {
  const where = cs ? "Kde jste v písni" : "Where you are";
  const refrain = cs ? "Refrén" : "Refrain";
  const stanzaButtons = (detailed) => stanzas.map(({ first, isRefrain, label, length }, index) => {
    const number = index + 1;
    const text = isRefrain ? refrain : first;
    const content = detailed
      ? `<b>${number}</b><span${isRefrain ? "" : ` lang="${source}"`}>${escape(text)}${isRefrain ? "" : "…"}</span><span data-stanza-count>${length}</span>`
      : `<span>${isRefrain ? "R" : number}</span>`;
    return `<button class="reader-stanza-button${isRefrain ? " reader-refrain" : ""}" type="button"
      data-jump-stanza="${index}" aria-label="${escape(label)}">${content}</button>`;
  }).join("");
  return {
    strip: `<nav class="reader-where" data-reader-where aria-label="${where}" hidden>
      <div class="reader-location"><b data-stanza-location></b><span data-line-location></span></div>
      ${stanzas.length > 1 ? `<div class="reader-stanza-strip">${stanzaButtons(false)}</div>` : ""}
    </nav>`,
    sidebar: `<aside class="reader-aside" data-reader-aside hidden>
      <section class="reader-aside-card"><h2>${where}</h2>
        ${stanzas.length > 1 ? `<div class="reader-stanza-list">${stanzaButtons(true)}</div>` : ""}
        <p data-line-location></p>
        <progress class="reader-track" data-reader-position max="1" value="0" aria-label="${where}"></progress>
      </section>
    </aside>`,
  };
}

function progressMarkup(cs) {
  const title = cs ? "Můj pokrok" : "My progress";
  const privacy = cs ? "Zaškrtněte, co už máte za sebou. Uloží se to v tomto prohlížeči."
    : "Tick what you have done. It stays in this browser.";
  const marks = [
    ["listened", cs ? "Jeden poslech" : "Listened once"],
    ["practised", cs ? "Procvičeno s nápovědou" : "Practised with help"],
    ["without-help", cs ? "Poslech bez nápovědy" : "Listened without help"],
    ["return", cs ? "Vrátit se k této písni" : "Come back to this"],
  ];
  const boxes = `<div class="reader-mark-row">${marks.map(([mark, label]) =>
    `<label><input type="checkbox" data-song-mark="${mark}"> ${label}</label>`).join("")}</div>`;
  return {
    button: `<button type="button" class="icon-button reader-progress-button" data-reader-progress aria-label="${title}" title="${title}" hidden>${icon("flag")}</button>`,
    ticks: `<section class="studio-ticks"><h2 class="studio-label">${cs ? "Můj pokrok" : "Your progress with this song"}</h2>${boxes}</section>`,
    end: `<section class="reader-end" data-reader-end hidden><h2>${cs ? "Konec písně" : "End of the song"}</h2><p>${privacy}</p>${boxes}</section>`,
    dialog: `<dialog class="utility reader-progress-dialog" id="reader-progress" aria-labelledby="reader-progress-title">
      <div class="dialog-bar"><h2 id="reader-progress-title">${title}</h2>
        <button type="button" class="icon-button" data-close-dialog aria-label="${cs ? "Zavřít" : "Close"}">${icon("close")}</button></div>
      <div class="dialog-body"><p>${privacy}</p>${boxes}</div>
    </dialog>`,
  };
}

function focusMarkup(cs, hasPlayback, hasGaps) {
  const whole = cs ? "Celá píseň" : "Whole song";
  const steps = cs ? ["Jen česky", "S významem slov", "S překladem řádku"]
    : ["Czech only", "With word meanings", "With the line’s meaning"];
  return {
    navigation: `<div class="studio-focus-nav" data-focus-nav hidden>
      <button type="button" class="button" data-focus-move="-1">${icon("left")} ${cs ? "Předchozí" : "Previous"}</button>
      <button type="button" class="button" data-focus-move="1">${cs ? "Další" : "Next"} ${icon("right")}</button>
    </div>`,
    tools: `<div class="reader-focus-tools" data-focus-tools hidden>
      <div class="reader-focus-steps" role="group" aria-label="${cs ? "Nápověda k řádku" : "Reveal help for this line"}">
        ${steps.map((label, i) => `<button type="button" data-focus-step="${i}" aria-pressed="${i === 0}">${label}</button>`).join("")}
        ${hasGaps ? `<button type="button" data-focus-step="3" aria-pressed="false" hidden>${cs ? "Doplň" : "Fill the gaps"}</button>` : ""}
      </div>
      <div class="studio-focus-actions">
        ${hasPlayback ? `<button type="button" class="button primary" data-focus-play aria-pressed="false"><span class="play-icon">${icon("play")}</span><span class="pause-icon">${icon("pause")}</span> <span data-focus-play-label></span></button>
          <button type="button" class="button" data-focus-repeat>${icon("replay")} ${cs ? "Zopakovat" : "Repeat"}</button>` : ""}
        <button type="button" class="button" data-focus-more>${cs ? "Více nápovědy" : "More help"}</button>
      </div>
      ${hasGaps ? '<div data-focus-gap hidden></div>' : ""}
      <button type="button" class="button" data-reader-action="progress-end" hidden>${icon("flag")}
        ${cs ? "Zaznamenat pokrok" : "Mark your progress"}
      </button>
    </div>`,
    sheet: `<dialog class="utility reader-whole-dialog" id="reader-whole" aria-labelledby="reader-whole-title">
      <div class="dialog-bar"><h2 id="reader-whole-title">${whole}</h2>
        <button type="button" class="icon-button" data-close-dialog aria-label="${cs ? "Zavřít" : "Close"}">${icon("close")}</button></div>
      <div class="dialog-body" data-reader-sheet></div>
    </dialog>`,
  };
}

function readerTools(cs, hasPlayback, canSwitchSource) {
  const shortcuts = cs ? "Klávesové zkratky" : "Keyboard shortcuts";
  const bindings = [
    ...(hasPlayback ? [
      [cs ? "Mezerník" : "Space", cs ? "Přehrát nebo pozastavit" : "Play or pause"],
      ["R", cs ? "Přehrát řádek znovu" : "Replay this line"],
    ] : []),
    ["J / ↓", cs ? "Další řádek" : "Next line"],
    ["K / ↑", cs ? "Předchozí řádek" : "Previous line"],
    ...(hasPlayback ? [
      ["L", cs ? "Opakovat řádek dokola" : "Loop this line"],
      ["S", cs ? "Zastavit po každém řádku" : "Stop after each line"],
      ...(canSwitchSource ? [["P", cs ? "Přepnout mezi písní a čteným textem" : "Switch between The song and Spoken reading"]] : []),
    ] : []),
    ["", ""],
    ["G", cs ? "Zobrazit nebo skrýt slova" : "Toggle word glosses"],
    ["T", cs ? "Zobrazit nebo skrýt překlad" : "Toggle line meaning"],
    ["M", cs ? "Zobrazit nebo skrýt mluvnici" : "Toggle grammar notes"],
    ["?", shortcuts],
    ["Esc", cs ? "Zavřít poznámku nebo dialog" : "Close the note or dialog"],
  ];
  return `<button class="icon-button" type="button" data-reader-action="shortcuts" aria-label="${shortcuts}" title="${shortcuts}" hidden>${icon("keyboard")}</button>
    <dialog class="utility reader-shortcuts" id="reader-shortcuts" aria-labelledby="reader-shortcuts-title">
      <div class="dialog-bar"><h2 id="reader-shortcuts-title">${shortcuts}</h2>
        <button type="button" class="icon-button" data-close-dialog aria-label="${cs ? "Zavřít" : "Close"}">${icon("close")}</button></div>
      <div class="dialog-body"><dl class="keymap">${bindings.map(([symbol, label]) => symbol
    ? `<dt><kbd>${symbol}</kbd></dt><dd>${label}</dd>`
    : '<dt><kbd data-studio-tab-keys></kbd></dt><dd data-studio-tab-names></dd>').join("")}</dl></div>
    </dialog>`;
}

function studioReading(day, body, mediaUrl, lang, prefix, title, extras = true) {
  const cs = lang === "cs";
  const figures = (day.images ?? []).filter(image => !body.inlineIllustrations.has(image.file)).map(image =>
    `<figure><img src="${mediaUrl(image.file)}" alt="${escape(image.alt)}" loading="lazy"><figcaption>${photoCredit(image)}</figcaption></figure>`).join("");
  const photos = figures ? `<div class="studio-figures">${figures}</div>` : "";
  const sections = body.sections.map((section, index) => ({ ...section, id: `${prefix}-${index + 1}` }));
  const notes = extras && day.recordingNotes?.length ? `<section id="${prefix}-recordings"><h2>${cs ? "O nahrávkách" : "About these recordings"}</h2>
    ${day.recordingNotes.map(note => `<p>${escape(note)}</p>`).join("")}</section>` : "";
  const links = extras && day.links.length ? `<section><h2>${cs ? "Další odkazy" : "Read more"}</h2><ul>${day.links.map(({ title, url }) =>
    `<li><a href="${escape(url)}">${escape(title)}</a></li>`).join("")}</ul></section>` : "";
  const intro = body.introductionHtml || `<p>${escape(day.summary)}</p>`;
  const nav = sections.length && prefix !== "explainer" ? `<nav class="studio-section-links" aria-label="${title}">
    <a href="#${prefix}-intro">${cs ? "Stručně" : "In short"}</a>
    ${sections.map(({ id, titleHtml }) => `<a href="#${id}">${titleHtml}</a>`).join("")}
    ${notes ? `<a href="#${prefix}-recordings">${cs ? "Nahrávky" : "Recordings"}</a>` : ""}</nav>` : "";
  return `${nav}<div class="studio-scroll studio-reading prose" tabindex="0" aria-label="${title}">
    <section id="${prefix}-intro">${intro}</section>${!sections.length ? photos : ""}
    ${sections.map(({ id, title, titleHtml, html }, index) => `<section id="${id}"${prefix === "explainer" ? ' tabindex="-1"' : ""}${title === "Words to notice" ? " data-word-notes" : ""}><h2>${titleHtml}</h2>${html}${index === 0 ? photos : ""}</section>`).join("")}
    ${links}${notes}</div>`;
}

function studioTabs(tabs, lang) {
  return `<div class="studio-tab-bar" data-studio-tab-bar hidden>
    <div class="studio-tabs" role="tablist" aria-label="${lang === "cs" ? "Části stránky" : "Parts of this day"}">
      ${tabs.map(({ name, label, short, panel, glyph }, index) => `<button type="button" role="tab" id="tab-${name}" data-studio-tab="${name}"
        aria-controls="${panel}" aria-selected="${index === 0}" tabindex="${index === 0 ? 0 : -1}"${name === "exercises" ? " hidden" : ""}>${icon(glyph)}
        <span class="studio-tab-long">${label}</span><span class="studio-tab-short">${short}</span><kbd aria-hidden="true">${index + 1}</kbd></button>`).join("")}
    </div><div class="studio-tab-tools" data-studio-tab-tools></div>
  </div>`;
}

function viewMarkup(cs, videoOnly = false, hasTranslation = false) {
  const title = cs ? "Možnosti zobrazení" : "Viewing options";
  const placements = [["under", cs ? "Pod řádkem" : "Under the line"], ["beside", cs ? "Vedle řádku" : "Beside the line"]];
  const select = (key, label, options) => `<label><span>${label}</span><select data-studio-view="${key}">
    ${options.map(([value, text]) => `<option value="${value}">${text}</option>`).join("")}</select></label>`;
  return `<button class="icon-button studio-view-button" type="button" popovertarget="studio-view" aria-label="${title}" hidden>${icon("sliders-horizontal")} <span>${cs ? "Zobrazení" : "View"}</span></button>
    <div class="studio-view" id="studio-view" popover aria-labelledby="studio-view-title">
      <h2 id="studio-view-title">${title}</h2>
      ${videoOnly ? "" : `<label><span>${cs ? "Význam slov" : "Word meanings"} <kbd>G</kbd></span><input type="checkbox" data-studio-view="gloss" checked></label>
      <label><span>${cs ? "Překlad řádku" : "Line translation"} <kbd>T</kbd></span><input type="checkbox" data-studio-view="translation" checked></label>
      <label><span>${cs ? "Mluvnice" : "Grammar"} <kbd>M</kbd></span><input type="checkbox" data-studio-view="grammar"></label>
      ${select("placement", cs ? "Poloha překladu řádku" : "Line translation placement", placements)}`}
      ${select("size", cs ? "Velikost písma" : "Text size", [["small", cs ? "Menší" : "Smaller"], ["standard", cs ? "Běžná" : "Standard"], ["large", cs ? "Větší" : "Larger"]])}
      ${videoOnly ? "" : select("columns", cs ? "Sloupce" : "Lyric columns", [["one", cs ? "Jeden" : "One"], ["two", cs ? "Dva" : "Two"]])}
      ${select("video", cs ? "Video" : "Video size", [["small", cs ? "Malé" : "Small"], ["large", cs ? "Velké" : "Large"]])}
      <div class="studio-view-site"></div>
      <p>${cs ? "Nastavení se uloží v tomto prohlížeči." : "Remembered on this browser"}</p>
    </div>`;
}

function vocabularyPanel(items, tag, cs) {
  const headings = [cs ? "Česky" : "Czech", cs ? "Anglicky" : "English", cs ? "V písni" : "In the song"];
  const rows = items.map(({ cz, en, pos, form, line, note }) => `<tr data-vocab-line="${line}">
    <td lang="cs"><span>${escape(cz)}</span>${pos ? `<small lang="en">${escape(pos)}</small>` : ""}</td>
    <td lang="en"><span>${escape(en)}</span>${note ? `<small>${escape(note)}</small>` : ""}</td>
    <td lang="cs"><a href="#lyric-line-${line}">${escape(form)}</a></td>
  </tr>`).join("");
  return `<section class="studio-pane" id="vocabulary" data-studio-panel role="tabpanel" aria-labelledby="tab-vocabulary" tabindex="0" hidden>
    <div class="studio-scroll studio-vocabulary" data-vocab-tag="${escape(tag)}">
      <div class="studio-vocab-exports">
        <button type="button" class="button" data-vocab-download="anki">${cs ? "Stáhnout pro Anki" : "Download for Anki"}</button>
        <button type="button" class="button" data-vocab-copy>${cs ? "Kopírovat pro Quizlet" : "Copy for Quizlet"}</button>
        <button type="button" class="button" data-vocab-download="csv">${cs ? "Stáhnout CSV" : "Download CSV"}</button>
      </div>
      <p>${cs ? "V Anki: Soubor → Importovat, vyberte tento soubor, pole: Přední strana, Zadní strana, Štítky."
    : "In Anki: File → Import, choose this file, fields: Front, Back, Tags"}</p>
      <p>${cs ? "V Quizletu: Vytvořit sadu → Importovat, vložte text, mezi pojmem a definicí: tabulátor, mezi kartami: nový řádek."
    : "In Quizlet: Create set → Import, paste, between term and definition: Tab, between cards: New line"}</p>
      <p data-vocab-status role="status"></p>
      <textarea data-vocab-text aria-label="${cs ? "Text pro Quizlet" : "Quizlet import text"}" readonly hidden></textarea>
      <table aria-label="${cs ? "Slovní zásoba" : "Vocabulary"}">
        <thead><tr>${headings.map((heading, column) =>
    `<th scope="col"><button type="button" data-vocab-sort="${column}">${heading}</button></th>`).join("")}</tr></thead>
        <tbody>${rows}</tbody>
      </table>
    </div>
  </section>`;
}

function lineGapAttribute(gaps, units) {
  if (!gaps) return "";
  const wordUnits = units.map(({ original }, unit) => ({ unit, ...gapWordParts(original) }))
    .filter(({ core }) => core);
  const data = gaps.map(({ index, ...gap }) => {
    const { unit, prefix, suffix } = wordUnits[index];
    return { ...gap, unit, prefix, suffix };
  });
  return ` data-line-gaps="${escape(JSON.stringify(data))}"`;
}

function songHtml({ song, cues, youtubeCues, vocabulary, gaps }, media, mediaUrl, lang, reading, tag) {
  const cs = lang === "cs";
  const part = (stanza, line) => cs ? `Přehrát sloku ${stanza}, řádek ${line}` : `Play stanza ${stanza}, line ${line}`;
  const source = escape(song.sourceLang);
  const target = escape(song.targetLang);
  const hasPlayback = media.audio || media.youtube;
  const lyricStanzas = song.stanzas.map(stanzaLyricLines);
  const stanzaTexts = lyricStanzas.map(stanza => stanza.map(line =>
    line.units.map(word => word.original.normalize("NFC").trim().replace(/\s+/g, " ")).join(" ")).join("\n"));
  const stanzas = lyricStanzas.map((stanza, index) => {
    const isRefrain = stanzaTexts.indexOf(stanzaTexts[index]) !== stanzaTexts.lastIndexOf(stanzaTexts[index]);
    const stanzaName = cs ? "Sloka" : "Stanza";
    const refrainName = cs ? "Refrén" : "Refrain";
    return {
      first: stanza[0].units.slice(0, 3).map(word => word.original).join(" ").replace(/[,.!?;:]$/, ""),
      isRefrain,
      shortLabel: isRefrain ? refrainName : `${stanzaName} ${index + 1}`,
      label: isRefrain ? `${refrainName} · ${stanzaName.toLocaleLowerCase(lang)} ${index + 1}` : `${stanzaName} ${index + 1}`,
      length: stanza.length,
    };
  });
  let number = 0;
  const translationGroups = stanzas.map(() => []);
  const lines = lyricStanzas.map((stanza, s) => `<section class="song-stanza" data-stanza="${s}" data-stanza-label="${stanzas[s].shortLabel}" aria-label="${stanzas[s].label}">
    ${stanzas.length > 1 ? `<h3 class="reader-stanza-title${stanzas[s].isRefrain ? " reader-refrain" : ""}">${stanzas[s].label}</h3>` : ""}
    ${stanza.map((line, l) => {
    const id = `s${s}-l${l}`;
    const cue = media.timing && cues.get(id);
    const youtubeCue = youtubeCues?.get(id);
    number++;
    const timing = cue ? ` data-play-line data-start="${cue.startTime}" data-end="${cue.endTime}"` : "";
    const youtubeTiming = youtubeCue ? ` data-youtube-cue-start="${youtubeCue.startTime}" data-youtube-cue-end="${youtubeCue.endTime}"` : "";
    const play = `<button class="reader-number" type="button"${timing}${youtubeTiming} aria-label="${cue || youtubeCue ? part(s + 1, l + 1) : (cs ? `Řádek ${number}` : `Line ${number}`)}" hidden><span class="studio-line-number">${number}</span><span class="studio-line-song">${icon("music")}</span><span class="studio-line-listen">${icon("mic-vocal")}</span><span class="studio-line-pause">${icon("pause")}</span></button>`;
    const { units } = line;
    const words = lyricWords(units, source, target);
    const plain = units.map(word => {
      const text = lyricWord(word, source);
      return word.translation || word.grammar ? `<button type="button" class="reader-word-trigger">${text}</button>` : text;
    }).join(" ");
    const speaker = line.speaker ? `<span class="lyric-speaker" lang="${source}">${escape(line.speaker)}</span>` : "";
    const translation = line.idiomaticTranslation
      ? `<p class="translation" lang="${target}">${escape(line.idiomaticTranslation)}</p>` : "";
    if (line.idiomaticTranslation?.trim()) {
      translationGroups[s].push(`<button type="button" class="studio-translation-row" data-translation-line="${number}">
        <span class="studio-translation-number">${number}</span><span lang="${target}">${escape(line.idiomaticTranslation)}</span>
      </button>`);
    }
    return `<div class="song-line" id="lyric-line-${number}" data-reader-line="s${s}-l${l}" tabindex="-1"${lineGapAttribute(gaps?.get(number), units)}><div class="lyric-body"><p class="reader-focus-position" data-focus-position hidden></p>${speaker}
      <div class="reader-line-help" data-line-help lang="${source}" hidden><span class="reader-line-ordinal" aria-hidden="true">${number}</span><span data-lyric-text>${plain}</span></div>
      <div id="reader-help-${number}" class="reader-line-detail"><div class="words">${play}${words}${translation ? ` <button class="reader-line-action" type="button" data-line-meaning hidden
          aria-label="${cs ? "Zobrazit překlad řádku" : "Show this line’s meaning"}" title="${cs ? "Zobrazit překlad řádku" : "Show this line’s meaning"}">${icon("message-square-quote")}</button>` : ""}</div>${translation}
        <button type="button" class="reader-hide-help" data-hide-help hidden>${cs ? "Skrýt nápovědu k řádku" : "Hide line help"}</button>
      </div><div data-focus-slot></div></div></div>`;
  }).join("")}</section>`).join("");
  const translationStanzas = translationGroups.map((rows, index) => rows.length
    ? `<section class="studio-translation-stanza" aria-label="${stanzas[index].label}">
        ${stanzas.length > 1 ? `<h3>${stanzas[index].label}</h3>` : ""}${rows.join("")}
      </section>` : "").join("");
  const fullTranslation = translationStanzas ? `<section class="studio-full-translation" id="studio-full-translation" data-full-translation
    aria-labelledby="studio-translation-title">
    <div class="studio-translation-head"><h2 id="studio-translation-title" tabindex="-1">${cs ? "Překlad" : "Translation"}</h2>
      <button type="button" class="studio-translation-back" data-translation-back>${cs ? "Zpět na text písně" : "Back to the lyrics"}</button></div>
    ${translationStanzas}
  </section>` : "";
  const timedVideo = (youtubeCues?.size ?? (media.timing === "youtube" ? cues.size : 0)) > 0;
  const video = media.youtube ? recordingHtml(media.youtube, lang, { timed: timedVideo }) : "";
  const audio = media.audio ? `<audio controls preload="none" aria-label="${cs ? "Čtený text" : "Spoken reading"}" src="${mediaUrl(media.audio)}"></audio>` : "";
  const navigation = stanzaNavigation(stanzas, source, cs);
  const progress = progressMarkup(cs);
  const focus = focusMarkup(cs, hasPlayback, Boolean(gaps?.size));
  const tabs = studioTabs([
    { name: "song", label: cs ? "Píseň" : "The song", short: cs ? "Píseň" : "Song", panel: "studio-lyrics", glyph: "music" },
    { name: "one-line", label: cs ? "Řádek po řádku" : "One line at a time", short: cs ? "Po řádku" : "One line", panel: "studio-lyrics", glyph: "list" },
    { name: "exercises", label: cs ? "Cvičení" : "Exercises", short: cs ? "Cvičení" : "Exercises", panel: "exercises", glyph: "puzzle" },
    ...(vocabulary ? [{ name: "vocabulary", label: cs ? "Slovní zásoba" : "Vocabulary", short: cs ? "Slova" : "Vocab", panel: "vocabulary", glyph: "book-open" }] : []),
    { name: "about", label: cs ? "O písni" : "About the song", short: cs ? "O písni" : "About", panel: "about", glyph: "book-open" },
  ], lang);
  return `<div class="song-reader studio-reader" data-song data-timing="${media.timing ?? ""}"${youtubeCues ? " data-youtube-sidecar" : ""}>
    ${readerTools(cs, hasPlayback, media.audio && media.youtube)}${viewMarkup(cs, false, Boolean(fullTranslation))}${focus.tools}${focus.sheet}${progress.button}${progress.dialog}${tabs}
    <div class="studio-grid">
      <section class="studio-left" aria-label="${cs ? "Přehrávání" : "What is playing"}">
        ${video ? `<div class="studio-video-strip"><div class="studio-screen">${video}<div class="studio-listening" hidden>${icon("audio-lines")} ${cs ? "Video je pozastavené · čtený text" : "Video paused · Spoken reading"}</div></div>
          <div class="studio-now-line"><b data-line-location></b><span data-studio-current-line lang="${source}"></span></div></div>` : ""}
        ${audio}${readerDock(cs, media)}${progress.ticks}
      </section>
      <section class="studio-pane" id="studio-lyrics" data-studio-panel role="tabpanel" aria-labelledby="tab-song" tabindex="0">
        <div class="studio-lyric-head" data-reader-instructions hidden>
          <span class="studio-label">${cs ? "Text písně" : "Lyrics"}</span>
          <div class="reader-help" role="group" aria-label="${cs ? "Nápověda k celé písni" : "Help for the whole song"}">
            <button type="button" data-studio-toggle="gloss" aria-pressed="true">${cs ? "Význam slov" : "Word meanings"}</button>
            <button type="button" data-studio-toggle="translation" aria-pressed="true">${cs ? "Překlad řádku" : "Line translation"}</button>
            <button type="button" data-studio-toggle="grammar" aria-pressed="false">${cs ? "Mluvnice" : "Grammar"}</button>
            ${fullTranslation ? `<button type="button" data-translation-jump aria-controls="studio-full-translation">${cs ? "Jen překlad" : "Translation only"}</button>` : ""}
          </div>
          <span class="studio-hint" data-reader-hint></span>
        </div>
        <div class="studio-scroll" data-lyrics-scroll>
          ${focus.navigation}${navigation.strip}<div class="reader-grid"><div class="song-sheet"><div class="atl">${lines}</div>${fullTranslation}${progress.end}</div>${navigation.sidebar}</div>
        </div>
      </section>
      <section class="studio-pane" id="exercises" data-studio-panel role="tabpanel" aria-labelledby="tab-exercises" tabindex="0" hidden>
        <nav class="studio-section-links studio-exercise-nav" aria-label="${cs ? "Cvičení" : "Exercises"}"></nav>
        <div class="studio-scroll studio-exercise-body"></div>
      </section>
      ${vocabulary ? vocabularyPanel(vocabulary, tag, cs) : ""}
      <section class="studio-pane" id="about" data-studio-panel role="tabpanel" aria-labelledby="tab-about" tabindex="0">
        ${reading}
      </section>
    </div>
  </div>`;
}

function transcriptRows(captions, lang) {
  return videoCaptionCues(captions).map(({ start, end, stamp, text }) => {
    const textHtml = sanitizeHtml(text.replace(/\n/g, " "), { allowedTags: [], allowedAttributes: {} });
    return `<button type="button" class="studio-transcript-line" data-cue-start="${start}" data-cue-end="${end}" lang="${lang}">
      <time>${escape(stamp.split(".")[0].replace(/^00:/, ""))}</time><span>${textHtml}</span></button>`;
  }).join("");
}

function videoStudio(day, body, mediaUrl, lang, captions) {
  const cs = lang === "cs";
  const explainer = cs ? "Vysvětlení" : "Explainer";
  const transcript = cs ? "Přepis" : "Transcript";
  const more = cs ? "Další čtení" : "Read more";
  const tabs = studioTabs([
    { name: "explainer", label: explainer, short: explainer, panel: "explainer", glyph: "book-open" },
    { name: "transcript", label: transcript, short: transcript, panel: "transcript", glyph: "captions" },
    { name: "more", label: more, short: more, panel: "more", glyph: "list" },
  ], lang);
  const videoTitle = cs ? "Video" : "The video";
  const entries = body.timedSections ?? body.sections.map(({ title }, index) => ({ title, section: index + 1 }));
  const contentsTitle = cs ? "V tomto videu" : "In this video";
  const chapters = entries.length ? `<nav class="studio-chapters" aria-labelledby="video-contents-title">
    <h2 class="studio-label" id="video-contents-title">${contentsTitle}</h2>
    <ol>${entries.map(({ title, start, section }) => {
      const href = `#explainer-${section}`;
      const timed = start !== undefined;
      const time = timed ? `${Math.floor(start / 60)}:${String(Math.floor(start % 60)).padStart(2, "0")}` : "";
      return `<li><a class="studio-chapter" href="${href}"${timed ? ` data-chapter-start="${start}"` : ""}>
        <span>${escape(title)}</span>${timed ? `<time datetime="PT${start}S">${time}</time>` : ""}</a></li>`;
    }).join("")}</ol>
    ${body.timedSections ? `<a class="studio-chapter-read" href="#explainer-${entries[0].section}" hidden>${cs ? "Přečíst tuto část" : "Read this part"}</a>` : ""}
  </nav>` : "";
  const captionLanguage = /\.([a-z]{2})\.vtt$/i.exec(day.media.captions)?.[1] ?? lang;
  const wordSource = day.media.captionWords ? ` data-caption-words="${mediaUrl(day.media.captionWords)}"` : "";
  const cues = transcriptRows(captions, captionLanguage);
  return `<div class="studio-reader studio-video-day" data-studio-video>${tabs}${viewMarkup(cs, true)}<div class="studio-grid">
    <div class="studio-left">
      <section class="studio-video-panel" aria-labelledby="video-panel-title">
        <header class="studio-video-head"><h2 id="video-panel-title">${videoTitle}</h2><span data-video-time hidden>0:00</span></header>
        <div class="studio-video-strip"><div class="studio-screen">${videoHtml(day.media, mediaUrl, lang)}</div></div>
        <div class="studio-captions" lang="${captionLanguage}" aria-hidden="true"${wordSource} hidden></div>
        <div class="studio-transport studio-video-transport" hidden>
          <input type="range" class="studio-video-scrub" min="0" max="1" step="any" value="0" data-video-seek aria-label="${cs ? "Poloha ve videu" : "Video position"}">
          <div class="reader-transport">
            ${transportButton("back", cs ? "O 10 sekund zpět" : "Back 10 seconds", icon("replay"))}
            ${transportButton("video-play", cs ? "Přehrát video" : "Play the video", `<span class="play-icon">${icon("play")}</span><span class="pause-icon">${icon("pause")}</span><span class="studio-play-label" data-video-label></span>`, 'aria-pressed="false"')}
            ${transportButton("forward", cs ? "O 10 sekund dopředu" : "Forward 10 seconds", icon("replay"))}
            <span class="studio-transport-gap"></span>
            ${captionsMenu(cs, Boolean(day.media.captionWords))}
            ${speedMenu(cs, videoRates)}
          </div>
          <p data-video-status role="status"></p>
        </div>
        ${chapters}
      </section>
      <section class="studio-ticks studio-video-ticks" hidden>
        <h2 class="studio-label">${cs ? "Můj pokrok" : "Your progress"}</h2>
        <div class="reader-mark-row">
          <label><input type="checkbox" data-video-mark="watched"> ${cs ? "Zhlédnuto" : "Watched"}</label>
          <label><input type="checkbox" data-video-mark="return"> ${cs ? "Vrátit se k videu" : "Come back to this"}</label>
        </div>
      </section>
    </div>
    <div class="studio-splitter" data-video-splitter role="separator" aria-orientation="vertical" tabindex="0"
      aria-label="${cs ? "Změnit velikost videa" : "Resize video"}" aria-valuemin="0" aria-valuemax="100" aria-valuenow="42" hidden></div>
    <section class="studio-pane" id="explainer" data-studio-panel role="tabpanel" aria-labelledby="tab-explainer" tabindex="0">
      ${studioReading(day, body, mediaUrl, lang, "explainer", explainer, false)}
    </section>
    <section class="studio-pane" id="transcript" data-studio-panel role="tabpanel" aria-labelledby="tab-transcript" tabindex="0">
      <div class="studio-scroll studio-transcript">
        <h2>${transcript}</h2>${cues || `<p>${cs ? "Přepis není k dispozici." : "No transcript is available."}</p>`}
      </div>
    </section>
    <section class="studio-pane" id="more" data-studio-panel role="tabpanel" aria-labelledby="tab-more" tabindex="0">
      <div class="studio-scroll studio-reading prose"><h2>${more}</h2>
        ${day.links.length ? `<ul>${day.links.map(({ title, url }) => `<li><a href="${escape(url)}">${escape(title)}</a></li>`).join("")}</ul>` : ""}
        ${day.recordingNotes.map(note => `<p>${escape(note)}</p>`).join("")}
      </div>
    </section>
  </div></div>`;
}

export function dayFragment(calendar, day, body, mediaUrl, song, lang, captions = "") {
  const { html } = body;
  const cs = lang === "cs";
  const reading = readingHtml(cs ? "Text" : "About this door", html);
  if (day.kind === "song") {
    return songHtml(song, day.media, mediaUrl, lang,
      studioReading(day, body, mediaUrl, lang, "about", cs ? "O písni" : "About the song"),
      `${calendar.id}-day${String(day.day).padStart(2, "0")}`);
  }
  if (day.kind === "video") {
    return videoStudio(day, body, mediaUrl, lang, captions);
  }
  if (!day.door.image) return reading;
  const photo = mediaUrl(day.door.image);
  const image = `<img src="${photo}" alt="${escape(day.title)}">`;
  if (calendar.view !== "gallery") return `<figure class="article-image">${image}</figure>${reading}`;
  const recipe = "https://www.google.com/search?q=" + encodeURIComponent((day.subtitle ?? day.title) + " recept");
  const text = `<div class="prose">
    ${day.subtitle ? `<h2 lang="${calendar.language}">${escape(day.subtitle)}</h2>` : ""}
    ${html}<p><a class="button" href="${recipe}">${icon("search")}${cs ? "Najít recept" : "Search for recipe"}</a></p>
  </div>`;
  return `<div class="food-detail"><figure><a class="food-photo" href="${photo}" data-photo>${image}
    <span>${icon("expand")}${cs ? "Zvětšit fotografii" : "Enlarge photo"}</span></a></figure>${text}</div>`;
}
