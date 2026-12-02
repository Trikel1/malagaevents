export interface VenueAgendaSummary {
  count: number;
  nextEventAt: string;
}

export function summarizeUpcomingVenueEvents(
  rows: Array<{ venue_id: string | null; start_at: string | null }>,
) {
  const summaries = new Map<string, VenueAgendaSummary>();
  for (const row of rows) {
    if (!row.venue_id || !row.start_at) continue;
    const current = summaries.get(row.venue_id);
    summaries.set(row.venue_id, {
      count: (current?.count ?? 0) + 1,
      nextEventAt: !current || row.start_at < current.nextEventAt
        ? row.start_at
        : current.nextEventAt,
    });
  }
  return summaries;
}
