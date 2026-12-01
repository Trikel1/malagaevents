import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { summarizeUpcomingVenueEvents, type VenueAgendaSummary } from '@/lib/venueAgenda';
import { madridDayKey, madridPresetRange } from '@/lib/madridTime';
import type { EventFilters } from '@/components/events/FilterDrawer';

type AgendaDateFilter = Pick<EventFilters, 'datePreset' | 'dateFrom' | 'dateTo'>;

/** Count published events within the same date window as the Events list. */
export async function fetchUpcomingVenueAgenda(filters: AgendaDateFilter = {}, now = new Date()) {
  const summaries = new Map<string, VenueAgendaSummary>();
  const pageSize = 1000;
  let from = 0;
  const presetRange = filters.datePreset ? madridPresetRange(filters.datePreset, now) : null;

  while (true) {
    let query = supabase
      .from('events')
      .select('venue_id,start_at')
      .eq('status', 'published')
      .not('venue_id', 'is', null)
      .order('start_at', { ascending: true });

    if (presetRange) {
      query = query.gte('start_at', presetRange[0].toISOString()).lt('start_at', presetRange[1].toISOString());
    } else if (filters.dateFrom || filters.dateTo) {
      if (filters.dateFrom) query = query.gte('start_at', filters.dateFrom.toISOString());
      if (filters.dateTo) {
        const endOfDay = new Date(filters.dateTo);
        endOfDay.setHours(23, 59, 59, 999);
        query = query.lte('start_at', endOfDay.toISOString());
      }
    } else {
      query = query.gte('start_at', now.toISOString());
    }

    const { data, error } = await query.range(from, from + pageSize - 1);

    if (error) throw error;
    const rows = data ?? [];

    for (const [venueId, summary] of summarizeUpcomingVenueEvents(rows)) {
      const current = summaries.get(venueId);
      summaries.set(venueId, {
        count: (current?.count ?? 0) + summary.count,
        nextEventAt: current?.nextEventAt ?? summary.nextEventAt,
      });
    }

    if (rows.length < pageSize) break;
    from += pageSize;
  }

  return summaries;
}

export function useUpcomingVenueAgenda(filters: AgendaDateFilter = {}) {
  return useQuery({
    queryKey: ['venue-agenda-summary', filters.datePreset, filters.dateFrom?.toISOString(), filters.dateTo?.toISOString(), madridDayKey()],
    queryFn: () => fetchUpcomingVenueAgenda(filters),
    staleTime: 5 * 60 * 1000,
    gcTime: 15 * 60 * 1000,
    retry: 1,
  });
}
