import { describe, expect, it } from 'vitest';
import { VENUES_CATALOG } from '@/lib/venuesCatalog';
import { filterMerged, groupCapital, groupIntoSections, mergeVenues, venueMatchesKinds } from '@/lib/venueFilters';
import type { Venue } from '@/types';

describe('user-confirmed venue corrections', () => {
  it('classifies Cine Albéniz as cinema, never as a concert hall', () => {
    const venues = mergeVenues([]);
    const cinema = venues.find(v => v.slug === 'cine-albeniz');
    expect(cinema?.kind).toBe('cine');
    if (!cinema) throw new Error('Cine Albéniz missing');
    expect(venueMatchesKinds(cinema, ['sala', 'live_music_bar', 'espacio'])).toBe(false);
    expect(filterMerged(venues, { category: 'salas', search: 'albeniz' })).toEqual([]);
    expect(groupCapital(venues).find(g => g.key === 'cines')?.items).toContain(cinema);
    expect(groupIntoSections(venues, 'capital').find(g => g.key === 'cine')?.items).toContain(cinema);
  });

  it('preserves the renamed venue identity and old-name searches', () => {
    const dbVenue = {
      id: '92bba58a-2dd9-4e66-9d9d-cb331ac95688',
      name: 'Classic Malagueta', normalized_name: 'sala-marte', city: 'Málaga',
      created_at: '2026-11-30T20:00:00Z',
      former_names: ['Sala Marte'], is_featured: true, venue_type: 'concert_hall',
    } as Venue;
    const venues = mergeVenues([dbVenue]);
    const classic = venues.find(v => v.slug === 'sala-marte');
    expect(VENUES_CATALOG.find(v => v.slug === 'sala-marte')?.name).toBe('Classic Malagueta');
    expect(classic?.id).toBe(dbVenue.id);
    expect(classic?.hasEvents).toBe(true);
    expect(venues.filter(v => v.id === dbVenue.id)).toHaveLength(1);
    for (const search of ['Classic Malagueta', 'Sala Marte']) {
      expect(filterMerged(venues, { category: 'salas', search }).map(v => v.id)).toContain(dbVenue.id);
    }
  });
});