---
status: rejected
date: 2026-11-29
---

# 0002 Leave email delivery to feed readers

The engine publishes RSS and JSON Feed for each calendar alongside a calendar download. Readers who prefer email can follow the RSS feed using the optional FeedMail link.

A first-party mailing list would need a database of confirmed addresses, a scheduled sender, unsubscribe handling, bounce handling and deletion of old subscriber records. The proposed Cloudflare Email Service integration also depended on confirming that its sending terms covered daily reminders. The project chose feed subscriptions and reader-configured calendar reminders.
