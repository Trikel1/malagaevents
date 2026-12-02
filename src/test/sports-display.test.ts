import { describe, it, expect } from 'vitest';
import {
  sportImageKey,
  resolveSportImage,
  isHighQualitySportImage,
  sportItemKind,
  sportPriceState,
  SPORT_CATEGORY_CARDS,
  parseSportTeams,
} from '@/lib/sportsDisplay';

describe('sportImageKey', () => {
  it('maps known disciplines to their illustration family', () => {
    expect(sportImageKey('baloncesto')).toBe('baloncesto');
    expect(sportImageKey('Fútbol')).toBe('futbol');
    expect(sportImageKey('futsal')).toBe('futbol');
    expect(sportImageKey('natacion')).toBe('acuaticos');
    expect(sportImageKey('padel')).toBe('raqueta');
    expect(sportImageKey('motociclismo')).toBe('motor');
  });

  it('falls back to the neutral illustration for unknown or missing sports', () => {
    expect(sportImageKey(undefined)).toBe('otros');
    expect(sportImageKey('curling')).toBe('otros');
  });
});

describe('resolveSportImage', () => {
  it('prefers the real poster when the source published a usable one', () => {
    const res = resolveSportImage('https://example.org/poster.jpg', 'futbol');
    expect(res.illustrative).toBe(false);
    expect(res.src).toBe('https://example.org/poster.jpg');
  });

  it('marks the discipline illustration as illustrative', () => {
    expect(resolveSportImage(null, 'baloncesto').illustrative).toBe(true);
    // a source's generic placeholder must not pass as a poster
    expect(resolveSportImage('https://example.org/img/no-image.png', 'futbol').illustrative).toBe(true);
  });

  it('rejects low-resolution Next.js thumbnails, club logos and TV icons', () => {
    expect(
      resolveSportImage(
        'https://acb.com/_next/image?url=https%3A%2F%2Fstatic.acb.com%2Fimg%2Fwww%2Fclubes2024%2F2324UnicajaLogo.png&w=384&q=75',
        'baloncesto',
      ).illustrative,
    ).toBe(true);
    expect(
      resolveSportImage('https://www.unicajabaloncesto.com/Documentos/Televisiones/television-25.jpg', 'baloncesto')
        .illustrative,
    ).toBe(true);
    expect(
      resolveSportImage('https://venta.unicajabaloncesto.com/Documentos/Logos_clubes/logo_equipo-202627007.jpg', 'baloncesto')
        .illustrative,
    ).toBe(true);
    expect(
      resolveSportImage('https://venta.unicajabaloncesto.com/Documentos/logotipo-equipo-local-1.png', 'baloncesto')
        .illustrative,
    ).toBe(true);
    expect(
      resolveSportImage('https://assets.laliga.com/assets/2019/06/07/small/malaga.png', 'futbol')
        .illustrative,
    ).toBe(true);
    // High-resolution Next.js image proxy remains allowed
    expect(
      resolveSportImage('https://example.org/_next/image?url=https%3A%2F%2Fexample.org%2Fposter.jpg&w=1080&q=80', 'futbol')
        .illustrative,
    ).toBe(false);
  });
});

describe('isHighQualitySportImage', () => {
  it('rejects small or distorted images that pixelate in 16:9 cards', () => {
    expect(isHighQualitySportImage(50, 50)).toBe(false);
    expect(isHighQualitySportImage(158, 158)).toBe(false);
    expect(isHighQualitySportImage(384, 461)).toBe(false);
    expect(isHighQualitySportImage(500, 600)).toBe(false);
    expect(isHighQualitySportImage(1200, 200)).toBe(false);
    expect(isHighQualitySportImage(600, 1800)).toBe(false);
  });

  it('accepts sharp posters and high-resolution photographs', () => {
    expect(isHighQualitySportImage(1088, 608)).toBe(true);
    expect(isHighQualitySportImage(600, 533)).toBe(true);
    expect(isHighQualitySportImage(1638, 2048)).toBe(true);
  });
});

describe('sportItemKind', () => {
  it('detects matches from the teams field', () => {
    expect(sportItemKind({ title: 'Jornada 5', teams: 'Unicaja - Real Madrid' })).toBe('match');
    expect(sportItemKind({ title: 'Málaga CF vs Cádiz' })).toBe('match');
  });

  it('detects competitions', () => {
    expect(sportItemKind({ title: 'Campeonato de Andalucía de natación' })).toBe('tournament');
    expect(sportItemKind({ title: 'Gala', competition: 'Liga Endesa' })).toBe('tournament');
  });

  it('treats everything else as an activity', () => {
    expect(sportItemKind({ title: 'Ruta ciclista popular' })).toBe('activity');
  });
});

describe('sportPriceState', () => {
  it('only says free when the source says so', () => {
    expect(sportPriceState('Entrada libre')).toBe('free');
    expect(sportPriceState('Gratis')).toBe('free');
  });

  it('reports a published amount as known', () => {
    expect(sportPriceState('Desde 12 €')).toBe('known');
  });

  it('never guesses when the source published nothing', () => {
    expect(sportPriceState(null)).toBe('unknown');
    expect(sportPriceState('   ')).toBe('unknown');
    expect(sportPriceState('TBD')).toBe('unknown');
    expect(sportPriceState('Check website for pricing.')).toBe('unknown');
  });
});

describe('SPORT_CATEGORY_CARDS', () => {
  it('exposes the 8 distinct discipline photo buckets without overlapping categories', () => {
    expect(SPORT_CATEGORY_CARDS).toHaveLength(8);
    const ids = new Set(SPORT_CATEGORY_CARDS.map((c) => c.id));
    const images = new Set(SPORT_CATEGORY_CARDS.map((c) => c.image));
    expect(ids.size).toBe(8);
    expect(images.size).toBe(8);

    const seen = new Set<string>();
    for (const card of SPORT_CATEGORY_CARDS) {
      for (const cat of card.categories) {
        expect(seen.has(cat)).toBe(false);
        seen.add(cat);
      }
    }
  });
});

describe('parseSportTeams', () => {
  it('parses home vs away matchups when real team data exists', () => {
    expect(parseSportTeams('Unicaja vs. Valencia Basket')).toEqual({
      home: 'Unicaja',
      away: 'Valencia Basket',
    });
    expect(parseSportTeams('Málaga CF - FC Barcelona')).toEqual({
      home: 'Málaga CF',
      away: 'FC Barcelona',
    });
  });

  it('returns null when no matchup is provided', () => {
    expect(parseSportTeams(null)).toBeNull();
    expect(parseSportTeams('')).toBeNull();
    expect(parseSportTeams('34º Circuito Provincial de Atletismo')).toBeNull();
  });
});
