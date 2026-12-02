import { describe, it, expect } from 'vitest';
import { filterSportsEventsList, sportsWeekendRange } from '@/lib/sportsEventsList';

const ev = (id: string, start_at: string, sport = 'futbol', extra: Record<string, string> = {}) =>
  ({ id, start_at, sport, title: `Partido ${id}`, venue: 'La Rosaleda', price_info: null, ...extra });
const today = '2026-12-02'; // miércoles
const base = { time: 'upcoming' as const, today, weekend: sportsWeekendRange(today), freeOnly: false, sport: 'all' as const, q: '' };

describe('Eventos deportivos (lista)', () => {
  it('muestra los partidos próximos en vez de una lista vacía', () => {
    const out = filterSportsEventsList([ev('b', '2026-12-10T19:00:00Z'), ev('a', '2026-12-05T18:00:00Z')], base);
    expect(out.map((e) => e.id)).toEqual(['a', 'b']);
  });
  it('excluye eventos pasados', () => {
    expect(filterSportsEventsList([ev('x', '2026-11-30T18:00:00Z')], base)).toHaveLength(0);
  });
  it('«Este finde» va de viernes a domingo en Madrid', () => {
    expect(sportsWeekendRange(today)).toEqual({ from: '2026-12-04', to: '2026-12-06' });
    const out = filterSportsEventsList([ev('sab', '2026-12-05T18:00:00Z'), ev('lun', '2026-12-07T18:00:00Z')], { ...base, time: 'weekend' });
    expect(out.map((e) => e.id)).toEqual(['sab']);
  });
  it('la búsqueda ignora tildes', () => {
    const out = filterSportsEventsList([ev('m', '2026-12-05T18:00:00Z', 'baloncesto', { title: 'Unicaja Málaga' })], { ...base, q: 'malaga' });
    expect(out).toHaveLength(1);
  });
  it('filtra por deporte', () => {
    const out = filterSportsEventsList([ev('f', '2026-12-05T18:00:00Z'), ev('b', '2026-12-05T18:00:00Z', 'baloncesto')], { ...base, sport: 'baloncesto' });
    expect(out.map((e) => e.id)).toEqual(['b']);
  });
});
