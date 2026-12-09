---
title: Advent calendars content contract
version: 1.9
date: 2026-12-03
register: FOR AGENTS
---

# Content contract, version 1.9

The build validates one folder per day and generates day pages, door previews and feed entries. The demo lives at [`content/demo-2026`](../content/demo-2026).

```
content/
  demo-2026/
    calendar.yaml
    days/
      01/
        day.yaml
        body.md
        song.atl.json
        vocab.json
        gaps.json
        youtube.timecodes.json
        audio.mp3
        images/
      02/
        day.yaml
        body.md
      03/
        day.yaml
        body.md
        lantern.mp4
        video.en.vtt
        video.en.words.json
        poster.jpg
```

To add a day, update `days` in `calendar.yaml`, add the next numbered directory with a `day.yaml` and a `body.md`, and run `npm run build`. Add any media and its rights information to that directory.

## calendar.yaml

```yaml
id: demo-2026                    # matches the folder name
title: Three Advent doors
title_local: Tři adventní okénka # optional title in the content language
language: cs                     # main content language (cs, en)
reader_language: en              # default interface language
ui_languages: [en, cs]           # interface languages readers can select
start: 2026-12-01                # date of the first door
days: 3                         # 1 to 31, one door per day from start
timezone: Europe/London          # doors open at midnight local time
kind_default: article            # song | video | article | gallery
palette: songs                   # optional: songs | ai | foods
description: A song, an article and a captioned video in three Advent doors.
credits: "Song glosses and notes by Dominik Lukeš."
```

When `scene` is omitted, the songs skin uses `town-square`, the AI skin uses
`larder`, and the foods skin uses `dresser`. The first two scenes have 25
slots. The dresser has 24. If the slot count differs from `days`, the build
warns and the calendar front uses List.

## day.yaml

```yaml
day: 1
date: 2026-12-01                 # must equal start + day − 1
title: "Kde domov můj"            # what the door and feed show once open
subtitle: "Josef Kajetán Tyl and František Škroup"  # optional
summary: "A Czech song that became the national anthem."  # one or two sentences, max 280 characters; used in the feed and at the open door
kind: song                       # song | video | article
status: ready                    # draft | ready; only ready days open on the public schedule
door:
  icon: music                    # optional Lucide icon name for the door
  category: Folk song             # optional card label; defaults to the localised kind for songs and videos
  image: door.jpg                # optional
media:                           # song and video days; see Rights
  youtube:                       # either a YouTube performance…
    id: e12rGRO4JuA
    start: 0                     # seconds, optional
    end: 75                      # seconds from the beginning, optional and greater than start
  audio: audio.mp3               # …and/or an audio file we hold the rights to (e.g. our generated spoken reading)
  timing: audio                  # which item slideshowData.timecodes are measured against: audio | youtube (default: audio if present, else youtube)
  duration: "0:27"
images:                          # optional About illustrations
  - file: images/estates-theatre-prague.jpg
    alt: "Closely spaced rows of empty seats fill the frame."
    caption: "The theatre where the song was first performed."
    credit: "© Jorge Royan / http://www.royan.com.ar"
    licence: "CC BY-SA 3.0"
    source_url: "https://commons.wikimedia.org/wiki/File:Narodni_Divadlo%2C_Estates_Theater%2C_Prague_-_8638.jpg"
rights:                          # one entry per playback or door media item, required
  - item: youtube
    basis: embed                 # embed | own | licensed | public-domain | cc-by (with licence URL)
    note: "Recording embedded from YouTube."
  - item: audio.mp3
    basis: own
    note: "Generated spoken reading, line by line."
links:                           # optional "read more"
  - title: "Kde domov můj on Czech Wikipedia"
    url: "https://cs.wikipedia.org/wiki/%C4%8Cesk%C3%A1_hymna"
tags: [anthem, landscape]          # optional; words or numbers (YAML reads 1968 as a number)
```

## body.md

Markdown, shown below the main media. Plain Markdown only: headings from `##`, paragraphs, lists, links, emphasis, block quotes. No raw HTML, no scripts, no iframes (they are stripped). The first paragraph should stand alone because it appears in the open door popup.
The build exposes the part before the first `##` heading as the introduction and each `##` section as a named block. Lower headings stay within their section.

## Song days: song.atl.json

An [Above the Line](https://github.com/techczech/Above-the-Line) portable result with the following fields.

- `annotation.stanzas[].lines[]` with `words[]` (`original`, `translation`, `grammar`) and `idiomaticTranslation`.
- For the spoken reading, use `slideshowData.timecodes[]` in `song.atl.json`. Each line cue has `itemId` (`s<stanza>-l<line>`), `startTime` and `endTime` in seconds measured against the source in `media.timing`. The engine accepts the portable export's zero-based numbering and legacy one-based sets that only fit one-based numbering. Optional `words[].startTime` and `endTime` use seconds on the same clock and must fall within their line cue. Without word times, the reader divides the line cue in proportion to the word lengths.
- For the original recording, optionally add `youtube.timecodes.json` alongside `song.atl.json`. It is an array of objects such as `{ "itemId": "s1-l1", "startTime": 0, "endTime": 7.9 }`. Use the same line ID numbering as the song timecodes, or one-based IDs if there are no line timecodes. Times are seconds from the start of the YouTube video. Each ID must be unique and refer to an annotated line. Start must be non-negative, and end must be greater than start. Time every occurrence of a repeated chorus separately.
- The optional file takes precedence over a legacy `media.timing: youtube` cue set. A song with no original-recording timings still publishes. The reader offers the spoken line when that line has a spoken cue. The timecode file is served through the same day gate as media.
- Check the file with the Above the Line validator before marking the day `ready`.

## Video days

Set `kind: video` and supply `media.video`, `media.captions` and `media.poster`. Record a rights entry for each file. See the [demo video day](../content/demo-2026/days/03/day.yaml).

- `video.mp4`: H.264 and AAC, 720p or 1080p, under 25 MB (Cloudflare's per-file limit). The demo uses a small generated test clip.
- `video.en.vtt`: WebVTT captions, required. A video without captions is not published.
- `video.en.words.json`: optional word timings, described below.
- `poster.jpg`: 1280×720, under 300 KB.
- The text in `body.md` should carry the same explanation as the video, so a reader who cannot play it loses nothing.

## Video word timings (v1.9)

Name the file after the captions file, replacing `.vtt` with `.words.json`, and put it in the same day folder. The build finds it by name, so `day.yaml` needs no new field. It is served through the same day gate as the other media.

```json
[
  { "t": 0.5, "e": 0.8, "w": "A", "cue": 0 },
  { "t": 1.2, "e": 1.7, "w": "dark", "cue": 0 },
  { "t": 2.1, "e": 2.8, "w": "screen.", "cue": 0 }
]
```

- `t` and `e` are the start and end of the word in seconds on the final video clock. `cue` is the zero-based position of the cue in the WebVTT file, and `w` is the word as the cue displays it, with its punctuation.
- Include every word of every cue. Intervals within a cue are in order, do not overlap, start before the cue ends and end within the video.
- The first word of each cue starts within 150 ms of the cue's start. The build stops with an error if this or any rule above is broken.
- Add the file only once the timings have been checked against the delivered video and captions. Without it the video has plain captions.

## Video player

The captions appear in a dark band below the picture. The captions menu offers **Off**, **On** and **Word by word**. **Word by word** marks the word being spoken and is unavailable when the day has no word timings. On wide screens, readers can drag the divider between the video and the text, or focus it and use the arrow, Home and End keys. Double-clicking the divider, or choosing a video size in the view settings, returns to the preset width. The browser remembers the caption choice, the width and the playback speed.

## Vocabulary (v1.6)

Put an optional UTF-8 `vocab.json` beside `song.atl.json` on a song day. Use entries selected from the words section of the day's reading.

```json
{"items":[{"cz":"lučina","en":"meadow (poetic; everyday: louka)","pos":"noun, f","form":"po lučinách","line":2,"note":"optional"}]}
```

- `items` is a non-empty list. `cz` is the Czech dictionary form, `en` the English meaning and `form` the wording as sung.
- `line` is the one-based line number across all stanzas in `song.atl.json`. `pos` and `note` are optional. Omit them if unused.
- The Vocabulary tab links to the lyric lines and offers Anki, Quizlet and plain CSV exports. The vocabulary entries stay in the gated day files.

## Video chapters (v1.8)

A video day can put a non-empty `chapters` list under `media` in `day.yaml`.

```yaml
media:
  video: video.mp4
  captions: video.en.vtt
  poster: poster.jpg
  chapters:
    - title: Before the word
      start: 0
    - title: Dartmouth and the first definition
      start: 42.5
```

- Each title matches the text of a unique `##` heading in `body.md` exactly after trimming. Use each heading at most once.
- Starts are numbers in seconds. The first is 0, the rest increase strictly, and all are below the video duration when known. The build checks the declared duration and the MP4 metadata when available.
- The player lists authored chapters in time order. Without chapters, it links to the explainer sections without timestamps.
- Chapter data appears in the date-gated day HTML only.

## Gap fill (v1.7)

Put an optional UTF-8 `gaps.json` beside `song.atl.json` on a song day. Write the distractors by hand.

```json
{"lines":[{"line":2,"gaps":[{"word":"ptá","index":2,"options":["ptá","dá","volá","zpívá"],"hint":"asks"}]}]}
```

- `line` is one-based across all stanzas, as in `vocab.json`. List each line once, with one or two gaps. Omit lines without gaps.
- `index` is the zero-based position in that line's Above the Line word list after skipping punctuation-only tokens. Use a different index for each gap. Write the answer as sung in `word`. The build compares it with the indexed lyric word without regard to case or punctuation. The reader keeps surrounding punctuation visible.
- Supply two to six distinct `options`, including the answer. Case and punctuation variants count as the same option. The reader shuffles the options when it presents them. Add an English `hint` if helpful.
- Gapped lines offer **Fill the gaps** on the line card and appear in song order in **Exercises**. The whole-song score counts gaps answered correctly on the first attempt.
- The exercise data stays in the gated day output and is available through the day’s reveal route before the day opens.

## Images

JPEG or WebP, longest side 1600 px, under 500 KB each. Every image in `body.md` gets alt text.

The optional `images` list in `day.yaml` describes illustrations for the day. Use a local `file` in the day's folder or its `images/` directory. `alt`, `credit` and `licence` are required, non-empty text. `caption` and an HTTP(S) `source_url` are optional. `licence` is free text. Display each listed image's credit and licence wherever that image is shown. Images use the same date gate as other day media.

## Rights

- Record the rights basis for recordings and other media in `day.yaml`. Use a YouTube embed for recordings you have permission to embed. Host audio, video and images only when the rights basis permits redistribution.
- Poetry, lyrics, translations and recordings can have different rights holders. Check each separately before adding content.
- The MIT licence covers the software and its documentation. The demo images retain the credits and terms in [the song's day file](../content/demo-2026/days/01/day.yaml). The copies in the demo are resized. The Dobroš photograph uses [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) and the Jorge Royan photograph uses [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/). The Jan Vilímek portrait carries the [Public Domain Mark](https://creativecommons.org/publicdomain/mark/1.0/). The sung recording is embedded from YouTube.

## Date gating and review

- A day opens on the normal routes at midnight in Europe/London once its date has arrived and its status is `ready`. Locked doors show their schedule.
- Both builds include delivered drafts. Production date gating still applies on the normal routes.
- The review address `/<slug>/reveal/all` is deliberately accessible to anyone who knows it. It lists delivered days, including drafts, and sends a no-index directive. Use access controls around the deployment if you need confidential content. The preview Worker also has a configurable opening cutoff.

## Changes to this contract

- Version 1, 27 Nov 2026. Initial contract.
- Version 1.1, 27 Nov 2026. Added `media.timing` and combined audio and YouTube. Clarified the rights guidance.
- Version 1.2, 27 Nov 2026. Added calendar `palette` and `media.youtube.end`. Preview builds can include valid draft days. Production builds include ready days.

- Version 1.3, 28 Nov 2026. Added optional `title_local` and `door.category` and the three paper-card skins. Both legacy palettes still select the default for the calendar kind.

- Version 1.5, 28 Nov 2026. Added optional YouTube line and spoken word timings, named body sections and credited illustrations.
- Version 1.6, 29 Nov 2026. Added optional song vocabulary with lyric links and exports.
- Version 1.8, 1 Dec 2026. Added optional video chapters.
- Version 1.7, 29 Nov 2026. Added optional authored gap-fill exercises for song days.
- Version 1.9, 3 Dec 2026. Added optional word timings for video captions.

## External calendars (earlier years)

A calendar made elsewhere is a folder `content/<id>/calendar.yaml` with no `days/`; the folder name is the id. All fields are required:

```yaml
kind: external
title: "An earlier Advent calendar"
year: 2025
made_with: "Original calendar site"
source_url: "https://calendar.example.org/"   # https only; the page frames this address
description: "One plain sentence."
live: false                                      # false: preview build only
```

Add the id and its year address to the host in `config/sites.yaml`. External calendars alone may use two segments (`2025/apps`). They have no doors, feeds, hub card or sitemap entry. The newest calendar on a host links to its earlier years.
