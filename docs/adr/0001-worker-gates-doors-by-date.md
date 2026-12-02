---
status: accepted
date: 2026-11-27
---

# 0001 Gate doors by date in the Worker

The build uploads static assets for all delivered days. The Cloudflare Worker checks the day's status and date in Europe/London for each request to a normal day or media route. It generates feeds from the open days. Future doors show their opening date and use `Cache-Control: no-store`.

A browser-side lock would ship future content to readers. A scheduled rebuild would need to run reliably every midnight. A request-time gate means a single deployment can serve the entire schedule.

The Worker runs before the asset handler for every path except `/static/*`. Internal build paths such as `/_data/` and `/_days/` are unavailable to visitors. Normal routes gate future pages, summaries, media and feed entries. The unlisted `reveal` routes deliberately allow anyone with the address to review delivered material before opening. See the [content contract](../content-contract.md) for the review behaviour.

Gallery calendars can open every door at once. The three-day demo uses the ordinary schedule.
