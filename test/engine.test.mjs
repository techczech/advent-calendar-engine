import { realpathSync } from "node:fs";
import { cp, mkdtemp, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { basename, resolve } from "node:path";
import { request as httpRequest } from "node:http";
import { spawnSync } from "node:child_process";
import { afterAll, beforeAll, describe, expect, test } from "vitest";
import { chromium } from "playwright-core";
import { SaxesParser } from "saxes";
import { experimental_readRawConfig, unstable_dev } from "wrangler";
import { checkNestedSlugs } from "../scripts/build.mjs";
import { dayFragment, openingStanza, prepareBody, prepareSong } from "../scripts/fragments.mjs";
import { sitesMeta, songVocabulary, videoCaptionCues, videoCaptionWords } from "../scripts/contract.mjs";
import { guidedWord, wordTimings } from "../src/static/word-timing.js";

const now = "2026-12-02T10:00:00Z";
const fixture = resolve("test/fixtures/content");
const sample = "/sample-calendar";
const songsHost = "songs.example.test";
const year = "/2026";
const future = ["Future Lantern", "Future Lantern summary sentinel.", "lantern.mp4"];
const demo = "/2026";
let worker, demoWorker, demoStarting, preview, scratch, fixtureDist, config;
let externalPreview, externalProduction, externalAssetsInProduction;

function build(content, output, { sitesFile = "test/fixtures/sites.yaml", includeDrafts = false } = {}) {
  return spawnSync(process.execPath, ["scripts/build.mjs", content, output, sitesFile], {
    encoding: "utf8", env: { ...process.env, ADVENT_INCLUDE_DRAFTS: includeDrafts ? "1" : "0" },
  });
}

async function start(label, assets, environment) {
  const path = resolve(scratch, label + ".json");
  const settings = {
    ...config,
    // Wrangler otherwise rewrites the fixture Host to the first deployed route.
    routes: [],
    main: resolve("test/worker-entry.ts"),
    assets: { ...config.assets, directory: assets },
    env: { preview: {
      ...config.env.preview,
      assets: { ...config.env.preview.assets, directory: assets },
      vars: { ...config.env.preview.vars, PREVIEW_OPEN_UNTIL: "2026-12-04" },
    } },
  };
  await writeFile(path, JSON.stringify(settings));
  return unstable_dev(settings.main, { config: path, env: environment, ip: "127.0.0.1", logLevel: "error",
    experimental: { disableExperimentalWarning: true } });
}

const request = (path, time = now, options = {}, server = worker) =>
  server.fetch(path, { ...options, redirect: "manual", headers: { "x-fixture-time": time, ...options.headers } });

function rawResponse(path, host, { time = now, headers: extraHeaders, method } = {}, server = worker) {
  return new Promise((resolve, reject) => {
    const headers = { "x-fixture-time": time, ...(host ? { host } : {}), ...extraHeaders };
    const req = httpRequest({ host: server.address, port: server.port, path, headers, method }, res => {
      res.setEncoding("utf8");
      let body = "";
      res.on("data", chunk => { body += chunk; });
      res.on("end", () => resolve({ status: res.statusCode, body, headers: res.headers }));
      res.on("error", reject);
    });
    req.on("error", reject).end();
  });
}

function parseXml(xml) {
  const root = { children: [], text: "" };
  const stack = [root];
  const parser = new SaxesParser({ xmlns: true });
  parser.on("opentag", tag => {
      const node = { ...tag, children: [], text: "" };
      stack.at(-1).children.push(node);
      stack.push(node);
  });
  parser.on("text", text => { stack.at(-1).text += text; });
  parser.on("closetag", () => stack.pop());
  parser.write(xml).close();
  return root.children[0];
}
const children = (node, name) => node.children.filter(child => child.local === name);
const child = (node, name) => children(node, name)[0];

beforeAll(async () => {
  ({ rawConfig: config } = experimental_readRawConfig({ config: "wrangler.jsonc" }));
  await mkdir(".wrangler", { recursive: true });
  scratch = await mkdtemp(resolve(".wrangler", "engine-test-"));
  fixtureDist = resolve(scratch, "fixture-dist");
  const result = build(fixture, fixtureDist);
  expect(result.status, result.stderr).toBe(0);
  expect(result.stderr).toBe(
    'Warning: dst-calendar has 2 days, but scene "dresser" has 24 slots. Showing List only.\n' +
    'Warning: sample-calendar has 24 days, but scene "town-square" has 25 slots. Showing List only.\n',
  );
  worker = await start("fixture", fixtureDist);
});

// The shared Workers are not stopped here. Wrangler's unstable_dev stop()
// can block the event loop for over a minute once several local Workers have
// run (seen with wrangler 4.165), which timed out the file after every test had
// passed. The vitest fork exits after the file and its workerd children exit
// with it.
// Those Workers can still be writing under the scratch folder, which makes the
// removal fail with ENOTEMPTY. Retry, and if it still fails leave the folder in
// the ignored .wrangler directory without failing the run.
afterAll(async () => {
  if (scratch) await rm(scratch, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }).catch(error => {
    console.warn("Could not remove the test scratch folder: " + error.message);
  });
});

test("serves the open day and marks it on the front and hub", async () => {
  const page = await request(sample + "/2/");
  expect(page.status).toBe(200);
  expect(await page.text()).toMatch(/<h1[^>]*>Quiet Song<\/h1>/);
  expect(await (await request(sample + "/")).text()).toContain('aria-current="date"');
  const hub = await (await request("/")).text();
  expect(hub).toContain("2 of 24 doors open");
  expect(hub).toContain("Today: 2 — Quiet Song");
  expect(hub.indexOf("Sample Advent")).toBeLessThan(hub.indexOf("Clock Change"));
});

test("future title, summary and media name stay out of every public surface", async () => {
  for (const path of ["/", sample + "/", sample + "/2/", sample + "/3/", sample + "/3/lantern.mp4",
    sample + "/feed.xml", sample + "/feed.json", "/sitemap.xml", "/llms.txt", sample + "/subscribe/"]) {
    const response = await request(path);
    const body = await response.text();
    for (const sentinel of future) {
      expect(body, path).not.toContain(sentinel);
      expect(JSON.stringify([...response.headers]), path).not.toContain(sentinel);
    }
  }
  expect(await (await request(sample + "/subscribe/")).text()).toMatch(new RegExp("https://feedmail\\.org/subscriptions/new\\?url=https?%3A%2F%2F[^\"]+" + encodeURIComponent(sample + "/feed.xml")));
  const locked = await request(sample + "/3/");
  expect(locked.status).toBe(200);
  expect(locked.headers.get("cache-control")).toBe("no-store");
  expect(await locked.text()).toContain("Thursday, 3 December 2026");
  expect((await request(sample + "/3/lantern.mp4", now, { headers: { range: "bytes=0-19" } })).status).toBe(404);
  expect((await request(sample + "/3/lantern.mp4", now, { method: "HEAD" })).status).toBe(404);
});

test("private manifests, fragments, media and draft artifacts have no public route", async () => {
  for (const path of ["/_data/", "/_days/", "/_data/index.json", "/_data/sample-calendar/manifest.json",
    "/_days/sample-calendar/01/fragment.html", "/_days/sample-calendar/03/lantern.mp4",
    "/%5fdata/sample-calendar/manifest.json", "/static/%2e%2e/_data/sample-calendar/manifest.json",
    "/sample-calendar/01/fragment.html", "/sample-calendar/4/audio.mp3"]) {
    expect((await request(path)).status, path).toBe(404);
  }
  expect(await (await request(sample + "/4/", "2026-12-05T00:00:00Z")).text()).not.toContain("Draft sentinel");
  for (const path of ["/static/../_data/index.json", "/static/%2e%2e/_data/index.json",
    "/static/..%2f_days/sample-calendar/03/lantern.mp4", "/static/..%5c_days/sample-calendar/03/lantern.mp4"]) {
    expect((await rawResponse(path)).status, path).toBe(404);
  }
  expect((await request("/_data/index.json", now, { method: "POST" })).status).toBe(404);
  expect((await request("/static/base.css")).status).toBe(200);
});

test("publishes parseable RSS 2.0 and JSON Feed in reverse date order", async () => {
  const response = await request(sample + "/feed.xml");
  const rss = parseXml(await response.text());
  expect(rss.local).toBe("rss");
  expect(rss.attributes.version.value).toBe("2.0");
  const channel = child(rss, "channel");
  expect(children(channel, "link").find(node => node.prefix === "atom").attributes.rel.value).toBe("self");
  const items = children(channel, "item");
  expect(items.map(item => child(item, "title").text)).toEqual(["Quiet Song", "Winter Song"]);
  expect(child(items[0], "pubDate").text).toBe("Wed, 02 Dec 2026 00:00:00 GMT");
  expect(child(items[0], "description").text).toBe("An untimed song remains readable.");
  expect(child(items[0], "link").text).toMatch(/\/sample-calendar\/2\/$/);
  const feed = await (await request(sample + "/feed.json")).json();
  expect(feed.items.map(item => item.title)).toEqual(["Quiet Song", "Winter Song"]);
  expect(feed.items[0].date_published).toBe("2026-12-02T00:00:00.000Z");
  const urls = children(parseXml(await (await request("/sitemap.xml")).text()), "url");
  expect(urls.map(url => child(url, "loc").text)).toEqual(expect.arrayContaining([expect.stringMatching(/\/sample-calendar\/2\/$/)]));
  expect(urls.map(url => child(url, "loc").text)).not.toEqual(expect.arrayContaining([expect.stringMatching(/\/sample-calendar\/3\/$/)]));
});

test.each([
  [sample + "/2/", "2026-12-01T23:59:59Z", "2026-12-02T00:00:00Z", "Quiet Song"],
  ["/dst-calendar/1/", "2026-03-28T23:59:59Z", "2026-03-29T00:00:00Z", "Sunday Clock"],
  ["/dst-calendar/2/", "2026-03-29T22:59:59Z", "2026-03-29T23:00:00Z", "Monday Clock"],
])("opens %s at the London midnight boundary", async (path, before, after, title) => {
  expect(await (await request(path, before)).text()).not.toContain(title);
  expect(await (await request(path, after)).text()).toContain(title);
});

test("feed timestamps use the offset at midnight, including the DST change date", async () => {
  const feed = await (await request("/dst-calendar/feed.json", "2026-03-30T12:00:00Z")).json();
  expect(feed.items.map(item => item.date_published)).toEqual([
    "2026-03-29T23:00:00.000Z", "2026-03-29T00:00:00.000Z",
  ]);
});

test("renders accessible song glosses, only timed controls, and sanitised Markdown", async () => {
  const timed = await (await request(sample + "/1/")).text();
  expect(timed).toContain('data-start="0.1" data-end="0.3"');
  expect(timed.match(/data-play-line/g)).toHaveLength(1);
  expect(timed).toContain("<details");
  expect(timed).toContain("Snow is falling.");
  expect(timed).toContain("<audio");
  expect(timed).toContain("<b>Spoken reading</b>");
  expect(timed).toContain("Video paused · Spoken reading");
  expect(timed).toContain('data-timing="audio"');
  expect(timed).toContain('data-youtube="M7lc1UVf-VE"');
  expect(timed).not.toMatch(/<iframe|data-youtube-cue-|data-youtube-sidecar/);
  const lineWords = [...timed.matchAll(/<span lang="cs" class="original" data-reader-word([^>]*)>([^<]+)<\/span>/g)];
  expect(lineWords.map(match => match.slice(1))).toEqual([
    ["", "Sníh"], ["", "padá."], ["", "Sníh"], ["", "padá."],
    ["", "Dál."], ["", "Dál."],
  ]);
  const untimed = await (await request(sample + "/2/")).text();
  expect(untimed).toContain("It goes on.");
  expect(untimed).not.toMatch(/data-play-line|RAW_HTML_SENTINEL|javascript:/);
});

test("renders each annotated reader line and associates every valid cue with its line", async () => {
  const annotation = JSON.parse(await readFile(resolve(fixture, "sample-calendar/days/01/song.atl.json"), "utf8"));
  const expected = annotation.annotation.stanzas.flatMap((stanza, s) =>
    stanza.lines.map((line, l) => ({ id: `s${s}-l${l}`, translation: line.idiomaticTranslation })));
  const cues = new Map(annotation.slideshowData.timecodes.map(cue => [cue.itemId, cue]));
  const response = await request(sample + "/1/");
  expect(response.status).toBe(200);
  const page = await response.text();
  const rendered = [...page.matchAll(/data-reader-line="([^"]+)"([\s\S]*?)(?=data-reader-line="|<\/section>)/g)];
  expect(rendered.map(([, id]) => id)).toEqual(expected.map(line => line.id));
  for (const [index, line] of expected.entries()) {
    const markup = rendered[index][2];
    expect(markup).toContain(line.translation);
    const cue = cues.get(line.id);
    if (cue) expect(markup).toContain(`data-start="${cue.startTime}" data-end="${cue.endTime}"`);
    else expect(markup).not.toContain("data-start");
  }
});

test("keeps reader data and optional files out of locked and draft songs", async () => {
  const imageName = "illustration.jpg";
  const timecodes = "youtube.timecodes.json";
  const files = ["audio.mp3", "song.atl.json", imageName, timecodes];

  async function assertPrivate(day, time, server) {
    for (const query of ["", "?view=summary"]) {
      const response = await request(`${sample}/${day}/${query}`, time, {}, server);
      expect(response.status, query).toBe(200);
      expect(await response.text(), query).not.toMatch(/data-reader-|data-play-line|data-youtube|Sníh|Snow is falling|>snow<|>subject<|audio\.mp3|M7lc1UVf-VE|illustration\.jpg|Timed Illustration Sentinel|data-reader-word|A timed song/i);
    }
    for (const file of [...files, "fragment.html"]) {
      for (const path of [`${sample}/${day}/${file}`, `/_days/sample-calendar/0${day}/${file}`]) {
        const response = await request(path, time, {}, server);
        expect(response.status, path).toBe(404);
        expect(await response.text(), path).toBe("Not found\n");
      }
    }
  }

  const draftSource = resolve(scratch, "draft-song-source");
  const draftOutput = resolve(scratch, "draft-song-dist");
  await cp(fixture, draftSource, { recursive: true });
  const calendarFile = resolve(draftSource, "sample-calendar/calendar.yaml");
  await writeFile(calendarFile, (await readFile(calendarFile, "utf8")).replace("days: 24", "days: 25"));
  const days = resolve(draftSource, "sample-calendar/days");
  const first = resolve(days, "01");
  const yaml = resolve(first, "day.yaml");
  await writeFile(yaml, (await readFile(yaml, "utf8")) + `\nimages:
  - file: ${imageName}
    alt: Timed Illustration Sentinel.
    credit: Example photographer
    licence: "In copyright; shown for educational illustration"
`);
  await cp(resolve(days, "03/poster.jpg"), resolve(first, imageName));
  const authored = [{ itemId: "s0-l0", startTime: 13.1, endTime: 17 }];
  await writeFile(resolve(first, timecodes), JSON.stringify(authored));
  await cp(first, resolve(days, "04"), { recursive: true });
  await writeFile(resolve(days, "04/day.yaml"), (await readFile(yaml, "utf8")).replace("day: 1", "day: 4")
    .replace("2026-12-01", "2026-12-04").replace("status: ready", "status: draft")
    .replace("title: Winter Song", "title: Draft song sentinel"));
  const result = build(draftSource, draftOutput);
  expect(result.status, result.stderr).toBe(0);
  const draft = resolve(draftOutput, "_days/sample-calendar/04");
  const privateMarkup = await readFile(resolve(draft, "fragment.html"), "utf8");
  expect(privateMarkup).toContain('src="/sample-calendar/4/audio.mp3"');
  expect(privateMarkup).toContain('data-youtube-cue-start="13.1" data-youtube-cue-end="17"');
  expect(JSON.parse(await readFile(resolve(draft, timecodes), "utf8"))).toEqual(authored);
  expect((await readFile(resolve(draft, imageName))).length).toBeGreaterThan(0);

  const server = await start("draft-song-in-production", draftOutput);
  try {
    await assertPrivate(1, "2026-11-30T23:59:59Z", server);
    const afterDraft = "2026-12-05T10:00:00Z";
    await assertPrivate(4, afterDraft, server);
    const picture = await (await request(sample + "/?view=picture", afterDraft, {}, server)).text();
    expect(picture).toMatch(/class="picture-door picture-locked" data-slot="4"[^>]*data-locked/);
    expect(picture).not.toContain("Draft song sentinel");
    expect(picture).toContain("3 of 25 doors open");
    const reviewed = await request(`${sample}/reveal/4`, "2026-12-05T10:00:00Z", {}, server);
    expect(await reviewed.text()).toContain(`src="${sample}/reveal/4/${imageName}"`);
    expect(await (await request(`${sample}/reveal/4/${timecodes}`, now, {}, server)).json()).toEqual(authored);
    expect((await request(`${sample}/reveal/4/${imageName}`, now, {}, server)).status).toBe(200);
    const opened = await request(`${sample}/1/${timecodes}`, now, {}, server);
    expect(await opened.json()).toEqual(authored);
    expect((await request(`${sample}/1/${imageName}`, now, {}, server)).status).toBe(200);
    const page = await (await request(`${sample}/1/`, now, {}, server)).text();
    expect(page).toContain('data-youtube-cue-start="13.1" data-youtube-cue-end="17"');
    expect(page).toMatch(/<figure><img[^>]*illustration\.jpg[^>]*Timed Illustration Sentinel[^>]*><figcaption>[\s\S]*?Example photographer · In copyright; shown for educational illustration<\/small><\/figcaption>/);
  } finally {
    await server.stop();
  }
});

test("shows text and help without playback controls on a song with no audio or cues", async () => {
  const page = await (await request(sample + "/2/")).text();
  expect(page).toContain('data-reader-line="s0-l0"');
  expect(page).toContain('data-studio-toggle="translation"');
  expect(page).not.toMatch(/<audio|data-play-line|data-play-performance|data-reader-action="(?:play|replay|loop|speed)"|data-reader-time|data-start=/);
});

test("serves the captioned video and its media after opening", async () => {
  const after = "2026-12-03T00:00:00Z";
  const page = await (await request(sample + "/3/", after)).text();
  expect(page).toMatch(/<video controls preload="none" poster="[^"]+poster\.jpg"/);
  expect(page).toMatch(/<track kind="captions"[^>]+default>/);
  expect(page).toContain("The explanation appears below");
  const media = await request(sample + "/3/lantern.mp4", after, { headers: { range: "bytes=0-19" } });
  expect(media.status).toBe(206);
  expect((await media.arrayBuffer()).byteLength).toBe(20);
  expect(media.headers.get("content-range")).toMatch(/^bytes 0-19\/\d+$/);
  const suffix = await request(sample + "/3/lantern.mp4", after, { headers: { range: "bytes=-10" } });
  expect(suffix.status).toBe(206);
  expect((await suffix.arrayBuffer()).byteLength).toBe(10);
  const impossible = await request(sample + "/3/lantern.mp4", after, { headers: { range: "bytes=50000000-" } });
  expect(impossible.status).toBe(416);
  expect(impossible.headers.get("content-range")).toMatch(/^bytes \*\/\d+$/);
});

test("gates video word timings with the day and rewrites their URL for year and reveal routes", async () => {
  const file = "video.en.words.json";
  const before = "2026-12-02T23:59:59Z";
  const time = "2026-12-03T00:00:00Z";
  expect((await rawResponse(year + "/3/" + file, songsHost, { time: before, method: "HEAD" })).status).toBe(404);
  const locked = await rawResponse(year + "/3/", songsHost, { time: before });
  expect(locked.body).not.toContain(file);
  expect((await request(sample + "/3/" + file, before)).status).toBe(404);
  expect((await request("/_days/sample-calendar/03/" + file, time)).status).toBe(404);
  for (const path of [year + "/3/", year + "/reveal/3/"]) {
    const page = await rawResponse(path, songsHost, { time });
    expect(page.body).toContain(`data-caption-words="${path}${file}"`);
    const data = await rawResponse(path + file, songsHost, { time });
    expect(data.status).toBe(200);
    expect(data.headers["content-type"]).toContain("application/json");
    expect(JSON.parse(data.body).map(word => word.w)).toEqual(["A", "dark", "screen."]);
  }
});

test("treats only the first captions block as the WebVTT header", () => {
  const captions = "WEBVTT\n\nWEBVTT-intro\n00:00:00.000 --> 00:00:01.000\nHello\n";
  expect(videoCaptionCues(captions).map(cue => cue.text.trim())).toEqual(["Hello"]);
  expect(() => videoCaptionWords([{ t: 0, e: 0.5, w: "Hello", cue: 0 }], captions, 1)).not.toThrow();
});

test("rejects video word timings whose first word is over 150 ms out of sync", async () => {
  const broken = resolve(scratch, "misaligned-words");
  await cp(fixture, broken, { recursive: true });
  const path = resolve(broken, "sample-calendar/days/03/video.en.words.json");
  const words = JSON.parse(await readFile(path, "utf8"));
  Object.assign(words[0], { t: 0.16, e: 0.17 });
  await writeFile(path, JSON.stringify(words));
  const result = build(broken, resolve(scratch, "misaligned-words-dist"));
  expect(result.status).toBe(1);
  expect(result.stderr).toMatch(/video\.en\.words\.json:.*cue 1.*150 ms/);
});

test("builds authored video chapters only into the gated day", async () => {
  const after = "2026-12-03T00:00:00Z";
  const open = await (await request(sample + "/3/", after)).text();
  expect(open).toContain('data-chapter-start="0.12"');
  expect(open).toContain("A brighter lantern");
  const manifest = await readFile(resolve(fixtureDist, "_data/sample-calendar/manifest.json"), "utf8");
  expect(manifest).not.toMatch(/"chapters"|A brighter lantern/);
  expect(await (await request(sample + "/3/")).text()).not.toContain("A brighter lantern");
  expect((await request(sample + "/3/lantern.mp4")).status).toBe(404);
});

test.each([
  ["title", "Missing heading", /chapter 2.*Missing heading.*heading/i],
  ["duration", "0.24", /chapter 2.*A brighter lantern.*duration/i],
  ["order", "0", /chapter 2.*A brighter lantern.*increasing/i],
])("rejects a video chapter with invalid %s", async (name, value, error) => {
  const broken = resolve(scratch, "chapter-" + name);
  await cp(fixture, broken, { recursive: true });
  const path = resolve(broken, "sample-calendar/days/03/day.yaml");
  const source = await readFile(path, "utf8");
  await writeFile(path, name === "title"
    ? source.replace("A brighter lantern", value)
    : source.replace("start: 0.12", "start: " + value));
  const result = build(broken, resolve(scratch, "invalid-chapter-" + name));
  expect(result.stderr).toContain("sample-calendar/days/03/day.yaml:");
  expect(result.stderr).toMatch(error);
  expect(result.status).toBe(1);
});

test("fails a video build with a file-specific missing-caption error", async () => {
  const broken = resolve(scratch, "missing-captions");
  await cp(fixture, broken, { recursive: true });
  const path = resolve(broken, "sample-calendar/days/03/day.yaml");
  await writeFile(path, (await readFile(path, "utf8")).replace("  captions: video.en.vtt\n", ""));
  const result = build(broken, resolve(scratch, "invalid-dist"));
  expect(result.status).toBe(1);
  expect(result.stderr).toMatch(/sample-calendar\/days\/03\/day\.yaml:.*captions/i);
});

test("preview binding opens doors with no-store while production ignores URL and header overrides", async () => {
  const path = sample + "/3/";
  const closed = await request(path + "?PREVIEW_OPEN_UNTIL=2026-12-24", now, {
    headers: { "PREVIEW_OPEN_UNTIL": "2026-12-24" },
  });
  expect(await closed.text()).not.toContain("Future Lantern");
  preview = await start("preview", resolve(scratch, "fixture-dist"), "preview");
  const opened = await request(path, now, {}, preview);
  expect(await opened.text()).toContain("Future Lantern");
  expect(opened.headers.get("cache-control")).toBe("no-store");
  const draft = await request(sample + "/4/", now, {}, preview);
  expect(draft.headers.get("cache-control")).toBe("no-store");
  expect(draft.headers.get("x-robots-tag")).toBe("noindex");
  expect(await draft.text()).toContain("Draft sentinel");
});

function demoCalendarWorker() {
  demoStarting ??= (async () => {
    const output = resolve(scratch, "demo-dist");
    const result = build(resolve("content"), output, { sitesFile: "config/sites.yaml" });
    expect(result.status, result.stderr).toBe(0);
    demoWorker = await start("demo", output);
    return demoWorker;
  })();
  return demoStarting;
}

test("serves the demo song, article and captioned video on their opening dates", async () => {
  const server = await demoCalendarWorker();
  const get = (path, time, options) => request(path, time, options, server);

  const hub = await (await get("/")).text();
  expect(hub).toContain('href="/2026/"');
  const redirect = await get("/demo-2026/2/");
  expect(redirect.status).toBe(301);
  expect(new URL(redirect.headers.get("location")).pathname).toBe(demo + "/2/");

  const front = await (await get(demo + "/")).text();
  expect(front).toContain("2 of 3 doors open");
  expect(front).not.toContain("A captioned video");
  expect(await (await get(demo + "/?lang=cs")).text()).toContain("Otevřená okénka: 2 z 3");
  const song = await (await get(demo + "/1/")).text();
  expect(song).toContain("Kde domov můj");
  expect(song).toContain("e12rGRO4JuA");
  expect(song).toContain("Dobroš");
  for (const file of ["audio.mp3", "vocab.json", "gaps.json", "youtube.timecodes.json",
    "images/josef-kajetan-tyl-portrait.jpg", "images/frantisek-skroup-portrait.jpg", "images/estates-theatre-prague.jpg"]) {
    expect((await get(demo + "/1/" + file, now, { method: "HEAD" })).status, file).toBe(200);
  }
  const article = await (await get(demo + "/2/")).text();
  expect(article).toContain("How the calendar works");
  expect(article).toContain("Each door opens at midnight in London");
  expect(article).not.toMatch(/<img[ >]/);

  expect((await get(demo + "/3/lantern.mp4")).status).toBe(404);
  const afterMidnight = "2026-12-03T00:00:00Z";
  const video = await (await get(demo + "/3/", afterMidnight)).text();
  expect(video).toContain("A captioned video");
  expect(video).toContain('src="/2026/3/video.en.vtt"');
  expect(video).toContain('data-caption-words="/2026/3/video.en.words.json"');
  expect((await get(demo + "/3/video.en.words.json", afterMidnight)).status).toBe(200);
  expect(await (await get(demo + "/3/video.en.vtt", afterMidnight)).text()).toContain("A dark screen.");
  expect((await get(demo + "/3/lantern.mp4", afterMidnight, { method: "HEAD" })).status).toBe(200);
});

test("explicit YouTube timing keeps the spoken audio and supports one-based line IDs", async () => {
  const copy = resolve(scratch, "youtube-timed");
  const output = resolve(scratch, "youtube-dist");
  await cp(fixture, copy, { recursive: true });
  const folder = resolve(copy, "sample-calendar/days/01");
  const yaml = resolve(folder, "day.yaml");
  await writeFile(yaml, (await readFile(yaml, "utf8")).replace("  audio: audio.mp3", "    end: 45\n  audio: audio.mp3\n  timing: youtube"));
  const song = resolve(folder, "song.atl.json");
  await writeFile(song, (await readFile(song, "utf8")).replace("s0-l0", "s1-l2"));
  const result = build(copy, output);
  expect(result.status, result.stderr).toBe(0);
  const songHtml = await readFile(resolve(output, "_days/sample-calendar/01/fragment.html"), "utf8");
  expect(songHtml).toContain('data-timing="youtube"');
  expect(songHtml).toContain('data-youtube-end="45"');
  expect(songHtml).toContain('aria-label="Play stanza 1, line 2"');
  expect(songHtml).toContain('src="/sample-calendar/1/audio.mp3"');
});

test("uses the reader language for the calendar interface and dates", async () => {
  const page = await (await request("/dst-calendar/2/", "2026-03-29T22:59:59Z")).text();
  expect(page).toContain('<html lang="en">');
  expect(page).toContain('<main id="main" tabindex="-1" lang="cs">');
  expect(page).toContain("<h1>Okénko 2</h1>");
  expect(page).toContain("30. března 2026");
});

test("applies the request hostname allowlist to all calendar routes and discovery documents", async () => {
  const host = "songs.example.test:8443";
  const songs = await rawResponse("/", host);
  expect(songs.status).toBe(200);
  expect(songs.body).toContain("<h1>Song calendars</h1>");
  expect(songs.body).toContain("Sample Advent");
  expect(songs.body).not.toContain("Clock Change");
  const alias = await rawResponse("/", "www.songs.example.test");
  expect(alias.body).toContain("Song calendars");
  for (const path of ["/sitemap.xml", "/llms.txt"]) {
    const { body } = await rawResponse(path, host);
    expect(body).toContain("songs.example.test:8443/2026/");
    expect(body).not.toContain("dst-calendar");
  }
  const clocks = await rawResponse("/", "clocks.example.test");
  expect(clocks.body).toContain("Clock Change");
  expect(clocks.body).not.toContain("Sample Advent");
  for (const path of ["/", "/1/", "/1/audio.mp3", "/feed.xml", "/feed.json", "/subscribe/", "/social.svg"]) {
    expect((await rawResponse(sample + path, "clocks.example.test")).status, path).toBe(404);
  }
  expect((await rawResponse(year + "/1/audio.mp3", host)).status).toBe(200);
  const { body } = await rawResponse("/", "preview.example.test");
  expect(body).toContain("Sample Advent");
  expect(body).toContain("Clock Change");
});

test("serves year addresses per host and keeps long addresses on the default host", async () => {
  const songs = await rawResponse(year + "/", songsHost);
  expect(songs.status).toBe(200);
  expect(songs.body).toContain("Sample Advent");
  expect(songs.body).toContain('href="/2026/subscribe/"');
  expect(songs.body).toContain('href="/2026/feed.xml"');
  expect(songs.body).toContain('href="/2026/feed.json"');
  expect(songs.body).toContain('href="/2026/calendar.ics"');
  expect(songs.body).toContain("songs.example.test/2026/embed/");
  expect(songs.body).toContain('data-heart="/sample-calendar/1/"');
  expect(songs.body).not.toMatch(/(?:href|src)="[^"]*\/sample-calendar\//);
  const clocks = await rawResponse(year + "/", "clocks.example.test");
  expect(clocks.status).toBe(200);
  expect(clocks.body).toContain("Clock Change");
  const hub = await rawResponse("/", songsHost);
  expect(hub.body).toContain('href="/2026/"');
  expect(hub.body).toContain('href="/2026/1/" data-door');
  const day = await rawResponse(year + "/1/", songsHost);
  expect(day.status).toBe(200);
  expect(day.body).toMatch(/rel="canonical" href="[^"]+\/2026\/1\/"/);
  expect(day.body).toMatch(/property="og:url" content="[^"]+\/2026\/1\/"/);
  expect(day.body).toMatch(/property="og:image" content="[^"]+\/2026\/social\.svg"/);
  expect(day.body).toContain('src="/2026/1/audio.mp3"');
  expect(day.body).toContain('data-visited-door="/sample-calendar/1/"');
  expect(day.body).not.toContain('src="/sample-calendar/1/audio.mp3"');
  expect((await rawResponse(year + "/1/audio.mp3", songsHost)).status).toBe(200);
  expect((await rawResponse(year + "/social.svg", songsHost)).headers["content-type"]).toContain("image/svg+xml");
  const subscribe = await rawResponse(year + "/subscribe/", songsHost);
  expect(subscribe.body).toContain(encodeURIComponent("http://songs.example.test/2026/feed.xml"));
  const embed = await rawResponse(year + "/embed/?theme=dark", songsHost);
  expect(embed.body).toContain('href="/2026/2/"');
  const ics = await rawResponse(year + "/calendar.ics", songsHost);
  expect(ics.body).toContain("URL:http://songs.example.test/2026/1/");
  expect(ics.body).toContain("UID:http://songs.example.test/sample-calendar/1/");

  const videoTime = { time: "2026-12-03T00:00:00Z" };
  for (const query of ["", "?view=summary"]) {
    const video = await rawResponse(year + "/3/" + query, songsHost, videoTime);
    expect(video.status).toBe(200);
    expect(video.body).toContain('poster="/2026/3/poster.jpg"');
    expect(video.body).toContain('src="/2026/3/lantern.mp4"');
    expect(video.body).toContain('src="/2026/3/video.en.vtt"');
    expect(video.body).not.toContain("/sample-calendar/3/lantern.mp4");
  }
  expect((await rawResponse(sample + "/", "preview.example.test")).status).toBe(200);
  expect((await rawResponse("/dst-calendar/", "preview.example.test")).status).toBe(200);
  expect((await rawResponse(year + "/", "preview.example.test")).status).toBe(404);
});

test("redirects legacy paths with a 301 and preserves the suffix and query", async () => {
  for (const suffix of ["", "/", "/1/?view=summary&lang=cs", "/01/", "/1/audio.mp3?x=a%2Fb&x=2",
    "/subscribe/", "/feed.xml", "/feed.json", "/embed/?theme=dark", "/calendar.ics", "/social.svg"]) {
    const response = await rawResponse(sample + suffix, songsHost);
    expect(response.status, suffix).toBe(301);
    expect(response.headers.location).toBe("http://songs.example.test" + year + suffix);
  }
  const head = await rawResponse(sample + "/1/audio.mp3", songsHost, { method: "HEAD" });
  expect(head.status).toBe(301);
  expect(head.body).toBe("");
});

test("the year address and its redirect cannot disclose a locked door", async () => {
  for (const suffix of ["/3/", "/3/?view=summary", "/3/lantern.mp4", "/3/fragment.html"]) {
    const old = await rawResponse(sample + suffix, songsHost);
    expect(old.status).toBe(301);
    const response = await rawResponse(year + suffix, songsHost, { headers: { range: "bytes=0-10" } });
    expect(response.status).toBe(suffix.includes(".") ? 404 : 200);
    expect(response.headers["cache-control"]).toBe("no-store");
    for (const sentinel of future) {
      expect(old.body + response.body + JSON.stringify(response.headers)).not.toContain(sentinel);
    }
  }
  expect((await rawResponse(year + "/3/lantern.mp4", songsHost, { method: "HEAD" })).status).toBe(404);
});

test("feed links use the year while historical RSS GUIDs and JSON item IDs stay stable", async () => {
  const origin = "http://songs.example.test";
  const xml = await rawResponse(year + "/feed.xml", songsHost);
  expect(xml.status).toBe(200);
  const channel = child(parseXml(xml.body), "channel");
  const atom = children(channel, "link").find(node => node.prefix === "atom");
  expect(atom.attributes.href.value).toBe(origin + year + "/feed.xml");
  const json = await rawResponse(year + "/feed.json", songsHost);
  expect(json.status).toBe(200);
  const feed = JSON.parse(json.body);
  expect(feed.home_page_url).toBe(origin + year + "/");
  expect(feed.feed_url).toBe(origin + year + "/feed.json");
  for (const [index, day] of [2, 1].entries()) {
    const item = children(channel, "item")[index];
    expect(child(item, "guid").text).toBe(origin + sample + "/" + day + "/");
    expect(child(item, "link").text).toBe(origin + year + "/" + day + "/");
    expect(feed.items[index].id).toBe(origin + sample + "/" + day + "/");
    expect(feed.items[index].url).toBe(origin + year + "/" + day + "/");
  }
});

test("sitemap and llms discovery use only public slugs on a configured host", async () => {
  const origin = "http://songs.example.test";
  const sitemap = await rawResponse("/sitemap.xml", songsHost);
  const urls = children(parseXml(sitemap.body), "url").map(url => child(url, "loc").text);
  expect(urls).toEqual(["/", "/2026/", "/2026/subscribe/", "/2026/1/", "/2026/2/"].map(path => origin + path));
  const llms = await rawResponse("/llms.txt", songsHost);
  expect(llms.body).toContain(origin + year + "/feed.xml");
  expect(llms.body).not.toContain(sample);
});

test("rejects duplicate slugs or slugs that would shadow a legacy address on the same host", () => {
  const config = slugs => ({
    sites: [{ hosts: [songsHost], title: "Advent", calendars: Object.keys(slugs), slugs }],
    default: { title: "Advent", calendars: "all" },
  });
  expect(() => sitesMeta(config({ "sample-calendar": "2026", "another-calendar": "2026" }))).toThrow(/repeats slug 2026/);
  expect(() => sitesMeta(config({ "sample-calendar": "2026", "another-calendar": "sample-calendar" }))).toThrow(/shadows calendar ID sample-calendar/);
});

test.each(["2026", "sample-calendar"])("external slugs cannot claim native sub-routes through the %s address on the same host", async prefix => {
  const content = resolve(scratch, "nested-slug-source-" + prefix);
  const native = resolve(content, "sample-calendar");
  const archived = resolve(content, "archive");
  await mkdir(native, { recursive: true });
  await mkdir(archived);
  await cp(resolve(fixture, "sample-calendar/calendar.yaml"), resolve(native, "calendar.yaml"));
  await writeFile(resolve(archived, "calendar.yaml"), `kind: external
title: Archive
year: 2025
made_with: myadvent.net
source_url: https://calendar.myadvent.net/
description: An older calendar.
live: true
`);
  const sitesFile = resolve(scratch, "nested-slug-sites-" + prefix + ".yaml");
  const output = resolve(scratch, "nested-slug-dist-" + prefix);
  async function attempt(slug, sameHost = true) {
    const songs = { hosts: [songsHost], title: "Song calendars", calendars: ["sample-calendar"], slugs: { "sample-calendar": "2026" } };
    const sites = [songs];
    if (sameHost) {
      songs.calendars.push("archive");
      songs.slugs.archive = slug;
    } else {
      sites.push({ hosts: ["archive.example.test"], title: "Archive", calendars: ["archive"], slugs: { archive: slug } });
    }
    await writeFile(sitesFile, JSON.stringify({ sites, default: { title: "Advent calendars", calendars: "all" } }));
    return build(content, output, { sitesFile });
  }

  for (const route of ["1", "09", "31", "reveal", "embed", "subscribe"]) {
    const slug = prefix + "/" + route;
    const result = await attempt(slug);
    expect(result.status, slug).toBe(1);
    expect(result.stderr).toContain(`songs.example.test: external slug ${slug} shadows a native route of sample-calendar`);
  }
  for (const file of ["feed.xml", "feed.json", "calendar.ics", "social.svg", "photo.jpg", "audio.mp3", "youtube.timecodes.json"]) {
    const slug = prefix + "/" + file;
    const result = await attempt(slug);
    expect(result.status, slug).toBe(1);
    expect(result.stderr).toContain("must be one or two non-reserved lowercase path segments");
    expect(result.stderr).toContain(slug);
  }
  for (const [route, sameHost] of [["tips", true], ["32", true], ["summary", true], ["images", true], ["01", false]]) {
    const slug = prefix + "/" + route;
    const result = await attempt(slug, sameHost);
    expect(result.status, result.stderr).toBe(0);
  }
});

test("the nested slug guard covers native calendars on an all-calendars host", () => {
  const all = { calendars: "all", slugs: { archive: "sample-calendar/01" } };
  const calendars = [{ meta: { id: "sample-calendar" } }, { meta: { id: "other-calendar" } }];
  // sitesMeta currently rejects aliases without an allowlist. Exercise the build guard directly.
  expect(() => checkNestedSlugs({ hosts: { [songsHost]: all }, default: { calendars: [] } }, calendars))
    .toThrow("songs.example.test: external slug sample-calendar/01 shadows a native route of sample-calendar");
  const fallback = { ...all, slugs: { archive: "other-calendar/subscribe" } };
  expect(() => checkNestedSlugs({ hosts: {}, default: fallback }, calendars))
    .toThrow("default: external slug other-calendar/subscribe shadows a native route of other-calendar");
});

test("renders one paper card per door for 24- and 25-door calendars", async () => {
  for (const [path, days] of [[sample, 24], ["/long-calendar", 25]]) {
    const html = await (await request(path + "/?view=list")).text();
    const cards = html.match(/<article class="door(?: [^"]*)?">[\s\S]*?<\/article>/g);
    expect(cards).toHaveLength(days);
    expect(cards.at(-1)).toContain(`class="door-number">${days}</span>`);
  }
  const opened = await (await request(sample + "/", "2026-12-03T10:00:00Z")).text();
  expect(opened).toContain("Future Category Sentinel");
  expect(opened).toContain("lucide-lightbulb");
  expect(opened).toContain("Future Lantern");
  const front = await (await request(sample + "/")).text();
  const locked = front.match(/<article class="door is-locked">[\s\S]*?<\/article>/g);
  expect(locked).toHaveLength(22);
  expect(locked[0]).toContain('href="/sample-calendar/3/"');
  for (const card of locked) {
    expect(card).not.toMatch(/card-title|card-label|door-photo|data-door|data-heart/);
    expect(card).toContain('class="medallion"');
  }
  for (const html of [front, await (await request(sample + "/3/?lang=cs")).text()]) {
    for (const sentinel of [...future, "Future Category Sentinel", "lucide-lightbulb"]) {
      expect(html).not.toContain(sentinel);
    }
  }
  const longer = await (await request("/long-calendar/?lang=cs")).text();
  expect(longer).toContain('<body class="skin-ai">');
  expect(longer).toContain('class="second-title" lang="en">Delší advent');
  expect(longer).toContain("Otevřená okénka: 0 z 25");
});

test("summary previews stay behind the day gate and link to the full page", async () => {
  const locked = await (await request(sample + "/3/?view=summary")).text();
  expect(locked).toBe(await (await request(sample + "/3/")).text());
  expect(locked).toContain("Thursday, 3 December 2026");
  expect(locked).not.toMatch(/data-day-preview|Future Lantern|Future Category Sentinel|lucide-lightbulb/);
  const quick = await (await request(sample + "/1/?view=summary")).text();
  expect(quick).toContain("data-day-preview");
  expect(quick).toContain("Winter Song");
  expect(quick).toMatch(/href="\/sample-calendar\/1\/"[^>]*>[\s\S]*?Open the full page/);
  expect(quick).toMatch(/data-preview-recording\s+data-youtube="M7lc1UVf-VE"/);
  expect(quick).toContain('class="preview-verse" lang="cs">Sníh padá.');
  expect(quick).toContain("Snow is falling.");
  expect(quick).not.toMatch(/data-song|<audio|data-play-line|<iframe/);
  const video = await (await request(sample + "/3/?view=summary", "2026-12-03T12:00:00Z")).text();
  expect(video).toContain('<video controls preload="none" poster="/sample-calendar/3/poster.jpg"');
  expect(video).toContain("<p>The explanation appears below the captioned video.</p>");
});

test("video days carry the captions menu and the video splitter; song days carry neither", async () => {
  const video = await (await request(sample + "/reveal/3/?lang=en")).text();
  expect(video).toMatch(/role="separator" aria-orientation="vertical"[^>]*aria-label="Resize video"/);
  expect(video).toMatch(/id="studio-captions-menu"[\s\S]*data-caption-mode="off"[\s\S]*data-caption-mode="on"[\s\S]*data-caption-mode="word"/);
  const song = await (await request(sample + "/reveal/1/?lang=en")).text();
  expect(song).not.toMatch(/data-video-splitter|studio-captions-menu/);
});

test("defaults to pictures with one door per slot and offers an explicit List view", async () => {
  const path = "/long-calendar/";
  const picture = await (await request(path)).text();
  expect(picture).toContain('class="poster poster-town-square');
  expect([...picture.matchAll(/class="picture-door[^"]*" data-slot="(\d+)"/g)].map(match => +match[1]))
    .toEqual(Array.from({ length: 25 }, (_, index) => index + 1));
  const list = await (await request(path + "?view=list")).text();
  expect(list.match(/<article class="door(?: [^"]*)?">/g)).toHaveLength(25);
  expect(list).not.toContain('class="poster ');
  for (const scene of ["town-square", "larder", "dresser"]) {
    for (const theme of ["light", "dark"]) {
      const art = await request(`/static/${scene}-${theme}.svg`);
      expect(art.status).toBe(200);
      expect(parseXml(await art.text()).local).toBe("svg");
    }
  }
});

test("picture doors expose only the public schedule until the gate opens", async () => {
  const path = "/long-calendar/";
  const picture = await (await request(path)).text();
  expect(picture).toContain('class="poster poster-town-square"');
  expect(picture).toMatch(/data-slot="4"[^>]+aria-label="Door 4, opens Thu 3 Dec"/);
  expect(picture).not.toMatch(/Picture (?:title|summary|category|body) sentinel|lightbulb|picture-window/);
  const opened = await (await request(path, "2026-12-03T10:00:00Z")).text();
  expect(opened).toContain('aria-label="Door 4, Picture title sentinel"');
  expect(opened).toContain("lucide-lightbulb");
  const social = await (await request(path + "social.svg", "2026-12-03T10:00:00Z")).text();
  expect(parseXml(social).local).toBe("svg");
  expect(social.match(/class="closed-door"/g)).toHaveLength(25);
  expect(social).not.toMatch(/Picture (?:title|summary|category|body) sentinel|lightbulb/);
});

test("a mismatched scene renders only the List view", async () => {
  const page = await (await request(sample + "/?view=picture")).text();
  expect(page.match(/<article class="door(?: [^"]*)?">/g)).toHaveLength(24);
  expect(page).not.toMatch(/class="poster |data-slot=|data-front-view=/);
});

test("the default calendar matches the original download apart from DTSTAMP", async () => {
  const { status, body } = await rawResponse(year + "/calendar.ics", "clocks.example.test");
  expect(status).toBe(200);
  expect(body.replace(/^DTSTAMP:\d{8}T\d{6}Z(?=\r\n)/gm, "DTSTAMP:<stamp>").split("\r\n")).toMatchSnapshot();
});

test("calendar download contains the whole public schedule without day content", async () => {
  const path = sample + "/calendar.ics";
  const response = await request(path, "2026-11-28T10:00:00Z");
  expect(response.status).toBe(200);
  expect(response.headers.get("content-type")).toContain("text/calendar");
  expect(response.headers.get("content-disposition")).toContain("sample-calendar.ics");
  const ics = await response.text();
  expect(ics.match(/BEGIN:VEVENT/g)).toHaveLength(24);
  expect(ics).toContain("DTSTART;TZID=Europe/London:20261201T080000");
  expect(ics).toContain("DTSTART;TZID=Europe/London:20261224T080000");
  expect(ics).toContain("SUMMARY:Sample Advent: door 24");
  const eventLinks = ics.split("\r\n").filter(line => line.startsWith("URL:"))
    .map(line => new URL(line.slice(4)).pathname);
  expect(eventLinks).toEqual(Array.from({ length: 24 }, (_, index) => `/sample-calendar/${index + 1}/`));
  for (const sentinel of [...future, "Winter Song", "Quiet Song", "Future Category Sentinel", "lucide-lightbulb"]) {
    expect(ics).not.toContain(sentinel);
  }
  expect((await rawResponse(path, "clocks.example.test")).status).toBe(404);
});

const calendarPath = sample + "/calendar.ics";
const eventStarts = body => [...body.matchAll(/^DTSTART;TZID=Europe\/London:(\d{8}T\d{6})\r$/gm)]
  .map(([, value]) => value);

test("calendar time varies by query while UIDs and cache headers stay the same", async () => {
  const original = await request(calendarPath);
  const defaultBody = await original.text();
  const options = [["19:30", "193000"], ["00:00", "000000"], ["23:55", "235500"]];
  for (const [time, hours] of options) {
    const response = await request(calendarPath + "?time=" + encodeURIComponent(time));
    expect(response.headers.get("cache-control")).toBe(original.headers.get("cache-control"));
    const body = await response.text();
    expect(eventStarts(body)).toEqual(Array.from({ length: 24 }, (_, index) =>
      `202612${String(index + 1).padStart(2, "0")}T${hours}`));
    expect(body.match(/^UID:.*(?:\r\n .*)*/gm)).toEqual(defaultBody.match(/^UID:.*(?:\r\n .*)*/gm));
    expect(body).not.toContain("BEGIN:VALARM");
  }
  expect(await (await request(calendarPath)).text()).toBe(defaultBody);
});

test("calendar options fall back for malformed or off-step values", async () => {
  const beforeOpening = "2026-11-28T10:00:00Z";
  const defaultBody = await (await request(calendarPath, beforeOpening)).text();
  for (const time of ["25:00", "ab", "7:3", "7:30", "08:01", "19:30:00", ""]) {
    const body = await (await request(calendarPath + "?time=" + encodeURIComponent(time), beforeOpening)).text();
    expect(body, time).toBe(defaultBody);
  }
  for (const alarm of ["0", "true", "01", ""]) {
    expect(await (await request(calendarPath + "?alarm=" + alarm, beforeOpening)).text()).toBe(defaultBody);
  }
});

test("each calendar event can include one display alarm at its start without revealing a title", async () => {
  const beforeOpening = "2026-11-28T10:00:00Z";
  const url = calendarPath + "?time=19%3A30";
  const plain = await (await request(url, beforeOpening)).text();
  const body = await (await request(url + "&alarm=1", beforeOpening)).text();
  const lines = body.split("\r\n");
  expect(lines.at(-1)).toBe("");
  expect(lines.every(line => !/[\r\n]/.test(line) && Buffer.byteLength(line) <= 75)).toBe(true);
  const unfolded = body.replace(/\r\n[ \t]/g, "");
  const events = [...unfolded.matchAll(/^BEGIN:VEVENT\r\n([\s\S]*?)\r\nEND:VEVENT\r\n/gm)];
  expect(events).toHaveLength(24);
  const alarm = /^BEGIN:VALARM\r\nACTION:DISPLAY\r\nTRIGGER:PT0S\r\nDESCRIPTION:Sample Advent: door \d+\r\nEND:VALARM\r\n/gm;
  expect(unfolded.match(alarm) ?? []).toHaveLength(24);
  for (const [, event] of events) {
    expect((event + "\r\n").match(alarm)).toHaveLength(1);
  }
  expect(unfolded.replace(alarm, "")).toBe(plain.replace(/\r\n[ \t]/g, ""));
  for (const title of [future[0], "Winter Song", "Quiet Song"]) expect(body).not.toContain(title);
});

test("every page is frameable; the embed shows a single open door or the public schedule", async () => {
  const path = sample + "/embed/?theme=dark";
  const response = await request(path);
  expect(response.status).toBe(200);
  expect(response.headers.get("content-security-policy")).not.toContain("frame-ancestors");
  const embed = await response.text();
  expect(embed).toContain('data-theme="dark"');
  expect(embed.match(/<article class="door /g)).toHaveLength(1);
  expect(embed).toContain("Quiet Song");
  for (const sentinel of [...future, "Future Category Sentinel", "lucide-lightbulb", "Winter Song"]) {
    expect(embed).not.toContain(sentinel);
  }
  const before = await (await request(path, "2026-11-28T10:00:00Z")).text();
  expect(before).toContain("Tuesday, 1 December 2026");
  expect(before).not.toMatch(/Winter Song|card-title/);
  const after = await (await request(path, "2026-12-25T10:00:00Z")).text();
  expect(after).toContain('href="/sample-calendar/"');
  expect(after).not.toContain("card-title");
  expect((await request(sample + "/")).headers.get("content-security-policy")).not.toContain("frame-ancestors");
  expect((await rawResponse(sample + "/embed/", "clocks.example.test")).status).toBe(404);
});

test("uses the calendar skin and a safe share image and metadata for an unopened door", async () => {
  const copper = await (await request("/dst-calendar/")).text();
  expect(copper).toContain('<body class="skin-foods">');
  const card = await request("/dst-calendar/social.svg");
  expect(card.headers.get("content-type")).toContain("image/svg+xml");
  const image = await card.text();
  expect(image).toContain("#11457E");
  expect(image).toContain("#D7141A");
  expect(image.match(/<g transform="translate/g)).toHaveLength(2);
  const locked = await (await request(sample + "/3/")).text();
  expect(locked).toContain('<body class="skin-songs">');
  expect(locked).toContain('name="robots" content="noindex"');
  expect(locked).toMatch(/property="og:image" content="[^"]+\/sample-calendar\/social\.svg"/);
  expect(locked).toContain('rel="alternate" type="application/rss+xml"');
  expect(locked).toContain("data-copy-feed");
  expect(locked).not.toContain('type="email"');
  const opened = await (await request(sample + "/3/", "2026-12-03T00:00:00Z")).text();
  expect(opened).toMatch(/name="twitter:image" content="[^"]+\/sample-calendar\/3\/poster\.jpg"/);
  expect(opened).toContain('name="description" content="Future Lantern summary sentinel."');
});

test("production builds carry the draft flag in both the hub index and the day manifest", async () => {
  const draft = { day: 4, title: "Draft sentinel", draft: true };
  const index = JSON.parse(await readFile(resolve(fixtureDist, "_data/index.json"), "utf8"));
  expect(index.find(calendar => calendar.id === "sample-calendar").entries.at(-1)).toMatchObject(draft);
  const readManifest = async root => JSON.parse(await readFile(resolve(root, "_data/sample-calendar/manifest.json"), "utf8"));
  expect((await readManifest(fixtureDist)).entries.at(-1)).toMatchObject(draft);
  expect(await readFile(resolve(fixtureDist, "_days/sample-calendar/04/fragment.html"), "utf8"))
    .toContain("Only review readers should see this.");

  const guard = output => spawnSync(process.execPath, ["scripts/assert-production-build.mjs", output], { encoding: "utf8" });
  const healthy = guard(fixtureDist);
  expect(healthy.status, healthy.stderr).toBe(0);
  const broken = resolve(scratch, "missing-draft-marker");
  await cp(fixtureDist, broken, { recursive: true });
  const manifest = await readManifest(broken);
  const { draft: flag, ...unmarked } = manifest.entries.at(-1);
  expect(flag).toBe(true);
  manifest.entries[manifest.entries.length - 1] = unmarked;
  await writeFile(resolve(broken, "_data/sample-calendar/manifest.json"), JSON.stringify(manifest));
  const missingMarker = guard(broken);
  expect(missingMarker.stderr).toContain("sample-calendar/4");
  expect(missingMarker.status).toBe(1);
});

test("review lists every delivered day before the start and uses host-specific links", async () => {
  const before = { time: "2026-11-29T12:00:00Z" };
  const list = await rawResponse(year + "/reveal/all", songsHost, before);
  expect(list.status).toBe(200);
  expect(list.body).toContain("Review copy: every day delivered so far, including days not yet open and drafts.");
  for (const [day, title] of [[1, "Winter Song"], [2, "Quiet Song"], [3, "Future Lantern"], [4, "Draft sentinel"]]) {
    expect(list.body).toContain(`href="/2026/reveal/${day}/"`);
    expect(list.body).toContain(title);
  }
  expect(list.body).toContain('datetime="2026-12-04"');
  expect(list.body).toContain("A complete review draft.");
  expect(list.body).toContain(">Article<");
  expect(list.body.match(/class="draft-badge">Draft</g)).toHaveLength(1);
  expect(list.body).not.toContain('href="/2026/reveal/5/');

  const legacy = await rawResponse(sample + "/reveal/all?lang=en", songsHost, before);
  expect(legacy.status).toBe(301);
  expect(legacy.headers.location).toMatch(/\/2026\/reveal\/all\?lang=en$/);
  expect(legacy.headers["cache-control"]).toBe("no-store");
  expect(legacy.headers["x-robots-tag"]).toBe("noindex, nofollow");
  expect((await rawResponse(sample + "/reveal/all", "unlisted.example.test", before)).status).toBe(200);
  expect((await rawResponse(sample + "/reveal/all", "clocks.example.test", before)).status).toBe(404);
});

test("review pages reuse the full reader, keep navigation in review, and serve only listed media", async () => {
  const before = { time: "2026-11-29T12:00:00Z" };
  const first = await rawResponse(year + "/reveal/1", songsHost, before);
  expect(first.status).toBe(200);
  expect(first.body).toContain("Review copy, opens Tuesday, 1 December 2026");
  expect(first.body).toContain("Winter Song");
  expect(first.body).toContain("Snow is falling.");
  expect(first.body).toContain('src="/2026/reveal/1/audio.mp3"');
  expect(first.body).toContain('href="/2026/reveal/2/"');
  expect(first.body).toContain('href="/2026/reveal/all"');
  expect(first.body).not.toContain('src="/2026/1/audio.mp3"');

  const video = await rawResponse(year + "/reveal/3", songsHost, before);
  expect(video.body).toContain('href="/2026/reveal/2/"');
  expect(video.body).toContain('href="/2026/reveal/4/"');
  expect(video.body).toContain('poster="/2026/reveal/3/poster.jpg"');
  expect(video.body).toContain('src="/2026/reveal/3/lantern.mp4"');
  expect(video.body).toContain('src="/2026/reveal/3/video.en.vtt"');
  const draft = await rawResponse(year + "/reveal/4", songsHost, { time: "2026-12-04T12:00:00Z" });
  expect(draft.status).toBe(200);
  expect(draft.body).toContain('class="draft-badge">Draft<');
  expect(draft.body).toContain("Only review readers should see this.");
  expect(draft.body).not.toContain("Review copy, opens");

  for (const resource of ["/reveal/all", "/reveal/1", "/reveal/4"]) {
    const reply = await rawResponse(year + resource, songsHost, before);
    expect(reply.body).toContain('<meta name="robots" content="noindex, nofollow">');
    expect(reply.headers["x-robots-tag"]).toBe("noindex, nofollow");
    expect(reply.headers["cache-control"]).toBe("no-store");
  }
  const media = await rawResponse(year + "/reveal/1/audio.mp3", songsHost, { ...before, method: "HEAD" });
  expect(media.status).toBe(200);
  expect(media.headers["content-type"]).toContain("audio/");
  expect(media.headers["x-robots-tag"]).toBe("noindex, nofollow");
  expect(media.headers["cache-control"]).toBe("no-store");
  const range = await rawResponse(year + "/reveal/3/lantern.mp4", songsHost, { ...before, headers: { range: "bytes=0-19" } });
  expect(range.status).toBe(206);
  expect(range.headers["cache-control"]).toBe("no-store");
  for (const suffix of ["/reveal/5", "/reveal/1/fragment.html", "/reveal/1/not-delivered.jpg"]) {
    expect((await rawResponse(year + suffix, songsHost, before)).status, suffix).toBe(404);
  }
});

test("production public routes omit all unopened content, then keep omitting drafts past their date", async () => {
  for (const [time, excluded, count] of [
    ["2026-11-29T12:00:00Z", ["Winter Song", "Snow is falling.", "Quiet Song", ...future], 0],
    ["2026-12-04T12:00:00Z", [], 3],
  ]) {
    for (const path of ["/", "/sitemap.xml", "/llms.txt", "/social.svg", ...["/", "/?view=picture", "/?view=list",
      "/1/", "/1/?view=summary", "/4/", "/4/?view=summary", "/feed.xml", "/feed.json", "/calendar.ics",
      "/embed/", "/social.svg", "/subscribe/"].map(suffix => year + suffix)]) {
      const { body, headers, status } = await rawResponse(path, songsHost, { time });
      expect(status, path).toBe(200);
      const output = body + JSON.stringify(headers);
      for (const forbidden of [...excluded, "Draft sentinel", "A complete review draft.", "Only review readers should see this.", "/reveal/"]) {
        expect(output, path).not.toContain(forbidden);
      }
      if (["/", year + "/"].includes(path)) expect(body).toContain(`${count} of 24 doors open`);
      if (path === "/sitemap.xml") {
        expect(body).not.toContain(year + "/4/");
        if (count === 0) expect(body).not.toMatch(/\/2026\/[1-9]\//);
      }
    }
    const locked = await rawResponse(year + "/4/", songsHost, { time });
    expect(locked.body).toContain(count === 0 ? "Friday, 4 December 2026" : "currently unavailable");
  }
  const media = await rawResponse(year + "/1/audio.mp3", songsHost, { time: "2026-11-29T12:00:00Z" });
  expect(media.status).toBe(404);
  expect((await rawResponse("/robots.txt", songsHost)).body).toContain("Disallow: /*/reveal/");
});

test("the front toolbar groups switch, count and actions and keeps the description in metadata", async () => {
  const description = "A song, an article and a captioned video";
  const server = await demoCalendarWorker();
  const path = demo + "/";
  for (const query of ["", "?view=list"]) {
    const { body } = await rawResponse(path + query, "unlisted.example.test", {}, server);
    expect(body.split("<body")[0]).toContain(description);
    expect(body.split("<body")[1]).not.toContain(description);
    expect(body).toMatch(/class="front-toolbar"[\s\S]*class="front-count"[\s\S]*class="actions"[\s\S]*<\/header>/);
  }
});

test("prepares standalone introductory text and named Markdown sections", () => {
  const markdown = "Intro **text**.\n\n## *About*\n\nA paragraph.\n\n### Detail\n\nMore.\n\n## Links\n\nSee [this](https://example.org).";
  const { introductionHtml, openingHtml, sections } = prepareBody(markdown, file => file, new Set());
  expect(introductionHtml).toBe("<p>Intro <strong>text</strong>.</p>\n");
  expect(openingHtml).toBe(introductionHtml);
  expect(sections.map(section => section.title)).toEqual(["About", "Links"]);
  expect(sections[0].html).toContain("<h3>Detail</h3>");
  expect(sections[1].html).toContain('<a href="https://example.org">this</a>');
});

test("an open song response carries linked Studio tab markup", async () => {
  const response = await request(sample + "/1/");
  expect(response.status).toBe(200);
  const page = await response.text();
  expect(page).toMatch(/id="tab-about" data-studio-tab="about"\s+aria-controls="about"/);
  expect(page).toMatch(/id="about" data-studio-panel role="tabpanel" aria-labelledby="tab-about"/);
  expect(page).toMatch(/id="tab-exercises" data-studio-tab="exercises"\s+aria-controls="exercises"/);
  expect(page).toContain("<p>A timed song.</p>");
});

test("Studio offers a separate translation preserving line numbers and stanza order", async () => {
  const fixtureSong = resolve(fixture, "sample-calendar/days/01/song.atl.json");
  const raw = JSON.parse(await readFile(fixtureSong, "utf8"));
  const [first, second] = raw.annotation.stanzas[0].lines;
  raw.annotation.stanzas = [
    { lines: [first, { ...second, idiomaticTranslation: "" }] },
    { lines: [second] },
  ];
  const mediaUrl = file => "/sample-calendar/1/" + file;
  const body = prepareBody("About this song.", mediaUrl, new Set());
  const page = dayFragment({}, { kind: "song", media: {}, links: [] }, body, mediaUrl, prepareSong(raw), "en");
  expect(page).not.toContain('data-studio-view="fullTranslation"');
  expect(page).not.toContain("Full translation below");
  expect(page).toContain("data-translation-jump");
  expect(page).toContain("Back to the lyrics");
  expect(page).toMatch(/data-full-translation\s+aria-labelledby="studio-translation-title">/);
  expect(page).toMatch(/aria-label="Stanza 1">\s*<h3>Stanza 1<\/h3><button[^>]+data-translation-line="1">\s*<span[^>]+>1<\/span><span lang="en">Snow is falling\.<\/span>/);
  expect(page).toMatch(/aria-label="Stanza 2">\s*<h3>Stanza 2<\/h3><button[^>]+data-translation-line="3">\s*<span[^>]+>3<\/span><span lang="en">It goes on\.<\/span>/);
  expect(page).not.toContain('data-translation-line="2"');
});

test("Studio joins opening punctuation to the following lyric word", async () => {
  const fixtureSong = resolve(fixture, "sample-calendar/days/01/song.atl.json");
  const raw = JSON.parse(await readFile(fixtureSong, "utf8"));
  const line = raw.annotation.stanzas[0].lines[0];
  const words = originals => originals.map(original => ({ original, translation: "", grammar: "word note" }));
  line.words = words(["Řekl", ":", "„", "Pojď", "sem", "“", "(", "tiše", ")"]);
  const mediaUrl = file => "/sample-calendar/1/" + file;
  const body = prepareBody("About this song.", mediaUrl, new Set());
  const song = prepareSong(raw);
  const page = dayFragment({}, { kind: "song", media: {}, links: [] }, body, mediaUrl, song, "en");
  const originals = [...page.matchAll(/data-reader-word[^>]*>([^<]+)<\/span>/g)].map(match => match[1]);
  expect(originals.slice(0, 4)).toEqual(["Řekl:", "„Pojď", "sem“", "(tiše)"]);
  expect(page.match(/class="grammar">word note<\/span>/g)).toHaveLength(4);
  expect(openingStanza(song.song).lines[0]).toBe("Řekl: „Pojď sem“ (tiše)");

  line.words = words(["Řekl:", "„Pojď", "sem", "“(", "tiše)"]);
  expect(openingStanza(prepareSong(raw).song).lines[0]).toBe("Řekl: „Pojď sem“ (tiše)");
  line.words = words(["Say", "“", "hello", "”", "[", "quietly", "]"]);
  expect(openingStanza(prepareSong(raw).song).lines[0]).toBe("Say “hello” [quietly]");
});

test("Studio carries lyric quotes across lines and resets them between stanzas", async () => {
  const raw = JSON.parse(await readFile(resolve(fixture, "sample-calendar/days/01/song.atl.json"), "utf8"));
  const line = originals => ({ words: originals.map(original => ({ original, translation: "", grammar: "" })) });
  raw.annotation.stanzas = [
    { lines: [
      line(["Řekl", ":", "„", "Pojď", "sem", ","]),
      line(["já", "čekám", "“", "a", "šel", "."]),
      line(["„", "Dál"]),
    ] },
    { lines: [line(["“", "Ahoj", "”"])] },
  ];
  const mediaUrl = file => "/sample-calendar/1/" + file;
  const body = prepareBody("About this song.", mediaUrl, new Set());
  const song = prepareSong(raw);
  const page = dayFragment({}, { kind: "song", media: {}, links: [] }, body, mediaUrl, song, "en");
  const originals = [...page.matchAll(/data-reader-word[^>]*>([^<]+)<\/span>/g)].map(match => match[1]);
  const expected = [["Řekl:", "„Pojď", "sem,"], ["já", "čekám“", "a", "šel."], ["„Dál"], ["“Ahoj”"]];
  expect(originals).toEqual(expected.flatMap(words => [...words, ...words]));
  expect(openingStanza(song.song).lines).toEqual(["Řekl: „Pojď sem,", "já čekám“ a šel."]);
  const [first, second] = song.song.stanzas;
  expect(openingStanza({ ...song.song, stanzas: [first.slice(-1), second] }).lines).toEqual(["„Dál", "“Ahoj”"]);
});

test("the vocabulary sidecar shares the day gate and its entries stay out of manifests", async () => {
  const locked = { time: "2026-11-29T12:00:00Z" };
  expect((await rawResponse(year + "/1/vocab.json", songsHost, locked)).status).toBe(404);
  const revealed = await rawResponse(year + "/reveal/1/vocab.json", songsHost, locked);
  const open = await rawResponse(year + "/1/vocab.json", songsHost);
  const text = await readFile(resolve(fixture, "sample-calendar/days/01/vocab.json"), "utf8");
  for (const response of [revealed, open]) {
    expect(response.status).toBe(200);
    expect(response.body).toBe(text);
  }
  const manifest = await readFile(resolve(fixtureDist, "_data/sample-calendar/manifest.json"), "utf8");
  expect(manifest).not.toContain("on, further");
  expect((await rawResponse(year + "/reveal/2/", songsHost, locked)).body).not.toContain('id="tab-vocabulary"');
  const items = JSON.parse(text).items;
  expect(() => songVocabulary({ items: [{ ...items[0], line: 3 }] }, 2)).toThrow("must refer to a lyric line");
});

const fixtureGaps = "sample-calendar/days/01/gaps.json";

test("authored gaps are available on reveal and open days and their contents stay out of the manifest", async () => {
  const locked = { time: "2026-11-29T12:00:00Z" };
  const source = await readFile(resolve(fixture, fixtureGaps), "utf8");
  expect((await rawResponse(year + "/1/gaps.json", songsHost, locked)).status).toBe(404);
  const page = await rawResponse(year + "/1/", songsHost, locked);
  expect(page.body).not.toContain("Mráz");
  for (const response of [
    await rawResponse(year + "/reveal/1/gaps.json", songsHost, locked),
    await rawResponse(year + "/1/gaps.json", songsHost),
  ]) {
    expect(response.status).toBe(200);
    expect(response.body).toBe(source);
  }
  const manifest = await readFile(resolve(fixtureDist, "_data/sample-calendar/manifest.json"), "utf8");
  expect(manifest).not.toMatch(/"gaps":|Mráz/);
});

test("the gap contract checks the word-only index against the authored song", async () => {
  const source = resolve(scratch, "gap-contract");
  await cp(fixture, source, { recursive: true });
  const path = resolve(source, fixtureGaps);
  const data = JSON.parse(await readFile(path, "utf8"));
  const songPath = resolve(source, "sample-calendar/days/01/song.atl.json");
  const song = JSON.parse(await readFile(songPath, "utf8"));
  song.annotation.stanzas[0].lines[0].words.splice(1, 0, { original: ",", translation: "", grammar: "" });
  await writeFile(songPath, JSON.stringify(song));
  const good = build(source, resolve(scratch, "gaps-good"));
  expect(good.status, good.stderr).toBe(0);
  data.lines[0].gaps = [{ ...data.lines[0].gaps[1], index: 0 }];
  await writeFile(path, JSON.stringify(data));
  const bad = build(source, resolve(scratch, "gaps-bad"));
  expect(bad.status).toBe(1);
  expect(bad.stderr).toMatch(/sample-calendar\/days\/01\/gaps\.json:.*line 1, index 0.*padá.*Sníh/i);
});

test("each Studio illustration travels with its escaped caption, credit and licence", async () => {
  const dayFolder = resolve(fixture, "sample-calendar/days/01");
  const song = prepareSong(JSON.parse(await readFile(resolve(dayFolder, "song.atl.json"), "utf8")));
  const images = [
    { file: "inline.jpg", alt: "Inline portrait", caption: "The original <portrait>", credit: "Artist & studio", licence: "Public domain" },
    { file: "figure.jpg", alt: "Portrait", caption: "A related portrait", credit: "Another artist", licence: "CC BY 4.0", source_url: "https://example.org/photo" },
  ];
  const mediaUrl = file => "/sample-calendar/1/" + file;
  const body = prepareBody("An introduction.\n\n## Words & <em>music</em>\n\n![Inline portrait](inline.jpg)", mediaUrl, new Set(), images);
  const page = dayFragment({}, { kind: "song", media: {}, images, links: [] }, body, mediaUrl, song, "en");
  expect(page).toMatch(/class="studio-inline-image"><img[^>]*inline\.jpg[^>]*><span>The original &lt;portrait&gt;<\/span><small>Artist &amp; studio · Public domain<\/small>/);
  expect(page).toMatch(/<figure><img[^>]*figure\.jpg[^>]*><figcaption><span>A related portrait<\/span><small><a href="https:\/\/example\.org\/photo">Another artist · CC BY 4\.0/);
  expect(page).toContain('href="#about-1">Words &amp; music</a>');
  expect(page).not.toContain('href="#about-1">Words & music');
});

test("the locked song route and its summary omit the Studio panels", async () => {
  for (const suffix of ["/#about", "/?view=summary#exercises"]) {
    const response = await request(sample + "/1" + suffix, "2026-11-30T12:00:00Z");
    expect(response.status).toBe(200);
    expect(await response.text()).not.toMatch(/studio-day|data-studio-|id="(?:about|exercises)"|Original recording on YouTube/);
  }
});

test("divides line time by character length and honours authored word cues", () => {
  const words = [
    { textContent: "Sníh", dataset: { wordStart: "3", wordEnd: "4" } },
    { textContent: "padá.", dataset: { wordStart: "5", wordEnd: "8" } },
  ];
  const cue = { start: 2, end: 11 };
  expect(wordTimings(words, cue)).toEqual([[2, 6], [6, 11]]);
  expect(wordTimings(words, cue, true)).toEqual([[3, 4], [5, 8]]);
});

test("the word highlight leads: next word 0.25 s before it starts or before the current word ends", () => {
  const cue = { start: 2, end: 11 };
  const timings = [[3, 4], [5, 8], [9, 10]];
  const at = time => guidedWord(timings, cue, time);
  expect(at(1.5)).toBe(-1);      // before the line
  expect(at(1.8)).toBe(0);       // first word lit just before the line starts
  expect(at(3.5)).toBe(0);       // inside word 1
  expect(at(3.8)).toBe(1);       // last sound of word 1: next word lit
  expect(at(4.2)).toBe(1);       // gap after word 1: next word already lit
  expect(at(4.76)).toBe(1);      // 0.24 s before word 2
  expect(at(8.5)).toBe(2);       // gap after word 2
  expect(at(7.8)).toBe(2);       // last sound of word 2: next word 0.2 s early
  expect(at(10.5)).toBe(2);      // after the last word, line still playing
  expect(at(11)).toBe(-1);       // line over
  expect.soft(at(NaN)).toBe(-1);

  const shortCue = { start: 0, end: 0.3 };
  const shortWords = [[0, 0.091], [0.091, 0.182], [0.182, 0.3]];
  expect([0, 0.04, 0.05, 0.13, 0.14, 0.19].map(time =>
    guidedWord(shortWords, shortCue, time))).toEqual([0, 0, 1, 1, 2, 2]);
});

test("external calendars are framed on preview, 404 in production until live, and listed as earlier years", async () => {
  const content = resolve(scratch, "external-source");
  const sitesFile = resolve(scratch, "external-sites.yaml");
  await cp(fixture, content, { recursive: true });
  for (const [id, title, year, live] of [["hidden-fair", "Hidden Fair", 2024, false], ["shown-fair", "Shown Fair", 2023, true], ["newer-fair", "Newer Fair", 2027, true]]) {
    await mkdir(resolve(content, id));
    await writeFile(resolve(content, id, "calendar.yaml"), `kind: external
title: ${title}
year: ${year}
made_with: myadvent.net
source_url: https://calendar.myadvent.net/?id=${id}
description: ${title} sentence.
live: ${live}
`);
  }
  await writeFile(sitesFile, `sites:
  - hosts: [songs.example.test]
    title: Song calendars
    calendars: [sample-calendar, hidden-fair, shown-fair]
    slugs:
      sample-calendar: "2026"
      hidden-fair: "2024/apps"
      shown-fair: "2023"
  - hosts: [future-archive.example.test]
    title: Song calendars
    calendars: [sample-calendar, shown-fair, newer-fair]
    slugs:
      sample-calendar: "2026"
      shown-fair: "2023"
      newer-fair: "2027"
default:
  title: Advent calendars
  calendars: all
`);
  const production = resolve(scratch, "external-production");
  const experimental = resolve(scratch, "external-preview");
  for (const [output, includeDrafts] of [[production, false], [experimental, true]]) {
    const result = build(content, output, { sitesFile, includeDrafts });
    expect(result.status, result.stderr).toBe(0);
  }
  const check = output => spawnSync(process.execPath, ["scripts/assert-production-build.mjs", output], { encoding: "utf8" });
  expect(check(production).status).toBe(0);
  const rejection = check(experimental);
  expect(rejection.status).toBe(1);
  expect(rejection.stderr).toContain("not live in the build: hidden-fair");
  expect(await readFile(resolve(production, "_data/external.json"), "utf8")).not.toContain("Hidden Fair");

  externalPreview = await start("external-preview", experimental, "preview");
  externalProduction = await start("external-production", production);
  externalAssetsInProduction = await start("external-assets-in-production", experimental);
  const on = (server, path) => rawResponse(path, "songs.example.test", {}, server);

  const page = await on(externalPreview, "/2024/apps");
  expect(page.status).toBe(200);
  expect(page.body).toContain('<iframe class="external-frame" src="https://calendar.myadvent.net/?id=hidden-fair" title="Hidden Fair" loading="lazy" allow="fullscreen">');
  expect(page.body).toContain("Made with myadvent.net in 2024.");
  expect(page.headers["content-security-policy"]).toContain("frame-src https://www.youtube-nocookie.com https://calendar.myadvent.net https://app.myadvent.net;");
  expect((await on(externalPreview, "/2024/apps/feed.xml")).status).toBe(404);
  expect((await on(externalPreview, "/2024/apps/reveal/all")).status).toBe(404);
  expect((await on(externalProduction, "/2023/reveal/all")).status).toBe(404);
  expect((await on(externalPreview, "/hidden-fair/")).headers.location).toMatch(/\/2024\/apps\/$/);
  for (const path of ["/", "/2026/"]) {
    expect((await on(externalPreview, path)).headers["content-security-policy"], path).not.toContain("myadvent");
  }

  for (const server of [externalProduction, externalAssetsInProduction]) {
    for (const path of ["/2024/apps", "/2024/apps/", "/hidden-fair/"]) expect((await on(server, path)).status, path).toBe(404);
    expect((await on(server, "/2023")).status).toBe(200);
    const front = (await on(server, "/2026/")).body;
    expect(front).toContain('class="earlier-years"');
    expect(front).toContain('href="/2023/"');
    expect(front).not.toMatch(/Hidden Fair|2024\/apps|hidden-fair/);
    for (const path of ["/", "/sitemap.xml", "/llms.txt"]) expect((await on(server, path)).body, path).not.toMatch(/Hidden Fair|2024\/apps/);
  }
  expect((await on(externalPreview, "/2026/")).body).toContain('href="/2024/apps/"');
  const futureHost = "future-archive.example.test";
  expect((await rawResponse("/2027/", futureHost, {}, externalProduction)).status).toBe(200);
  const frontWithNewerExternal = await rawResponse("/2026/", futureHost, {}, externalProduction);
  expect(frontWithNewerExternal.status).toBe(200);
  expect(frontWithNewerExternal.body.includes('class="earlier-years"')).toBe(false);
  expect((await request(sample + "/")).status).toBe(200);
  expect(await (await request(sample + "/")).text()).not.toContain('class="earlier-years"');
});

const browserShell = process.env.CHROME_HEADLESS_SHELL;

describe.skipIf(!browserShell)("browser", () => {
  let browser;
  const beforeOpening = "2026-11-30T12:00:00Z";
  const youtubeHost = host => /(?:^|\.)(?:youtube(?:-nocookie)?\.com|youtu\.be|ytimg\.com)$/.test(host);
  const youtubePlayback = `window.YT = { Player: function (_, { events }) {
    let time = 0, state = -1, rate = 1;
    const player = this;
    this.getCurrentTime = () => time;
    this.getDuration = () => 180;
    this.getPlaybackRate = () => rate;
    this.getAvailablePlaybackRates = () => [1, 1.25, 1.5, 2];
    this.setPlaybackRate = value => { rate = value; events.onPlaybackRateChange(); };
    window.fixturePlaybackRate = this.getPlaybackRate;
    this.getPlayerState = () => state;
    this.seekTo = value => { time = value; };
    function change(data) { state = data; events.onStateChange({ data }); }
    this.playVideo = () => change(1);
    this.pauseVideo = () => change(2);
    window.seekFixtureRecording = this.seekTo;
    window.fixtureRecordingPaused = () => state === 2;
    window.finishFixtureRecording = () => change(0);
    setTimeout(() => events.onReady({ target: player }), 0);
  } }; window.onYouTubeIframeAPIReady();`;

  beforeAll(async () => {
    const executablePath = realpathSync(browserShell);
    expect(basename(executablePath)).toBe("chrome-headless-shell");
    browser = await chromium.launch({ executablePath, headless: true, args: ["--mute-audio"] });
  });
  afterAll(async () => { await browser?.close(); });

  async function withPage(check, { server = worker, playableYoutube = false, javaScriptEnabled = true } = {}) {
    const baseURL = `http://${server.address}:${server.port}`;
    const context = await browser.newContext({
      baseURL, viewport: { width: 390, height: 844 }, reducedMotion: "reduce", javaScriptEnabled,
      extraHTTPHeaders: { "x-fixture-time": now },
    });
    const youtubeRequests = [];
    try {
      const page = await context.newPage();
      page.on("request", request => {
        const url = new URL(request.url());
        if (youtubeHost(url.hostname)) {
          youtubeRequests.push({ host: url.hostname, path: url.pathname });
        }
      });
      await context.route("**/*", route => {
        const url = new URL(route.request().url());
        if (url.origin === baseURL) return route.continue();
        // Keep the app's iframe creation and request observable without contacting YouTube.
        if (url.hostname === "www.youtube.com" && url.pathname === "/iframe_api") {
          return route.fulfill({
            contentType: "text/javascript",
            body: playableYoutube ? youtubePlayback : "window.YT = { Player: function () {} }; window.onYouTubeIframeAPIReady();",
          });
        }
        if (url.hostname === "www.youtube-nocookie.com" && url.pathname.startsWith("/embed/")) {
          return route.fulfill({ contentType: "text/html", body: "<title>Fixture recording</title>" });
        }
        return route.abort();
      });
      await check(page, youtubeRequests);
    } finally {
      await context.close();
    }
  }

  test("calendar dialog updates both links live and remembers choices in both languages", async () => {
    await withPage(async page => {
      const dialog = page.locator("#add-calendar");
      const open = async () => {
        await page.getByRole("button", { name: "More", exact: true }).click();
        await page.getByRole("link", { name: "Add to your calendar" }).click();
      };
      const getLinks = () => dialog.getByRole("link").evaluateAll(links => links.map(link => link.href));
      const assertLinks = async (time, alarm) => {
        const links = await getLinks();
        expect(links).toHaveLength(2);
        const [download, subscribe] = links.map(link => new URL(link));
        expect(download.pathname).toBe(calendarPath);
        expect(Object.fromEntries(download.searchParams)).toEqual({ time, alarm });
        expect(subscribe.href).toBe(download.href.replace(/^https?:/, "webcal:"));
      };
      await page.goto(sample + "/?lang=en");
      await open();
      const time = dialog.getByLabel("Time (London)");
      expect(await time.count()).toBe(1);
      const remind = dialog.getByRole("checkbox", { name: "Remind me" });
      expect(await time.inputValue()).toBe("08:00");
      expect(await time.getAttribute("step")).toBe("300");
      expect(await remind.isChecked()).toBe(false);
      await assertLinks("08:00", "0");
      await time.fill("19:30");
      await assertLinks("19:30", "0");
      await remind.check();
      await assertLinks("19:30", "1");
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390);
      expect(await dialog.evaluate(element => element.scrollWidth <= element.clientWidth)).toBe(true);
      const [download] = await Promise.all([
        page.waitForEvent("download"),
        dialog.getByRole("link", { name: "Download calendar file" }).click(),
      ]);
      const downloaded = await readFile(await download.path(), "utf8");
      expect(eventStarts(downloaded)).toHaveLength(24);
      expect(eventStarts(downloaded).every(value => value.endsWith("T193000"))).toBe(true);
      expect(downloaded).toContain("BEGIN:VALARM\r\nACTION:DISPLAY");

      await page.goto(sample + "/subscribe/?lang=cs");
      await page.getByRole("link", { name: "Přidat do kalendáře" }).click();
      const czechTime = dialog.getByLabel("Čas (londýnský)");
      expect(await czechTime.inputValue()).toBe("19:30");
      expect(await dialog.getByRole("checkbox", { name: "Připomenout" }).isChecked()).toBe(true);
      await assertLinks("19:30", "1");
      await czechTime.fill("19:31");
      await czechTime.blur();
      expect(await czechTime.inputValue()).toBe("08:00");
      await assertLinks("08:00", "1");
    });
  });

  test("the calendar link downloads the original schedule without JavaScript", async () => {
    await withPage(async page => {
      await page.goto(sample + "/?lang=en");
      await page.locator("noscript summary").click();
      const [download] = await Promise.all([
        page.waitForEvent("download"),
        page.getByRole("link", { name: "Add to your calendar" }).click(),
      ]);
      const url = new URL(download.url());
      expect(url.pathname + url.search).toBe(calendarPath);
    }, { javaScriptEnabled: false });
  });

  test("selects and remembers separate playback speeds for videos and spoken readings", async () => {
    await withPage(async page => {
      const speed = page.locator("[data-reader-speed]");
      const items = page.getByRole("menuitemradio");
      await page.goto(sample + "/reveal/3/?lang=en");
      const video = page.locator("video");
      await speed.press("Enter");
      expect(await items.allTextContents()).toEqual(["0.75×", "1×", "1.25×", "1.5×", "1.75×", "2×"]);
      const button = await speed.boundingBox();
      const menu = await page.getByRole("menu").boundingBox();
      expect(menu.x).toBeLessThan(button.x);
      expect(menu.x + menu.width).toBeCloseTo(button.x + button.width, 0);
      await page.keyboard.press("ArrowDown");
      await page.keyboard.press("Enter");
      expect(await video.evaluate(media => media.playbackRate)).toBe(1.25);
      expect(await speed.textContent()).toContain("1.25×");
      await speed.press("ArrowDown");
      await page.keyboard.press("Escape");
      expect(await items.count()).toBe(0);
      expect(await speed.evaluate(button => document.activeElement === button)).toBe(true);

      await page.goto(sample + "/1/?lang=en");
      const audio = page.locator("audio");
      await page.locator('[data-song-source][value="audio"]').check();
      await speed.click();
      expect(await items.allTextContents()).toEqual(["0.5×", "0.75×", "1×", "1.25×"]);
      await items.first().click();
      expect(await audio.evaluate(media => media.playbackRate)).toBe(0.5);
      await page.reload();
      expect(await audio.evaluate(media => media.playbackRate)).toBe(0.5);
      await page.goto(sample + "/reveal/3/?lang=en");
      expect(await video.evaluate(media => media.playbackRate)).toBe(1.25);
    });
  });

  test("offers only supported YouTube learner speeds and applies the choice", async () => {
    await withPage(async page => {
      await page.goto(sample + "/1/?lang=en");
      await page.locator('[data-youtube-state="ready"]').waitFor();
      await page.locator("[data-reader-speed]").click();
      const items = page.getByRole("menuitemradio");
      expect(await items.allTextContents()).toEqual(["1×", "1.25×"]);
      await items.last().click();
      expect(await page.evaluate(() => window.fixturePlaybackRate())).toBe(1.25);
    }, { playableYoutube: true });
  });

  test("keeps the caption band below the video and remembers all caption modes", async () => {
    await withPage(async page => {
      const url = sample + "/reveal/3/?lang=en";
      await page.goto(url);
      const video = page.locator("video");
      const captions = page.locator(".studio-captions");
      const control = page.locator("[data-caption-state]");
      const button = page.locator('[data-reader-action="captions"]');
      const highlight = captions.locator(".is-reading");
      const choose = async name => {
        await button.click();
        await page.getByRole("menuitemradio", { name, exact: true }).click();
      };
      const seek = async time => {
        await video.evaluate((media, time) => {
          media.currentTime = time;
        }, time);
      };
      await expect.poll(() => control.textContent()).toBe("On");
      await seek(0.02);
      await expect.poll(() => captions.textContent()).toBe("A dark screen.");
      const band = await captions.boundingBox();
      const picture = await video.boundingBox();
      const scrub = await page.locator("[data-video-seek]").boundingBox();
      expect(band.y).toBeGreaterThanOrEqual(picture.y + picture.height);
      expect(band.y + band.height).toBeLessThanOrEqual(scrub.y);
      expect(band.width).toBeGreaterThan(300);
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390);
      await seek(0.22);
      await expect.poll(() => captions.textContent()).toBe("");
      expect((await captions.boundingBox()).height).toBe(band.height);
      await seek(0.09);
      await choose("Word by word");
      await expect.poll(() => control.textContent()).toBe("Word by word");
      await expect.poll(() => highlight.textContent()).toBe("dark");
      expect(await captions.textContent()).toBe("A dark screen.");
      const wordButton = await button.boundingBox();
      const speedButton = await page.locator("[data-reader-speed]").boundingBox();
      expect(speedButton.y).toBe(wordButton.y);
      await seek(0.115);
      await expect.poll(() => highlight.count()).toBe(0);
      await seek(0.15);
      await expect.poll(() => highlight.textContent()).toBe("screen.");
      await page.reload();
      await expect.poll(() => control.textContent()).toBe("Word by word");
      await choose("Off");
      expect(await control.textContent()).toBe("Off");
      expect(await captions.isVisible()).toBe(false);
      await page.reload();
      await expect.poll(() => control.textContent()).toBe("Off");
      await choose("On");
      expect(await control.textContent()).toBe("On");
      await page.reload();
      await expect.poll(() => control.textContent()).toBe("On");
    });
  });

  test("falls back to plain captions when the saved word mode cannot load the timings", async () => {
    await withPage(async page => {
      await page.addInitScript(() => localStorage.setItem("advent-video-captions", "word"));
      await page.route("**/video.en.words.json", route => route.fulfill({ status: 404 }));
      const missing = page.waitForResponse(response => response.url().endsWith("/video.en.words.json"));
      await page.goto(sample + "/reveal/3/?lang=en");
      expect((await missing).status()).toBe(404);
      const control = page.locator("[data-caption-state]");
      const button = page.locator('[data-reader-action="captions"]');
      await expect.poll(() => control.textContent()).toBe("On");
      await page.locator("video").evaluate(media => { media.currentTime = 0.02; });
      await expect.poll(() => page.locator(".studio-captions").textContent()).toBe("A dark screen.");
      await button.click();
      const word = page.getByRole("menuitemradio", { name: "Word by word" });
      await expect.poll(() => word.getAttribute("aria-disabled")).toBe("true");
      await page.getByRole("menuitemradio", { name: "Off", exact: true }).click();
      expect(await control.textContent()).toBe("Off");
      await button.click();
      await page.getByRole("menuitemradio", { name: "On", exact: true }).click();
      expect(await control.textContent()).toBe("On");
      expect(await page.evaluate(() => localStorage.getItem("advent-video-captions"))).toBe("on");
    });
  });

  test("resizes the video column from the keyboard, remembers it, and lets the size preset reset it", async () => {
    await withPage(async page => {
      await page.setViewportSize({ width: 1280, height: 800 });
      await page.goto(sample + "/reveal/3/?lang=en");
      const splitter = page.getByRole("separator", { name: "Resize video" });
      const column = page.locator(".studio-left");
      const before = Number(await splitter.getAttribute("aria-valuenow"));
      await splitter.focus();
      await page.keyboard.press("ArrowRight");
      expect(Number(await splitter.getAttribute("aria-valuenow"))).toBe(before + 2);
      await page.keyboard.press("End");
      const wide = (await column.boundingBox()).width;
      expect(wide).toBeGreaterThan(600);
      const reading = await page.locator("#explainer").boundingBox();
      expect(reading.width).toBeGreaterThanOrEqual(359);
      await page.reload();
      expect((await column.boundingBox()).width).toBeCloseTo(wide, 0);
      await splitter.focus();
      await page.keyboard.press("Home");
      expect((await column.boundingBox()).width).toBeGreaterThanOrEqual(354.5);
      await splitter.dblclick();
      expect(await page.evaluate(() => localStorage.getItem("advent-video-width"))).toBe("");
      await splitter.focus();
      await page.keyboard.press("End");
      await page.locator("#studio-view").evaluate(panel => panel.showPopover());
      await page.locator("[data-studio-view=video]").selectOption("small");
      expect(await page.evaluate(() => localStorage.getItem("advent-video-width"))).toBe("");
      expect((await column.boundingBox()).width).toBeLessThan(wide);
    });
  });

  test("seeks to a video chapter, shows its current marker, and advances that marker during playback", async () => {
    await withPage(async page => {
      async function openVideo() {
        await page.goto(sample + "/reveal/3/?lang=en#transcript");
        await page.waitForFunction(() => document.querySelector("video").readyState > 0);
      }
      await openVideo();
      const chapters = page.locator("[data-chapter-start]");
      const video = page.locator("video");
      await expect.poll(() => chapters.first().getAttribute("aria-current")).toBe("true");
      await chapters.last().evaluate(link => {
        link.addEventListener("click", () => {
          link.dataset.seekResult = document.querySelector("video").currentTime;
        }, { once: true });
      });
      await chapters.last().press("Enter");
      expect(Number(await chapters.last().getAttribute("data-seek-result"))).toBeCloseTo(0.12, 4);
      await expect.poll(() => chapters.last().getAttribute("aria-current")).toBe("true");
      expect(await page.getByRole("tab", { name: "Transcript", selected: true }).isVisible()).toBe(true);
      await page.getByRole("link", { name: "Read this part" }).last().click();
      expect(await page.getByRole("tab", { name: "Explainer", selected: true }).isVisible()).toBe(true);

      await page.setViewportSize({ width: 1280, height: 800 });
      await openVideo();
      await chapters.last().click();
      expect(await page.getByRole("tab", { name: "Explainer", selected: true }).isVisible()).toBe(true);
      expect(await video.evaluate(media => media.getBoundingClientRect().top)).toBeGreaterThanOrEqual(0);
      await openVideo();
      await page.locator('[data-reader-action="video-play"]').click();
      await expect.poll(() => chapters.last().getAttribute("aria-current")).toBe("true");
    });
  });

  test("the fourth line view is offered only for an authored gap line", async () => {
    await withPage(async page => {
      await page.goto(sample + "/2/?lang=en#one-line");
      const chip = page.getByRole("button", { name: "Fill the gaps", exact: true });
      await page.locator("[data-focus-tools]").waitFor();
      expect(await chip.count()).toBe(0);
      await page.goto(sample + "/reveal/1/?lang=en#one-line");
      await chip.waitFor();
      expect(await page.locator("[data-focus-step]:visible").allTextContents()).toEqual([
        "Czech only", "With word meanings", "With the line’s meaning", "Fill the gaps",
      ]);
      await chip.click();
      await page.locator("[data-focus-move='1']").click();
      expect(await chip.count()).toBe(0);
      expect(await page.locator(".is-selected [data-lyric-text]").isVisible()).toBe(true);
    });
  });

  test("authored choices shuffle, preserve punctuation and reveal glosses after keyboard retries", async () => {
    await withPage(async page => {
      await page.addInitScript(() => { Math.random = () => 0; });
      await page.goto(sample + "/1/?lang=en#one-line");
      const chip = page.getByRole("button", { name: "Fill the gaps", exact: true });
      await chip.click();
      const card = page.locator(".song-line.is-selected");
      const [first, second] = [1, 2].map(number => card.getByRole("group", { name: "Gap " + number }));
      expect(await first.locator("[data-gap-choice]").allTextContents()).toEqual(["Déšť", "Mráz", "Sníh"]);
      expect(await second.locator("[data-gap-choice]").allTextContents()).toEqual(["taje", "mizí", "padá"]);
      expect(await card.locator(".studio-gap-sentence").textContent()).toMatch(/\.$/);
      expect(await card.locator(".reader-line-detail").isVisible()).toBe(false);
      expect(await page.locator("[data-studio-current-line]").isVisible()).toBe(false);
      const choices = first.locator("[data-gap-choice]");
      expect(await choices.first().evaluate(button => button.getBoundingClientRect().height)).toBeGreaterThanOrEqual(44);
      const hint = first.getByRole("button", { name: "Hint" });
      expect(await first.getByText("snow", { exact: true }).isVisible()).toBe(false);
      await hint.click();
      expect(await first.getByText("snow", { exact: true }).isVisible()).toBe(true);
      expect(await second.getByRole("button", { name: "Hint" }).count()).toBe(0);
      await choices.first().press("Space");
      expect(await first.getByRole("status").textContent()).toContain("Try another word");
      await first.getByRole("button", { name: "Sníh", exact: true }).press("Enter");
      expect(await first.getByRole("status").textContent()).toContain("Correct");
      await second.getByRole("button", { name: "padá", exact: true }).click();
      expect(await card.locator(".studio-gap-answer .gloss").allTextContents()).toEqual(["snow", "falls"]);
      expect(await card.locator(".studio-gap-answer").isVisible()).toBe(true);
      expect(await card.getByRole("button", { name: /^Play this line/ }).isVisible()).toBe(true);
    });
  });

  test("the whole-song exercise scores each gap on its first attempt and can restart", async () => {
    await withPage(async page => {
      await page.goto(sample + "/1/?lang=en#exercises");
      const panel = page.getByRole("tabpanel");
      await panel.getByRole("button", { name: "Fill the gaps", exact: true }).click();
      const score = panel.locator(".studio-gap-score");
      expect(await score.textContent()).toBe("0 of 2 right first time");
      await panel.getByRole("button", { name: "Sníh", exact: true }).click();
      expect(await score.textContent()).toBe("1 of 2 right first time");
      await panel.getByRole("button", { name: "taje", exact: true }).click();
      await panel.getByRole("button", { name: "padá", exact: true }).click();
      expect(await score.textContent()).toBe("1 of 2 right first time");
      expect(await panel.locator(".studio-gap-answer").isVisible()).toBe(true);
      await panel.getByRole("button", { name: "Start again" }).click();
      expect(await score.textContent()).toBe("0 of 2 right first time");
      await panel.getByRole("button", { name: "Show answer" }).click();
      expect(await panel.locator(".studio-gap-answer").isVisible()).toBe(true);
      expect(await score.textContent()).toBe("0 of 2 right first time");
    });
  });

  test("the three lyrics chips match what is visible in every combination; the full translation always shows", async () => {
    await withPage(async page => {
      await page.goto(sample + "/1/?lang=en");
      expect(await page.getByRole("button", { name: "Full translation below", exact: true }).count()).toBe(0);
      const full = page.locator("[data-full-translation]:visible");
      const chips = [
        ["Word meanings", ".song-line .gloss"],
        ["Line translation", ".song-line .translation"],
        ["Grammar", ".song-line .grammar"],
      ].map(([name, selector]) => [page.getByRole("button", { name, exact: true }), page.locator(selector + ":visible")]);

      for (let state = 0; state < 8; state++) {
        for (const [index, [chip]] of chips.entries()) {
          const pressed = String(Boolean(state & (1 << index)));
          if (await chip.getAttribute("aria-pressed") !== pressed) await chip.click();
        }
        for (const [index, [chip, visible]] of chips.entries()) {
          const on = Boolean(state & (1 << index));
          expect(await chip.getAttribute("aria-pressed"), `chip ${index}, state ${state}`).toBe(String(on));
          expect(await visible.count() > 0, `content ${index}, state ${state}`).toBe(on);
        }
        expect(await full.count(), `full translation, state ${state}`).toBe(1);
      }
      await page.evaluate(() => {
        localStorage.setItem("advent-studio:placement", "below");
        localStorage.setItem("advent-studio:fullTranslation", "off");
      });
      await page.reload();
      expect(await full.count()).toBe(1);
      expect(await page.evaluate(() => [localStorage.getItem("advent-studio:placement"), localStorage.getItem("advent-studio:fullTranslation")]))
        .toEqual(["under", null]);
    });
  });

  test("Translation only jumps to the full translation and back, at phone and desktop widths, and saves no setting", async () => {
    await withPage(async page => {
      for (const width of [390, 1280]) {
        await page.setViewportSize({ width, height: 800 });
        await page.goto(sample + "/1/?lang=en");
        await page.evaluate(() => localStorage.clear());
        const jump = page.getByRole("button", { name: "Translation only", exact: true });
        const full = page.locator("[data-full-translation]");
        expect(await jump.isVisible(), `jump visible at ${width}`).toBe(true);
        expect(await jump.getAttribute("aria-pressed")).toBe(null);
        await jump.click();
        await expect.poll(() => full.evaluate(node => { const pane = document.querySelector("[data-lyrics-scroll]").getBoundingClientRect(); const r = node.getBoundingClientRect(); return r.top >= Math.max(0, pane.top) - 1 && r.top < Math.min(innerHeight, pane.bottom) - 40; })).toBe(true);
        expect(await full.evaluate(node => node.classList.contains("is-arrived"))).toBe(true);
        expect(await page.evaluate(() => document.activeElement?.id)).toBe("studio-translation-title");
        await page.getByRole("button", { name: "Back to the lyrics", exact: true }).click();
        await expect.poll(() => page.locator(".atl").evaluate(node => { const pane = document.querySelector("[data-lyrics-scroll]").getBoundingClientRect(); const r = node.getBoundingClientRect(); return r.top >= Math.max(0, pane.top) - 1 && r.top < Math.min(innerHeight, pane.bottom) - 40; })).toBe(true);
        expect(await page.evaluate(() => Object.keys(localStorage).filter(key => /translation/i.test(key)))).toEqual([]);
        expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
      }
    });
  });

  test("Grammar starts off, shows each word's authored note, and remembers the setting", async () => {
    await withPage(async page => {
      await page.goto(sample + "/1/?lang=en");
      const grammar = page.locator(".song-line .grammar:visible");
      const chip = page.getByRole("button", { name: "Grammar", exact: true });
      const word = page.locator(".song-line summary").first();
      expect(await grammar.count()).toBe(0);
      await word.click();
      expect(await page.locator("[data-note-grammar]:visible").textContent()).toBe("subject");
      await page.keyboard.press("Escape");

      expect(await chip.count()).toBe(1);
      await chip.focus();
      await page.keyboard.press("m");
      expect(await grammar.allTextContents()).toEqual(["subject", "verb", "adverb"]);
      expect(await page.locator(".song-line .word:has(.grammar:visible)").count()).toBe(3);
      await page.reload();
      expect(await chip.getAttribute("aria-pressed")).toBe("true");
      expect(await grammar.count()).toBe(3);
      await word.click();
      expect(await page.locator("[data-note-grammar]:visible").textContent()).toBe("subject");
    });
  });

  test("Vocabulary sorts, links to a lyric and exports exact Anki, Quizlet and CSV text", async () => {
    await withPage(async page => {
      await page.goto(sample + "/1/?lang=en");
      expect(await page.getByRole("tab").evaluateAll(tabs => tabs.map(tab => tab.dataset.studioTab)))
        .toEqual(["song", "one-line", "exercises", "vocabulary", "about"]);
      await page.keyboard.press("4");
      const panel = page.locator("#vocabulary");
      expect(await panel.isVisible()).toBe(true);
      const about = await page.locator("#tab-about").boundingBox();
      const tools = await page.locator("[data-studio-tab-tools]").boundingBox();
      expect(about.x + about.width).toBeLessThanOrEqual(tools.x);
      await panel.getByRole("button", { name: "Czech", exact: true }).click();
      expect(await panel.locator("tbody td:first-child span").allTextContents()).toEqual(["dál", "sníh"]);
      for (const [button, name, expected] of [
        ["Download for Anki", "anki", 'sníh,snow,sample-calendar-day01\r\ndál,"on, further",sample-calendar-day01\r\n'],
        ["Download CSV", "vocabulary", 'cz,en,pos,form,line,note\r\nsníh,snow,"noun, m",Sníh,1,"Compare ""sněží""."\r\ndál,"on, further",,Dál.,2,\r\n'],
      ]) {
        const download = page.waitForEvent("download");
        await panel.getByRole("button", { name: button, exact: true }).click();
        const file = await download;
        expect(file.suggestedFilename()).toBe(`sample-calendar-day01-${name}.csv`);
        expect(await readFile(await file.path(), "utf8")).toBe(expected);
      }
      await page.context().grantPermissions(["clipboard-read", "clipboard-write"]);
      await panel.getByRole("button", { name: "Copy for Quizlet", exact: true }).click();
      await expect.poll(() => page.evaluate(() => navigator.clipboard.readText())).toBe("sníh\tsnow\ndál\ton, further");
      await panel.getByRole("link", { name: "Dál." }).click();
      await expect.poll(() => page.locator(".song-line.is-selected").getAttribute("id")).toBe("lyric-line-2");
      expect(await page.locator("#tab-song").getAttribute("aria-selected")).toBe("true");
      await page.keyboard.press("5");
      expect(await page.locator("#tab-about").getAttribute("aria-selected")).toBe("true");

      await page.setExtraHTTPHeaders({ "x-fixture-time": beforeOpening });
      await page.goto(sample + "/reveal/1/?lang=en#vocabulary");
      expect(await panel.isVisible()).toBe(true);
      await page.goto(sample + "/reveal/2/?lang=en");
      expect(await page.locator("#tab-vocabulary").count()).toBe(0);
    });
  });

  test("play controls follow YouTube and spoken playback, pause, and line changes", async () => {
    await withPage(async page => {
      await page.goto("/2026/reveal/1/?lang=en#one-line");
      const main = page.locator('[data-reader-action="play"]');
      const focus = page.locator("[data-focus-play]");
      const marker = page.locator(".reader-number");
      const pressed = async (control, value) =>
        expect(await control.getAttribute("aria-pressed")).toBe(String(value));

      await focus.click();
      await page.waitForFunction(() => document.querySelector("[data-song-recording]").dataset.youtubeState === "ready");
      await pressed(focus, true);
      expect(await focus.textContent()).toContain("Pause this line · The song");
      expect(await focus.locator(".pause-icon").isVisible()).toBe(true);
      expect(await focus.locator(".play-icon").isVisible()).toBe(false);
      await pressed(main, true);
      await focus.click();
      await pressed(focus, false);
      await pressed(main, false);
      expect(await main.locator(".pause-icon").isVisible()).toBe(false);
      expect(await main.locator(".play-icon").isVisible()).toBe(true);
      await page.locator("#tab-song").click();
      await marker.nth(0).click();
      await pressed(marker.nth(0), true);
      await marker.nth(1).click();
      await pressed(marker.nth(0), false);
      await pressed(marker.nth(1), true);
      expect(await marker.nth(1).getAttribute("aria-label")).toBe("Pause line 2 · The song");
      await page.evaluate(() => window.finishFixtureRecording());
      await pressed(marker.nth(1), false);
      await pressed(main, false);

      await page.locator('[data-song-source][value="audio"]').check();
      await page.locator("#tab-one-line").click();
      await focus.click();
      await page.waitForFunction(() => !document.querySelector("[data-song] audio").paused);
      await pressed(main, true);
      await pressed(focus, true);
      expect(await focus.textContent()).toContain("Pause this line · Spoken reading");
      await expect.poll(() => page.locator(".reader-transport").evaluate(bar => bar.scrollWidth - bar.clientWidth)).toBe(0);
      await main.click();
      await pressed(focus, false);
      await pressed(main, false);
      await page.locator("#tab-song").click();
      await marker.nth(0).click();
      await pressed(marker.nth(0), true);
      await marker.nth(0).click();
      await pressed(marker.nth(0), false);
      await pressed(main, false);
    }, { server: await demoCalendarWorker(), playableYoutube: true });
  });

  test("YouTube highlights the first word before each line without advancing the active line", async () => {
    await withPage(async page => {
      await page.goto("/2026/reveal/1/?lang=en#song");
      const [first, second] = await page.locator(".reader-number[data-youtube-cue-start]")
        .evaluateAll(markers => markers.map(marker => Number(marker.dataset.youtubeCueStart)));
      const play = page.locator('[data-reader-action="play"]');
      const track = page.locator("[data-reader-track]");
      const current = page.locator('.reader-number[aria-current="true"]');
      const position = page.locator(".studio-time [data-line-location]");
      const marked = page.locator(".words .is-reading");
      const firstWord = line => page.locator(`#lyric-line-${line} .words [data-reader-word]`).first();
      const seek = async time => {
        await page.evaluate(time => window.seekFixtureRecording(time), time);
        await expect.poll(async () => Number(await track.inputValue())).toBe(time);
      };

      await play.click();
      await expect.poll(() => page.evaluate(() => typeof window.seekFixtureRecording)).toBe("function");
      await seek(first - 0.35);
      expect(await marked.count()).toBe(0);
      await seek(first - 0.1);
      expect(await firstWord(1).isVisible()).toBe(true);
      expect.soft(await firstWord(1).getAttribute("class")).toContain("is-reading");
      expect(await current.count()).toBe(0);
      await seek(first);
      expect(await current.textContent()).toBe("1");
      await seek(second - 0.1);
      expect(await firstWord(2).getAttribute("class")).toContain("is-reading");
      expect(await marked.count()).toBe(1);
      expect(await current.textContent()).toBe("1");
      expect(await position.textContent()).toMatch(/^Line 1 of /);
      await seek(second);
      expect(await current.textContent()).toBe("2");
      expect(await position.textContent()).toMatch(/^Line 2 of /);
    }, { server: await demoCalendarWorker(), playableYoutube: true });
  });

  test("the replay gap clears the word highlight while keeping the loop active", async () => {
    await withPage(async page => {
      await page.goto("/2026/reveal/1/?lang=en#song");
      const end = Number(await page.locator(".reader-number").first().getAttribute("data-youtube-cue-end"));
      const play = page.locator('[data-reader-action="play"]');
      const marked = page.locator(".words .is-reading");
      await page.locator('[data-reader-action="loop"]').click();
      await page.locator('[data-reader-action="replay"]').click();
      await marked.waitFor();
      await page.evaluate(time => window.seekFixtureRecording(time), end - 0.1);
      const lastWord = page.locator("#lyric-line-1 .words [data-reader-word]").last();
      await expect.poll(() => lastWord.getAttribute("class")).toContain("is-reading");

      await page.evaluate(time => window.seekFixtureRecording(time), end);
      const gap = await page.waitForFunction(() => window.fixtureRecordingPaused() && ({
        marked: document.querySelectorAll(".words .is-reading").length,
        playing: document.querySelector('[data-reader-action="play"]').getAttribute("aria-pressed"),
      }));
      expect(await gap.jsonValue()).toEqual({ marked: 0, playing: "true" });
      await marked.waitFor();
    }, { server: await demoCalendarWorker(), playableYoutube: true });
  });

  test("the spoken reading leads into the next line without advancing the active line", async () => {
    await withPage(async page => {
      await page.goto("/2026/reveal/1/?lang=en#song");
      await page.locator('[data-song-source][value="audio"]').check();
      await page.locator('[data-reader-action="stop"]').click();
      await page.locator('[data-reader-action="play"]').click();
      await page.waitForFunction(() => !document.querySelector("[data-song] audio").paused);
      const audio = page.locator("[data-song] audio");

      const result = await audio.evaluate(async audio => {
        const song = audio.closest("[data-song]");
        const second = song.querySelector("#lyric-line-2 .reader-number");
        const start = Number(second.dataset.start);
        audio.playbackRate = 0.5;
        await new Promise(resolve => {
          audio.addEventListener("seeked", resolve, { once: true });
          audio.currentTime = start - 0.2;
        });
        await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
        return {
          lead: start - audio.currentTime,
          current: song.querySelector('.reader-number[aria-current="true"]')?.textContent,
          marked: second.closest(".song-line").querySelector(".words [data-reader-word]").classList.contains("is-reading"),
        };
      });

      expect(result.lead).toBeGreaterThan(0);
      expect(result.lead).toBeLessThanOrEqual(0.25);
      expect(result.current).toBe("1");
      expect(result.marked).toBe(true);
    }, { server: await demoCalendarWorker() });
  });

  test("loads each Studio tab from its address and gives the phone tabs accessible names", async () => {
    await withPage(async page => {
      for (const [day, names] of [
        [1, { song: "Song", about: "About", "one-line": "One line", exercises: "Exercises" }],
        [3, { explainer: "Explainer", transcript: "Transcript", more: "Read more" }],
      ]) {
        if (day === 3) await page.setExtraHTTPHeaders({ "x-fixture-time": "2026-12-03T12:00:00Z" });
        for (const [hash, name] of Object.entries(names)) {
          await page.goto("about:blank");
          await page.goto(`${sample}/${day}/?lang=en#${hash}`);
          const selected = page.getByRole("tab", { name, exact: true, selected: true });
          await selected.waitFor();
          expect(await selected.getAttribute("data-studio-tab")).toBe(hash);
          const panel = page.getByRole("tabpanel");
          expect(await panel.getAttribute("aria-labelledby")).toBe("tab-" + hash);
          expect(await panel.getAttribute("id")).toBe(await selected.getAttribute("aria-controls"));
          for (const label of Object.values(names)) {
            expect(await page.getByRole("tab", { name: label, exact: true }).count(), label).toBe(1);
          }
        }
      }
    });
  });

  test("requests YouTube only after an open song page or popup appears", async () => {
    await withPage(async (page, requests) => {
      const iframe = page.locator('iframe[src^="https://www.youtube-nocookie.com/embed/"]');
      const apiRequest = { host: "www.youtube.com", path: "/iframe_api" };
      const embedRequest = { host: "www.youtube-nocookie.com", path: "/embed/M7lc1UVf-VE" };
      for (const [path, time] of [
        ["/", now], [sample + "/", now], [sample + "/1/", beforeOpening],
      ]) {
        await page.setExtraHTTPHeaders({ "x-fixture-time": time });
        expect((await page.goto(path)).status()).toBe(200);
        expect(requests, path).toEqual([]);
        expect(await iframe.count(), path).toBe(0);
      }
      expect(await page.locator(".locked-page").count()).toBe(1);

      await page.setExtraHTTPHeaders({ "x-fixture-time": now });
      await page.goto(sample + "/1/");
      await iframe.waitFor();
      await expect.poll(() => requests.slice()).toEqual([apiRequest, embedRequest]);

      await page.goto(sample + "/");
      expect(requests).toEqual([apiRequest, embedRequest]);
      expect(await iframe.count()).toBe(0);
      await page.locator(`a[data-door][href="${sample}/1/"]`).click();
      const popup = page.locator("#day-panel[open]");
      await popup.locator(iframe).waitFor();
      await expect.poll(() => requests.slice()).toEqual([apiRequest, embedRequest, apiRequest, embedRequest]);
    });
  });
});
