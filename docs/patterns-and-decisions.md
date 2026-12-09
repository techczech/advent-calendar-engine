---
title: Advent calendar engine patterns and decisions
date: 2026-12-09
---

# Advent calendar engine patterns and decisions

## Scheduled doors

Each day has one source folder. The build validates the schedule, renders the day page and collects its media. A Worker decides which doors and media to serve at request time, so a door can open at midnight without a new deployment. The public schedule can show future dates while keeping future titles and descriptions behind the normal date gate. [Worker decision](adr/0001-worker-gates-doors-by-date.md)

An open door has a short preview and a stable page address. The preview lets readers scan the day, and the full page gives them a link they can share. Calendar, RSS and JSON Feed subscriptions use those addresses. Readers can choose a time and start alarm for their calendar download. [Calendar download implementation](../src/calendar-file.ts) · [Subscription decision](adr/0002-email-subscription.md)

The site configuration maps calendars to hosts and can give each a short year address. The demo uses a single fallback site with `/2026/` as its calendar address. The engine can serve archived calendars as galleries or link to calendars hosted elsewhere. An unlisted review address shows future days and drafts to anyone who has the address. [Site configuration](../config/sites.yaml) · [Content contract](content-contract.md)

## Song day

The song data pairs each line with a translation and each word with its gloss and grammar. Readers can hide the word meanings or line translations, enable grammar, and still consult the full translation. The same record supplies the song and single-line views. [Demo song](../content/demo-2026/days/01/song.atl.json)

A YouTube embed plays the sung performance and a separate audio file plays the spoken reading. Their independent timecodes let a learner replay the same line in either recording. Word highlighting can start a fraction of a second before a word's cue to guide the reader's eye. Learners can also adjust playback speed. [Media and timings](content-contract.md#song-days-songatljson) · [Word timing implementation](../src/static/word-timing.js)

The author supplies vocabulary and chooses distractors tied to particular lines. Readers can export the vocabulary for later practice or use the gap exercises one line at a time and across the whole song. [Demo vocabulary](../content/demo-2026/days/01/vocab.json) · [Demo gaps](../content/demo-2026/days/01/gaps.json)

## Article and video days

An article can be two Markdown paragraphs. Its first paragraph doubles as the door preview, and headings can divide a longer article into named sections. [Demo article](../content/demo-2026/days/02/body.md)

A video day uses captions and a written explanation. Optional chapter times connect the corresponding headings to positions in the player. Captions sit in their own band below the picture, so they never cover it and the page can give them padding, which the browser's own caption styling does not allow. Word-by-word highlighting is offered only where a word timing file has been supplied, and the build rejects a file that does not match the captions. Readers can widen or narrow the video column. The demo uses a short generated clip, with one tone per caption word, to exercise these controls. [Word timing contract](content-contract.md#video-word-timings-v19) Interface language can be set independently of the learning material. [Demo video metadata](../content/demo-2026/days/03/day.yaml) · [Video chapter contract](content-contract.md#video-chapters-v18)

## Test coverage

The demo tests build and serve the three days on their actual configuration. Synthetic fixtures cover conditions the demo does not exercise, including drafts, multiple hosts, daylight-saving changes and the illustrated layout. The production gallery test was removed with the real gallery. The private song's day-four gap test was removed because the synthetic song already exercises adjacent lines with and without authored gaps.
