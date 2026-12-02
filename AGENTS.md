# Architecture rules

- Represent cinemas as a distinct venue kind in both category filtering and venue grouping, so they never inherit concert-hall membership.
- Preserve venue UUIDs and stable catalog slugs when renaming a venue, and retain former-name aliases so existing event links and filters keep working.
- Size bottom navigation items from their content and measure the bubble using layout offsets; this preserves label spacing without press-animation distortion.
- Keep the shared Home shell mounted between `/` and `/sports`; preserving the selector's identity allows uninterrupted mode transitions.
- Deduplicate sports events on a canonical identity (major club + sport + Madrid date, or normalized title + Madrid date) independent of source domain, venue wording, and kickoff-time jitter across both sync ingestion and client reads; this prevents multi-source and hourly AI scrapes from multiplying cards.
- Keep Workbox `navigateFallback: null` with a minimal precache (`offline.html`, `manifest.webmanifest`) and `NetworkFirst` + `precacheFallback` for HTML navigations; Workbox registers `NavigationRoute` ahead of `runtimeCaching`, so a global `navigateFallback` hijacks online SPA routes with the offline page.