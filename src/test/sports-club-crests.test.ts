import { describe, it, expect } from 'vitest';
import { resolveClubCrest, resolveSportsMatchupCrests } from '@/lib/sportsClubCrests';

describe('sportsClubCrests', () => {
  it('resolves verified crests for Málaga local football clubs and LaLiga/RFEF rivals', () => {
    const barca = resolveSportsMatchupCrests('Málaga CF vs FC Barcelona', 'Málaga CF vs FC Barcelona', 'futbol');
    expect(barca?.home.slug).toBe('malaga-cf');
    expect(barca?.away.slug).toBe('fc-barcelona');
    expect(barca?.home.logoUrl).toMatch(/^\/__l5e\/assets-v1\//);

    const antequera = resolveSportsMatchupCrests('Antequera CF vs CE Europa', null, 'futbol');
    expect(antequera?.home.slug).toBe('antequera-cf');
    expect(antequera?.away.slug).toBe('ce-europa');

    const marbella = resolveSportsMatchupCrests('Marbella FC vs Ciudad Lucena', null, 'futbol');
    expect(marbella?.home.slug).toBe('marbella-fc');
    expect(marbella?.away.slug).toBe('ciudad-lucena');

    const derby = resolveSportsMatchupCrests('Juventud de Torremolinos CF vs Antequera', null, 'futbol');
    expect(derby?.home.slug).toBe('juventud-torremolinos');
    expect(derby?.away.slug).toBe('antequera-cf');
  });

  it('uses basketball-specific crests for Unicaja and ACB rivals', () => {
    const madrid = resolveSportsMatchupCrests('Unicaja vs. Real Madrid', 'Unicaja vs Real Madrid', 'baloncesto');
    expect(madrid?.home.slug).toBe('unicaja-baloncesto');
    expect(madrid?.away.slug).toBe('real-madrid-basket');

    const joventut = resolveSportsMatchupCrests('Unicaja vs Asisa Joventut', null, 'baloncesto');
    expect(joventut?.away.slug).toBe('joventut-badalona-dark');

    const breogan = resolveSportsMatchupCrests('Unicaja vs Río Breogán', null, 'baloncesto');
    expect(breogan?.away.slug).toBe('rio-breogan');

    const utena = resolveSportsMatchupCrests('Unicaja vs BC Juventus Utena', null, 'baloncesto');
    expect(utena?.away.slug).toBe('bc-juventus-utena');

    const ardoi = resolveSportsMatchupCrests('Unicaja Mijas vs Osés Construcción', 'Unicaja Mijas vs Osés Construcción', 'baloncesto');
    expect(ardoi?.home.slug).toBe('unicaja-baloncesto');
    expect(ardoi?.away.slug).toBe('oses-construccion-ardoi');

    const maristas = resolveSportsMatchupCrests('Unicaja Mijas vs Sparking Truth Maristas', null, 'baloncesto');
    expect(maristas?.away.slug).toBe('maristas-coruna');
  });

  it('returns null when either club lacks a verified crest so the discipline photo fallback stays active', () => {
    expect(resolveClubCrest('Equipo Inventado FC', 'futbol')).toBeNull();
    expect(
      resolveSportsMatchupCrests('Unicaja vs Club Sin Escudo BC', 'Unicaja vs Club Sin Escudo BC', 'baloncesto'),
    ).toBeNull();
    expect(
      resolveSportsMatchupCrests('Carrera de Navidad de Fuengirola', null, 'atletismo'),
    ).toBeNull();
  });
});