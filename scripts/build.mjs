import { execFile } from "node:child_process";
import { copyFile, lstat, mkdir, mkdtemp, readFile, readdir, rename, writeFile } from "node:fs/promises";
import { dirname, extname, join, relative, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { promisify } from "node:util";
import { imageSize } from "image-size";
import { calendarScene, scenes, sceneSvg, slotStyles } from "../src/scenes/index.mjs";
import { dayPath, padded } from "../src/shared.mjs";
import { assert, atFile, calendarMeta, dayFile, dayMeta, externalMeta, readSource, regularFile, sitesMeta, songGaps, songVocabulary, videoCaptionWords, videoCaptionWordsFile, videoChapters, yaml } from "./contract.mjs";
import { dayFragment, openingStanza, prepareBody, prepareSong, prepareYoutubeTimings } from "./fragments.mjs";

const run = promisify(execFile);
const root = fileURLToPath(new URL("../", import.meta.url));
const pretty = path => relative(process.cwd(), path);
const json = (path, value) => writeFile(path, JSON.stringify(value) + "\n");

async function checkMedia(folder, media, files) {
  if (files.some(file => file.startsWith("images/"))) {
    await atFile(join(folder, "images"), async () => {
      assert((await lstat(join(folder, "images"))).isDirectory(), "expected a real images directory");
    });
  }
  let videoDuration;
  const entries = await Promise.all(files.map(async file => {
    const path = dayFile(folder, file);
    const size = await atFile(path, async () => {
      const size = (await regularFile(path)).size;
      assert(size > 0 && size < 25_000_000, "media must be non-empty and under 25 MB");
      if (/\.(?:jpg|jpeg|webp)$/i.test(file)) {
        const poster = file === media.poster;
        const { width, height, type } = imageSize(await readFile(path));
        const expected = extname(file).toLowerCase() === ".webp" ? "webp" : "jpg";
        assert(type === expected, "image type must match its JPEG or WebP extension");
        assert(size < (poster ? 300 * 1024 : 500 * 1024), poster ? "poster must be under 300 KiB" : "image must be under 500 KiB");
        assert(poster ? width === 1280 && height === 720 : Math.max(width, height) <= 1600,
          poster ? "poster must be 1280×720" : "image longest side must be at most 1600 px");
      }
      if (file === media.captions) {
        const captions = await readFile(path, "utf8");
        const header = /^\uFEFF?WEBVTT(?:[ \t][^\r\n]*)?\r?\n/;
        const cue = /^(?:\d{2,}:)?[0-5]\d:[0-5]\d\.\d{3}[ \t]+-->[ \t]+(?:\d{2,}:)?[0-5]\d:[0-5]\d\.\d{3}(?:[ \t]|$)/m;
        assert(header.test(captions) && cue.test(captions), "captions must be a WebVTT file containing at least one cue");
      }
      if (file === media.video) {
        let result;
        try {
          result = await run("ffprobe", [
            "-v", "error", "-protocol_whitelist", "file", "-f", "mov",
            "-show_entries", "stream=codec_name,codec_type,width,height,duration:format=duration", "-of", "json", path,
          ],
            { timeout: 10_000 });
        } catch (error) {
          if (error.code === "ENOENT") throw new Error("FFprobe is required to validate video days");
          throw new Error("could not read MP4 streams with FFprobe");
        }
        const { streams, format } = JSON.parse(result.stdout);
        const video = streams.find(stream => stream.codec_type === "video");
        assert(video?.codec_name === "h264" && ((video.width === 1280 && video.height === 720) ||
          (video.width === 1920 && video.height === 1080)), "video must be H.264 at 720p or 1080p");
        assert(streams.some(stream => stream.codec_type === "audio" && stream.codec_name === "aac"), "video must have AAC audio");
        videoDuration = [video.duration, format?.duration].map(Number).find(value => Number.isFinite(value) && value > 0);
      }
      return size;
    });
    return [file, size];
  }));
  return { files: Object.fromEntries(entries), videoDuration };
}

const doorIcons = new Map();

async function doorIcon(name) {
  if (!name) return undefined;
  if (!doorIcons.has(name)) {
    const svg = readFile(join(root, "node_modules", "lucide-static", "icons", name + ".svg"), "utf8")
      .then(markup => markup.trim().replace("<svg", '<svg aria-hidden="true"'))
      .catch(error => {
        if (error.code === "ENOENT") return undefined;
        throw error;
      });
    doorIcons.set(name, svg);
  }
  return doorIcons.get(name);
}

async function loadDay(folder, calendar, day) {
  const yamlPath = join(folder, "day.yaml");
  const dayData = await yaml(yamlPath, raw => dayMeta(raw, calendar, day));
  const { chapters, ...media } = dayData.media;
  const meta = { ...dayData, media };
  const mediaUrl = file => dayPath(calendar.id, day) + file;
  const files = new Set([
    meta.door.image, meta.media.audio, meta.media.video, meta.media.captions, meta.media.poster,
    ...(meta.images ?? []).map(image => image.file),
  ].filter(Boolean));

  const markdown = join(folder, "body.md");
  const source = await readSource(markdown);
  const body = await atFile(markdown, () => prepareBody(source, mediaUrl, files, meta.images));
  let song;
  if (meta.kind === "song") {
    const path = join(folder, "song.atl.json");
    const data = await readSource(path);
    song = await atFile(path, () => prepareSong(JSON.parse(data)));
    const timingFile = "youtube.timecodes.json";
    const timingPath = join(folder, timingFile);
    const timing = await readSource(timingPath).catch(error => {
      if (error.cause?.code !== "ENOENT") throw error;
    });
    if (timing !== undefined) {
      song.youtubeCues = await atFile(timingPath, () => {
        assert(meta.media.youtube, "YouTube timecodes require media.youtube");
        return prepareYoutubeTimings(JSON.parse(timing), song);
      });
      files.add(timingFile);
    }
    const vocabFile = "vocab.json";
    const vocabPath = join(folder, vocabFile);
    const vocab = await readSource(vocabPath).catch(error => {
      if (error.cause?.code !== "ENOENT") throw error;
    });
    if (vocab !== undefined) {
      const lineCount = song.song.stanzas.reduce((count, stanza) => count + stanza.length, 0);
      song.vocabulary = await atFile(vocabPath, () => songVocabulary(JSON.parse(vocab), lineCount));
      files.add(vocabFile);
    }
    const gapsFile = "gaps.json";
    const gapsPath = join(folder, gapsFile);
    const gaps = await readSource(gapsPath).catch(error => {
      if (error.cause?.code !== "ENOENT") throw error;
    });
    if (gaps !== undefined) {
      song.gaps = await atFile(gapsPath, () => songGaps(JSON.parse(gaps), song.song));
      files.add(gapsFile);
    }
  }
  const captions = media.captions ? await readSource(dayFile(folder, media.captions)) : "";
  const wordsFile = media.captions && videoCaptionWordsFile(media.captions);
  const wordsPath = wordsFile && dayFile(folder, wordsFile);
  const words = wordsPath && await readSource(wordsPath).catch(error => {
    if (error.cause?.code !== "ENOENT") throw error;
  });
  if (words !== undefined && wordsPath) files.add(wordsFile);
  const checked = await checkMedia(folder, media, [...files]);
  if (words !== undefined && wordsPath) {
    await atFile(wordsPath, () => videoCaptionWords(JSON.parse(words), captions, checked.videoDuration));
    media.captionWords = wordsFile;
  }
  meta.files = checked.files;
  const timedSections = chapters && await atFile(yamlPath, () =>
    videoChapters(chapters, body.sections, media.duration, checked.videoDuration));
  const fragments = Object.fromEntries(["en", "cs"].map(lang => [
    lang, dayFragment(calendar, meta, { ...body, timedSections }, mediaUrl, song, lang, captions) + "\n",
  ]));
  meta.preview = { openingHtml: body.openingHtml, stanza: openingStanza(song?.song) };
  meta.door.iconSvg = await doorIcon(meta.door.icon);
  return { folder, meta, fragments };
}

async function loadContent(content) {
  const errors = [];
  const calendars = [];
  const external = [];
  for (const entry of (await readdir(content, { withFileTypes: true })).sort((a, b) => a.name.localeCompare(b.name))) {
    if (entry.name.startsWith(".")) continue;
    const folder = join(content, entry.name);
    if (!entry.isDirectory()) {
      if (entry.isSymbolicLink()) errors.push(`${folder}: symlinked calendars are unsupported`);
      continue;
    }
    try {
      const meta = await yaml(join(folder, "calendar.yaml"), raw =>
        raw.kind === "external" ? externalMeta(raw, entry.name) : calendarMeta(raw, entry.name));
      if (meta.kind === "external") {
        external.push(meta);
        continue;
      }
      const daysPath = join(folder, "days");
      let entries = [];
      try {
        assert((await lstat(daysPath)).isDirectory(), "expected a real days directory");
        entries = await readdir(daysPath, { withFileTypes: true });
      } catch (error) {
        if (error.code !== "ENOENT") throw new Error(`${daysPath}: ${error.message}`);
      }
      const days = [];
      for (const item of entries.sort((a, b) => a.name.localeCompare(b.name))) {
        if (!item.isDirectory() && !item.isSymbolicLink()) continue;
        const path = join(daysPath, item.name);
        try {
          assert(item.isDirectory() && /^(?:0[1-9]|[12][0-9]|3[01])$/.test(item.name), `${path}: expected a real NN day directory`);
          days.push(await loadDay(path, meta, Number(item.name)));
        } catch (error) {
          errors.push(error.message);
        }
      }
      calendars.push({ meta, days });
    } catch (error) {
      errors.push(error.message);
    }
  }
  if (errors.length) throw new Error(errors.map(error => error.startsWith(process.cwd() + "/") ? error.slice(process.cwd().length + 1) : error).join("\n"));
  return { calendars, external };
}

// Calendar-level routes in worker.ts, including the reveal prefix.
// Summary is a ?view=summary on a day route, and images is a media folder under a day.
const nativeSubroutes = new Set([
  "social.svg", "subscribe", "feed.xml", "feed.json", "calendar.ics", "embed", "reveal",
]);
const nativeDaySegment = /^(?:0?[1-9]|[12][0-9]|3[01])$/;

export function checkNestedSlugs({ hosts, default: fallback }, calendars) {
  const native = new Set(calendars.map(({ meta }) => meta.id));
  for (const [host, { calendars: allowed, slugs = {} }] of [...Object.entries(hosts), ["default", fallback]]) {
    const nativeBySegment = new Map();
    for (const id of allowed === "all" ? native : allowed) {
      if (!native.has(id)) continue;
      nativeBySegment.set(id, id);
      if (Object.hasOwn(slugs, id)) nativeBySegment.set(slugs[id], id);
    }
    for (const [id, slug] of Object.entries(slugs)) {
      const [prefix, route] = slug.split("/");
      if (!route) continue;
      assert(!native.has(id), id + ": only external calendars can have a two-segment slug");
      const owner = nativeBySegment.get(prefix);
      assert(!owner || !(nativeDaySegment.test(route) || nativeSubroutes.has(route)),
        host + ": external slug " + slug + " shadows a native route of " + owner);
    }
  }
}

async function writeAssets(stage, calendars, external, sites) {
  const data = join(stage, "_data");
  const assets = join(stage, "static");
  await Promise.all([mkdir(data), mkdir(assets)]);
  await json(join(data, "sites.json"), sites);
  await json(join(data, "external.json"), external);
  await json(join(data, "index.json"), calendars.map(({ meta, days }) => ({
    ...meta, entries: days.map(({ meta: { day, date, title, draft, door } }) => ({
      day, date, title, draft, coverImage: meta.view === "gallery" ? door.image : undefined,
    })),
  })));
  for (const { meta, days } of calendars) {
    const metaDir = join(data, meta.id);
    await mkdir(metaDir);
    await json(join(metaDir, "manifest.json"), { ...meta, entries: days.map(day => day.meta) });
    for (const day of days) {
      const target = join(stage, "_days", meta.id, padded(day.meta.day));
      await mkdir(target, { recursive: true });
      await writeFile(join(target, "fragment.html"), day.fragments[meta.readerLanguage]);
      const alternate = meta.readerLanguage === "cs" ? "en" : "cs";
      await writeFile(join(target, `fragment-${alternate}.html`), day.fragments[alternate]);
      for (const file of Object.keys(day.meta.files)) {
        const dest = dayFile(target, file);
        await mkdir(dirname(dest), { recursive: true });
        await copyFile(dayFile(day.folder, file), dest);
      }
    }
  }
  for (const file of ["base.css", "tokens.css", "picture.css", "song.css", "studio.css"]) await copyFile(join(root, "src/styles", file), join(assets, file));
  const positions = [];
  for (const [name, scene] of Object.entries(scenes)) {
    positions.push(slotStyles(name, scene));
    for (const theme of ["light", "dark"]) {
      await writeFile(join(assets, `${name}-${theme}.svg`), sceneSvg(scene, theme));
    }
  }
  await writeFile(join(assets, "scenes.css"), positions.join("\n"));
  for (const file of ["site.js", "song.js", "studio-tabs.js", "studio-view.js", "studio-video.js", "video-captions.js", "studio-speed.js", "studio-menu.js", "studio-resize.js", "studio-exercises.js", "studio-gaps.js", "studio-vocabulary.js", "song-source.js", "word-timing.js", "word-popover.js", "song-video.js", "day-panel.js", "preferences.js", "picture.js"]) await copyFile(join(root, "src/static", file), join(assets, file));
}

// Keep the existing preview command's flag as the selector for output and external calendars.
const preview = process.env.ADVENT_INCLUDE_DRAFTS === "1";

export async function build(
  content = join(root, "content"),
  output = join(root, preview ? ".wrangler/preview-dist" : "dist"),
  sitesFile = join(root, "config/sites.yaml"),
) {
  assert(output === join(root, "dist") || output.startsWith(join(root, ".wrangler") + "/"),
    "output must be dist/ or a test directory under .wrangler/");
  const sites = await yaml(sitesFile, sitesMeta);
  const { calendars, external } = await loadContent(content);
  checkNestedSlugs(sites, calendars);
  // A calendar that is not live yet exists only in the preview build.
  const shown = external.filter(calendar => preview || calendar.live);
  const scratchRoot = join(root, ".wrangler", "advent-builds");
  await mkdir(scratchRoot, { recursive: true });
  const scratch = await mkdtemp(join(scratchRoot, "build-"));
  const next = join(scratch, "next");
  const previous = join(scratch, "previous-dist");
  await mkdir(next);
  await writeAssets(next, calendars, shown, sites);
  await mkdir(dirname(output), { recursive: true });
  let hadPrevious = false;
  try {
    assert((await lstat(output)).isDirectory(), `${output}: expected a generated directory`);
    await rename(output, previous);
    hadPrevious = true;
  } catch (error) {
    if (error.code !== "ENOENT") throw error;
  }
  try {
    await rename(next, output);
  } catch (error) {
    if (hadPrevious) await rename(previous, output);
    throw error;
  }
  if (hadPrevious) console.log(`Previous build retained in ${pretty(previous)}`);
  for (const { meta, days } of calendars) {
    const { name, scene } = calendarScene(meta);
    if (meta.days !== scene.slots.length) {
      console.warn(`Warning: ${meta.id} has ${meta.days} days, but scene "${name}" has ${scene.slots.length} slots. Showing List only.`);
    }
    const drafts = days.filter(day => day.meta.draft).length;
    console.log(`${meta.id}: ${days.length - drafts} ready of ${meta.days}` + (drafts ? `, ${drafts} drafts` : ""));
  }
  for (const { id, live } of shown) console.log(`${id}: external${live ? "" : ", preview only"}`);
  console.log(`Built ${calendars.length} calendars into ${pretty(output)}`);
}

if (pathToFileURL(process.argv[1] ?? "").href === import.meta.url) {
  const [content, output, sitesFile] = process.argv.slice(2).map(path => resolve(path));
  build(content, output, sitesFile).catch(error => {
    console.error(error.message);
    process.exitCode = 1;
  });
}
