import { addDays } from 'date-fns';
import { formatInTimeZone } from 'date-fns-tz';
import type { SportEvent } from '@/types/sports';
import { sportImageKey, sportPriceState, type SportImageKey } from '@/lib/sportsDisplay';

const TZ = 'Europe/Madrid';

/** Viernes–domingo del fin de semana actual (o próximo) en Europe/Madrid. */
export function sportsWeekendRange(today: string): { from: string; to: string } {
  const d = new Date(`${today}T12:00:00Z`);
  const dow = d.getUTCDay();
  const offset = dow === 5 ? 0 : dow === 6 ? -1 : dow === 0 ? -2 : 5 - dow;
  const fri = addDays(d, offset);
  return { from: formatInTimeZone(fri, TZ, 'yyyy-MM-dd'), to: formatInTimeZone(addDays(fri, 2), TZ, 'yyyy-MM-dd') };
}

const norm = (s: string | null | undefined) =>
  (s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

export interface SportsListFilter {
  time: 'today' | 'weekend' | 'upcoming';
  today: string;
  weekend: { from: string; to: string };
  freeOnly: boolean;
  sport: SportImageKey | 'all';
  q: string;
}

export function filterSportsEventsList<T extends Pick<SportEvent, 'start_at' | 'sport' | 'price_info' | 'title' | 'venue'>>(
  events: T[],
  f: SportsListFilter,
): T[] {
  const needle = norm(f.q.trim());
  return events
    .filter((e) => {
      const day = formatInTimeZone(new Date(e.start_at), TZ, 'yyyy-MM-dd');
      if (day < f.today) return false;
      if (f.time === 'today' && day !== f.today) return false;
      if (f.time === 'weekend' && (day < f.weekend.from || day > f.weekend.to)) return false;
      if (f.freeOnly && sportPriceState(e.price_info) !== 'free') return false;
      if (f.sport !== 'all' && sportImageKey(e.sport) !== f.sport) return false;
      if (needle && !norm(`${e.title} ${e.venue ?? ''}`).includes(needle)) return false;
      return true;
    })
    .sort((a, b) => a.start_at.localeCompare(b.start_at));
}
