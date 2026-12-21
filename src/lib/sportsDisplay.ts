/**
 * Presentation helpers for the Sports experience.
 *
 * Honesty rules:
 * - Category imagery is illustrative and is always labelled as such. It never
 *   pretends to document a real match, athlete, venue or sponsor.
 * - A real, verified poster from the source always wins over the illustration.
 * - Nothing here invents a price, an hour or a location.
 */
import baloncestoImg from '@/assets/sports/baloncesto.jpg';
import futbolImg from '@/assets/sports/futbol.jpg';
import atletismoImg from '@/assets/sports/atletismo.jpg';
import ciclismoImg from '@/assets/sports/ciclismo.jpg';
import motorImg from '@/assets/sports/motor.jpg';
import acuaticosImg from '@/assets/sports/acuaticos.jpg';
import raquetaImg from '@/assets/sports/raqueta.jpg';
import otrosImg from '@/assets/sports/otros.jpg';
import { sanitizeEventImageUrl } from '@/lib/eventImageSource';

/** The limited, reusable illustration set. One image per discipline family. */
export const SPORT_IMAGES = {
  baloncesto: baloncestoImg,
  futbol: futbolImg,
  atletismo: atletismoImg,
  ciclismo: ciclismoImg,
  motor: motorImg,
  acuaticos: acuaticosImg,
  raqueta: raquetaImg,
  otros: otrosImg,
} as const;

export type SportImageKey = keyof typeof SPORT_IMAGES;

export interface SportCategoryCardDef {
  id: SportImageKey;
  labelKey: string;
  fallback: string;
  image: string;
  categories: readonly string[];
}

/** Eight non-overlapping discipline buckets matching the local photo set. */
export const SPORT_CATEGORY_CARDS: readonly SportCategoryCardDef[] = [
  {
    id: 'futbol',
    labelKey: 'sportsHome.cat.futbol',
    fallback: 'Fútbol',
    image: futbolImg,
    categories: ['futbol', 'football', 'futsal'],
  },
  {
    id: 'baloncesto',
    labelKey: 'sportsHome.cat.baloncesto',
    fallback: 'Baloncesto',
    image: baloncestoImg,
    categories: ['baloncesto', 'basket'],
  },
  {
    id: 'acuaticos',
    labelKey: 'sportsHome.cat.acuaticos',
    fallback: 'Acuáticos',
    image: acuaticosImg,
    categories: ['acuaticos', 'natacion', 'vela', 'piraguismo', 'surf', 'waterpolo'],
  },
  {
    id: 'atletismo',
    labelKey: 'sportsHome.cat.atletismo',
    fallback: 'Atletismo',
    image: atletismoImg,
    categories: ['atletismo', 'running', 'trail', 'maraton', 'triatlon'],
  },
  {
    id: 'ciclismo',
    labelKey: 'sportsHome.cat.ciclismo',
    fallback: 'Ciclismo',
    image: ciclismoImg,
    categories: ['ciclismo', 'btt'],
  },
  {
    id: 'motor',
    labelKey: 'sportsHome.cat.motor',
    fallback: 'Motor',
    image: motorImg,
    categories: ['motor', 'motociclismo', 'automovilismo'],
  },
  {
    id: 'raqueta',
    labelKey: 'sportsHome.cat.raqueta',
    fallback: 'Raqueta',
    image: raquetaImg,
    categories: ['padel', 'tenis', 'badminton', 'squash', 'tenis_mesa'],
  },
  {
    id: 'otros',
    labelKey: 'sportsHome.cat.otros',
    fallback: 'Otros deportes',
    image: otrosImg,
    categories: ['otros', 'balonmano', 'voleibol', 'rugby', 'senderismo', 'fitness', 'artes_marciales'],
  },
] as const;

/** Parse "Local vs Visitante" / "Local - Visitante" only when real team data is provided. */
export function parseSportTeams(teams?: string | null): { home: string; away: string } | null {
  const clean = (teams ?? '').trim();
  if (!clean) return null;
  const match = clean.match(/^(.+?)\s+(?:vs\.?|v\.?|-|–|—)\s+(.+)$/i);
  if (!match) return null;
  const home = match[1]?.trim();
  const away = match[2]?.trim();
  if (!home || !away || home.length < 2 || away.length < 2) return null;
  return { home, away };
}

const FAMILY_BY_CATEGORY: Record<string, SportImageKey> = {
  baloncesto: 'baloncesto',
  basket: 'baloncesto',
  futbol: 'futbol',
  football: 'futbol',
  futsal: 'futbol',
  balonmano: 'otros',
  voleibol: 'otros',
  rugby: 'otros',
  atletismo: 'atletismo',
  running: 'atletismo',
  trail: 'atletismo',
  maraton: 'atletismo',
  triatlon: 'atletismo',
  ciclismo: 'ciclismo',
  btt: 'ciclismo',
  motor: 'motor',
  motociclismo: 'motor',
  automovilismo: 'motor',
  natacion: 'acuaticos',
  acuaticos: 'acuaticos',
  vela: 'acuaticos',
  piraguismo: 'acuaticos',
  surf: 'acuaticos',
  waterpolo: 'acuaticos',
  tenis: 'raqueta',
  padel: 'raqueta',
  badminton: 'raqueta',
  squash: 'raqueta',
  tenis_mesa: 'raqueta',
};

const normalize = (value: string): string =>
  value
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9_]+/g, '_');

/** The illustration family for a stored `sport_category`. */
export function sportImageKey(sport?: string | null): SportImageKey {
  if (!sport) return 'otros';
  return FAMILY_BY_CATEGORY[normalize(sport)] ?? 'otros';
}

export function sportImage(sport?: string | null): string {
  return SPORT_IMAGES[sportImageKey(sport)];
}

export interface SportCardImage {
  src: string;
  /** True when the picture is the illustration, not the event's own poster. */
  illustrative: boolean;
}

/** Minimum pixel dimensions and aspect bounds so 16:9 sports cards never upscale blurry thumbnails. */
export const MIN_SPORT_IMAGE_WIDTH = 600;
export const MIN_SPORT_IMAGE_HEIGHT = 330;
const MIN_SPORT_IMAGE_ASPECT = 0.65;
const MAX_SPORT_IMAGE_ASPECT = 3.0;

const LOW_RES_SPORT_PATH_FRAGMENTS = [
  '/documentos/televisiones/',
  '/documentos/logos_clubes/',
  '/documentos/logos_equipos/',
  '/documentos/logos_competiciones/',
  '/logotipo-equipo',
  '/small/',
];

export function isLowResSportUrl(rawUrl: string): boolean {
  let url: URL;
  try {
    url = new URL(rawUrl);
  } catch {
    return false;
  }
  const path = url.pathname.toLowerCase();
  if (LOW_RES_SPORT_PATH_FRAGMENTS.some((fragment) => path.includes(fragment))) {
    return true;
  }
  if (path.includes('/_next/image')) {
    const width = Number(url.searchParams.get('w'));
    if (Number.isFinite(width) && width > 0 && width < MIN_SPORT_IMAGE_WIDTH) {
      return true;
    }
  }
  return false;
}

/** Runtime check after an external image decodes: rejects small icons, crests and extreme strips. */
export function isHighQualitySportImage(naturalWidth: number, naturalHeight: number): boolean {
  if (naturalWidth < MIN_SPORT_IMAGE_WIDTH || naturalHeight < MIN_SPORT_IMAGE_HEIGHT) {
    return false;
  }
  const aspect = naturalWidth / naturalHeight;
  return aspect >= MIN_SPORT_IMAGE_ASPECT && aspect <= MAX_SPORT_IMAGE_ASPECT;
}

/**
 * The picture for a sports card: the source's verified poster when there is a
 * usable one, otherwise the discipline illustration flagged as such.
 */
export function resolveSportImage(
  imageUrl: string | null | undefined,
  sport: string | null | undefined,
): SportCardImage {
  const real = sanitizeEventImageUrl(imageUrl);
  if (real && !isLowResSportUrl(real)) return { src: real, illustrative: false };
  return { src: sportImage(sport), illustrative: true };
}

export type SportItemKind = 'match' | 'tournament' | 'activity';

const TOURNAMENT_RE = /\b(liga|torneo|campeonato|supercopa|copa|circuito|open|trofeo|championship|league|masters)\b/i;
const MATCH_RE = /(\s-\s|\svs\.?\s|\sv\s)/i;

/** What kind of thing this is, so matches, competitions and activities never blur. */
export function sportItemKind(input: {
  title?: string | null;
  teams?: string | null;
  competition?: string | null;
}): SportItemKind {
  const teams = (input.teams ?? '').trim();
  const title = (input.title ?? '').trim();
  if (teams && MATCH_RE.test(teams)) return 'match';
  if (MATCH_RE.test(title)) return 'match';
  if (TOURNAMENT_RE.test(`${title} ${input.competition ?? ''}`)) return 'tournament';
  return 'activity';
}

/**
 * Price line. Only "Gratis" when the source says so, only an amount when the
 * source published one; otherwise the absence is stated, never guessed.
 */
export type PriceState = 'free' | 'known' | 'unknown';

export function sportPriceState(priceInfo?: string | null): PriceState {
  const value = (priceInfo ?? '').trim();
  if (!value) return 'unknown';
  if (
    /^[-–—\s]+$/.test(value) ||
    /^(tbd|tba|n\/a|unknown|por confirmar|consultar|check website|see website|movistar|dazn|laliga\s*tv|gol\s*play|teledeporte)/i.test(value)
  ) {
    return 'unknown';
  }
  if (/\b(gratis|free|libre|gratuit\w*|sin coste|entrada libre|0\s*€)\b/i.test(value)) return 'free';
  return 'known';
}

/** «Recinto · Municipio», sin repetir cuando la fuente pone el municipio como recinto. */
export function sportsPlaceLabel(venue?: string | null, city?: string | null): string {
  const parts = [venue, city].map((p) => (p ?? '').trim()).filter(Boolean);
  if (parts.length === 2 && parts[0].localeCompare(parts[1], 'es', { sensitivity: 'base' }) === 0) return parts[0];
  return parts.join(' · ');
}
