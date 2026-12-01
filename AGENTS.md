# Architecture rules

- Represent cinemas as a distinct venue kind in both category filtering and venue grouping, so they never inherit concert-hall membership.
- Preserve venue UUIDs and stable catalog slugs when renaming a venue, and retain former-name aliases so existing event links and filters keep working.
- Size bottom navigation items from their content and measure the bubble using layout offsets; this preserves label spacing without press-animation distortion.