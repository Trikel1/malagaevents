import { describe, it, expect } from 'vitest';
import {
  canonicalSportsEventKey,
  dedupeSportsEvents,
  isGenericSportsTitle,
  resolveSportDisplayTitle,
} from './sportsDedupe';

describe('sportsDedupe', () => {
  it('collapses same-day Unicaja variants across sources, venues, and title formats', () => {
    const rows = [
      {
        id: '1',
        title: 'Unicaja UNI - Valencia Basket VBC',
        sport_category: 'baloncesto',
        start_date: '2026-12-06',
        start_datetime: '2026-12-06T11:00:00+00:00',
        venue_name: 'ACB Unicaja',
        tickets_url: null,
      },
      {
        id: '2',
        title: 'ACB Basketball: Unicaja vs Valencia Basket (J. 10)',
        sport_category: 'baloncesto',
        start_date: '2026-12-06',
        start_datetime: '2026-12-06T17:00:00+00:00',
        venue_name: 'Unicaja Tickets',
        tickets_url: 'https://venta.unicajabaloncesto.com/es/proximos-partidos',
      },
      {
        id: '3',
        title: 'Unicaja vs Valencia Basket',
        sport_category: 'baloncesto',
        start_date: '2026-12-06',
        start_datetime: '2026-12-06T17:30:00+00:00',
        venue_name: 'Palacio de Deportes José María Martín Carpena',
        tickets_url: null,
        competition: 'Liga Endesa',
      },
    ];

    const deduped = dedupeSportsEvents(rows);
    expect(deduped).toHaveLength(1);
    expect(deduped[0].id).toBe('3');
    expect(deduped[0].venue_name).toBe('Palacio de Deportes José María Martín Carpena');
    // Enriches missing ticket link from sibling duplicate
    expect(deduped[0].tickets_url).toBe('https://venta.unicajabaloncesto.com/es/proximos-partidos');
  });

  it('merges same-day club matches when sponsor names differ (Asisa Joventut vs Joventut Badalona)', () => {
    const k1 = canonicalSportsEventKey({
      title: 'Unicaja vs Asisa Joventut',
      sport_category: 'baloncesto',
      start_date: '2026-12-19',
    });
    const k2 = canonicalSportsEventKey({
      title: 'Unicaja vs Joventut Badalona - Liga Endesa Jornada 13',
      sport_category: 'baloncesto',
      start_date: '2026-12-19',
    });
    expect(k1).toBe(k2);
  });

  it('keeps Unicaja Mijas separate from senior Unicaja on the same day', () => {
    const k1 = canonicalSportsEventKey({
      title: 'Unicaja vs Valencia Basket',
      sport_category: 'baloncesto',
      start_date: '2026-12-08',
    });
    const k2 = canonicalSportsEventKey({
      title: 'Unicaja Mijas vs Osés Construcción',
      sport_category: 'baloncesto',
      start_date: '2026-12-08',
    });
    expect(k1).not.toBe(k2);
  });

  it('merges Diputación circuit duplicates with casing, edition-number, and suffix noise', () => {
    const rows = [
      {
        id: 'c1',
        title: '28º circuito provincial de ciclismo 2026',
        teams: 'Ciclistas de la provincia',
        sport_category: 'otros',
        start_date: '2026-12-05',
        start_datetime: '2026-12-04T23:00:00+00:00',
        venue_name: 'Diputación Málaga Deportes',
      },
      {
        id: 'c2',
        title: '28º Circuito Provincial de Ciclismo 2026',
        teams: null,
        sport_category: 'otros',
        start_date: '2026-12-05',
        start_datetime: '2026-12-05T08:00:00+00:00',
        venue_name: 'Riogordo',
        tickets_url: 'https://www.malaga.es/deportes/ciclismo',
      },
      {
        id: 'c3',
        title: '34º circuito provincial de ciclismo 2026',
        sport_category: 'otros',
        start_date: '2026-12-05',
        start_datetime: '2026-12-05T11:00:00+00:00',
        venue_name: 'Riogordo',
      },
    ];

    const deduped = dedupeSportsEvents(rows);
    expect(deduped).toHaveLength(1);
    expect(deduped[0].id).toBe('c2');
  });

  it('drops generic placeholder AI titles like Basketball Match and 1ª Fase', () => {
    expect(isGenericSportsTitle('Basketball Match')).toBe(true);
    expect(isGenericSportsTitle('Basketball Match J. 10')).toBe(true);
    expect(isGenericSportsTitle('Liga Endesa J. 10')).toBe(true);
    expect(isGenericSportsTitle('1ª Fase')).toBe(true);
    expect(isGenericSportsTitle('Unicaja vs Valencia Basket')).toBe(false);

    const deduped = dedupeSportsEvents([
      { id: 'g1', title: 'Basketball Match J. 10', sport_category: 'baloncesto', start_date: '2026-12-06' },
      { id: 'g2', title: '1ª Fase', sport_category: 'baloncesto', start_date: '2026-12-15' },
    ]);
    expect(deduped).toHaveLength(0);
  });

  it('never replaces a race title with junk teams like Atletas de la provincia or N/A', () => {
    expect(resolveSportDisplayTitle('34º Circuito Provincial de Atletismo 2026', 'Atletas de la provincia')).toBe(
      '34º Circuito Provincial de Atletismo 2026',
    );
    expect(resolveSportDisplayTitle('8ª Carrera solidaria San Silvestre', 'N/A')).toBe(
      '8ª Carrera solidaria San Silvestre',
    );
    expect(resolveSportDisplayTitle('Liga Endesa J. 10', 'Unicaja UNI vs Valencia Basket VBC')).toBe(
      'Unicaja vs Valencia Basket',
    );
  });
});