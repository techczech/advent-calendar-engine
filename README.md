# Advent calendar engine

## What it is

An engine for daily Advent calendars that run on Cloudflare Workers. Each door opens at midnight London time on its date, and the Worker refuses requests for a future day's page, summary or media until then. A day is a song, a short explainer video or an article. A song day has an interlinear Above the Line reader with line-by-line playback; a video day has chapters, a transcript, captions in a band below the picture with optional word-by-word highlighting, and a video column that readers can resize. Each calendar has RSS and JSON Feed feeds and a downloadable calendar file, and earlier years can be shown as galleries. Two live calendars run on it: [Czech songs](https://advent.czechly.com/2026/) and [AI Vocabulary Snack Time](https://advent.semanticmachines.fyi/2026/). It is shared as a worked example, not as a supported product.

## Run it locally

You need Node 22 (the commands below use fnm) and, for video days, FFmpeg's `ffprobe`.

```sh
fnm exec --using=22.23.4 npm ci
fnm exec --using=22.23.4 npm run build
fnm exec --using=22.23.4 npm run check
fnm exec --using=22.23.4 npm test
fnm exec --using=22.23.4 npm run dev
```

The browser tests need a headless Chrome shell. Without one, `npm test` skips them and can still pass. To run them, install the shell after `npm ci`, set `CHROME_HEADLESS_SHELL` to the path of its `chrome-headless-shell` program and run the tests again:

```sh
fnm exec --using=22.23.4 npx playwright-core install chromium-headless-shell
# macOS path. On Linux, search ~/.cache/ms-playwright instead.
export CHROME_HEADLESS_SHELL="$(find ~/Library/Caches/ms-playwright -type f -name chrome-headless-shell | sort | tail -1)"
fnm exec --using=22.23.4 npm test
```

## Add a day

The demo calendar in `content/demo-2026/` has three days: a song, an article and a captioned video. To add a fourth, which these steps make an article:

1. Copy a day folder, for example `content/demo-2026/days/02`, to `content/demo-2026/days/04`.
2. In `day.yaml`, set `day` to 4 and `date` to the start date plus three days (2026-12-04 for the demo), then change `title` and `summary`. Leave `kind: article` as copied.
3. Write the article in `body.md`. Its first paragraph also appears in the door preview, so it should make sense on its own.
4. In `content/demo-2026/calendar.yaml`, raise `days` to 4.
5. Set `status: ready` in `day.yaml`. Only ready days open on the public schedule.
6. Run the build command from the previous section.

Song and video days set a different `kind` and need more than these two files:

- A song day needs `song.atl.json`. `vocab.json` (vocabulary), `gaps.json` (gap-fill exercise) and `youtube.timecodes.json` (line times for the YouTube recording) are optional. Name its recordings under `media` in `day.yaml`: a YouTube video, an audio file or both.
- A video day needs a video file, a `.vtt` captions file and a poster image, all named under `media`. A `.words.json` file for word-by-word captions is optional.

Media also needs entries under `rights`. Every field and file is described in [docs/content-contract.md](docs/content-contract.md).

## Deploy to Cloudflare

In `wrangler.jsonc`, choose a Worker name for your account, add your account id, and add the routes or custom domains the calendar should answer on. The file ships with only a demo Worker name and a comment pointing to custom hostnames. `config/sites.yaml` maps calendars to hosts.

`npm run deploy` deploys the top-level environment in `wrangler.jsonc` (`npm run deploy:preview` deploys `preview`). It builds the site and then refuses to deploy if the build is inconsistent: if days and draft markers disagree between the index and the manifest, or if an earlier-year calendar is not marked live. Drafts are not served on the normal routes. They appear only on the unlisted `/reveal/` review pages, which anyone who knows the address can open.

```sh
fnm exec --using=22.23.4 npx wrangler login
fnm exec --using=22.23.4 npm run deploy
```

## How it was made

The engine was built in late November 2026 by AI coding agents directed by Dominik Lukeš. The design was chosen from drawn options. Every build was checked by a model from a different family than the one that wrote it. The decisions and the reasons for them are in [docs/patterns-and-decisions.md](docs/patterns-and-decisions.md).

## Licence

The code is MIT-licensed; see `LICENSE`. The demo images keep their own licences, as credited in the `day.yaml` of the day that uses them.
