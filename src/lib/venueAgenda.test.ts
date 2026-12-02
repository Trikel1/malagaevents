import { describe, expect, it } from 'vitest';
import { summarizeUpcomingVenueEvents } from './venueAgenda';

describe('summarizeUpcomingVenueEvents', () => {
  it('counts only published upcoming rows supplied by the query and keeps the earliest date', () => {
    const result = summarizeUpcomingVenueEvents([
      { venue_id: 'cervantes', start_at: '2026-12-03T20:00:00Z' },
      { venue_id: 'cervantes', start_at: '2026-12-01T18:30:00Z' },
      { venue_id: 'soho', start_at: '2026-12-05T19:00:00Z' },
    ]);

    expect(result.get('cervantes')).toEqual({
      count: 2,
      nextEventAt: '2026-12-01T18:30:00Z',
    });
    expect(result.get('soho')?.count).toBe(1);
  });

  it('does not invent availability for rows without a linked venue or date', () => {
    expect(summarizeUpcomingVenueEvents([
      { venue_id: null, start_at: '2026-12-03T20:00:00Z' },
      { venue_id: 'cervantes', start_at: null },
    ])).toEqual(new Map());
  });
});
