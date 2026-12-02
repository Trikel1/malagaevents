import { formatInTimeZone } from 'date-fns-tz';
import { cleanSportTitle } from './sports';
import { isHighQualitySportImage, isLowResSportUrl } from './sportsDisplay';

const MADRID_TZ = 'Europe/Madrid';

const PREFIX_NOISE =
  /^(?:acb\s+basketball|basketball\s+match|basketball\s+champions\s+league|liga\s+endesa|laliga\s+ea\s+sports|laliga\s+hypermotion|laliga|baloncesto|f[uú]tbol|atletismo|ciclismo|b[aá]dminton)\s*[:\-–—]\s*/i;

const TRAILING_ROUND_OR_LEAGUE =
  /\s*(?:[-–—]\s*(?:j\.?\s*\d+|jornada\s*\d+|liga\s+endesa.*|laliga.*|basketball\s+champions\s+league.*|home|away)|[\(\[]\s*(?:j\.?\s*\d+|jornada\s*\d+|\d+(?:st|nd|rd|th)?\s*round|\d+|home|away|local|visitante|liga\s+endesa[^)\]]*|basketball\s+champions\s+league[^)\]]*)\s*[\)\]])\s*$/i;

const CLUB_ABBR_TOKENS =
  /\b(?:UNI|VBC|BUR|JOV|BAR|ILE|UCM|COR|MBA|BKN|RMA|BIL|BRE|GIR|OBR|MAL)\b/g;

const PLACEHOLDER_VENUES = new Set([
  '', 'malaga', 'acb unicaja', 'unicaja tickets', 'unicaja home', 'unicaja home court',
  'unicaja arena', 'unicaja stadium', 'home arena of unicaja',
  'unicaja baloncesto calendario', 'laliga malaga cf', 'malaga cf',
  'malaga cf home stadium', 'diputacion malaga deportes', 'estadio unicaja',
  'not specified', 'n a', 'na', 'unknown', 'tbd', 'por confirmar',
]);

const GENERIC_TITLE_RE =
  /^(?:basketball\s+match(?:\s+j\.?\s*\d+)?|liga\s+endesa(?:\s+j\.?\s*\d+)?|laliga(?:\s+ea\s+sports|\s+hypermotion)?|1a?\s+fase|primera\s+fase|partido\s+de\s+(?:baloncesto|futbol)|evento\s+deportivo|sin\s+titulo)$/i;

const MATCHUP_SEP_RE = /\s+(?:vs\.?|v\.?|contra|at|-|–|—)\s+/i;

const NON_MATCH_TEAMS_RE =
  /^(?:n\/?a|individual|atletas\b|clubes\b|ciclistas\b|jugadores\b|participantes\b|todos\b|abierto\b|varios\b)/i;

export function normalizeSportsKeyText(input: string | null | undefined): string {
  if (!input) return '';
  return input
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Strip scraper prefixes, 3-letter ACB/LaLiga codes, round suffixes, and HOME/AWAY tags. */
export function stripSportsTitleNoise(raw: string | null | undefined): string {
  if (!raw) return '';
  let t = cleanSportTitle(raw)
    .replace(/\b(?:HOME|AWAY)\b/g, ' ')
    .replace(CLUB_ABBR_TOKENS, ' ');

  // Strip repeated prefixes/suffixes (e.g. "ACB Basketball: Unicaja vs Valencia (J. 10)")
  for (let i = 0; i < 3; i++) {
    const next = t
      .replace(PREFIX_NOISE, '')
      .replace(TRAILING_ROUND_OR_LEAGUE, '')
      .replace(/\s*\(\s*\)\s*/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
    if (next === t) break;
    t = next;
  }
  return t.replace(/^[-–—:]+\s*/, '').replace(/\s*[-–—:]+$/, '').trim();
}

export function isGenericSportsTitle(title: string | null | undefined): boolean {
  const norm = normalizeSportsKeyText(stripSportsTitleNoise(title));
  if (!norm || norm.length < 3) return true;
  return GENERIC_TITLE_RE.test(norm);
}

export function isRealMatchupText(text: string | null | undefined): boolean {
  if (!text) return false;
  const cleaned = stripSportsTitleNoise(text);
  if (!cleaned || NON_MATCH_TEAMS_RE.test(cleaned)) return false;
  const parts = cleaned.split(MATCHUP_SEP_RE).map((p) => p.trim()).filter(Boolean);
  return parts.length === 2 && parts[0].length >= 2 && parts[1].length >= 2;
}

/** Pick a clean display title: prefer `title`, only using `teams` when `title` is generic and `teams` is a real matchup. */
export function resolveSportDisplayTitle(
  title: string | null | undefined,
  teams?: string | null,
): string {
  const cleanTitle = stripSportsTitleNoise(title);
  if (cleanTitle && !isGenericSportsTitle(cleanTitle)) return cleanTitle;
  if (isRealMatchupText(teams)) return stripSportsTitleNoise(teams);
  return cleanSportTitle(title) || title?.trim() || '';
}

export interface DedupeSportsCandidate {
  id?: string;
  title: string | null;
  teams?: string | null;
  sport_category?: string | null;
  sport?: string | null;
  competition?: string | null;
  start_datetime?: string | null;
  start_at?: string | null;
  start_date?: string | null;
  venue_name?: string | null;
  venue?: string | null;
  city?: string | null;
  address?: string | null;
  tickets_url?: string | null;
  ticketsUrl?: string | null;
  image_url?: string | null;
  imageUrl?: string | null;
  price_info?: string | null;
  updated_at?: string | null;
}

function madridDayKey(row: DedupeSportsCandidate): string {
  if (row.start_date && /^\d{4}-\d{2}-\d{2}$/.test(row.start_date)) return row.start_date;
  const iso = row.start_datetime ?? row.start_at;
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso.slice(0, 10);
  return formatInTimeZone(d, MADRID_TZ, 'yyyy-MM-dd');
}

function detectSingleMatchClub(
  sportNorm: string,
  titleNorm: string,
  teamsNorm: string,
): string | null {
  const blob = `${titleNorm} ${teamsNorm}`.trim();
  if (sportNorm === 'baloncesto' || sportNorm === 'basketball') {
    if (/\bunicaja mijas\b/.test(blob)) return 'unicaja-mijas';
    if (/\bunicaja\b/.test(blob)) return 'unicaja';
  }
  if (sportNorm === 'futbol' || sportNorm === 'football') {
    if (/\bmalaga\b/.test(blob)) return 'malaga-cf';
  }
  return null;
}

/**
 * Canonical deduplication key for a sports event.
 * Independent of venue wording, source domain, kickoff-time jitter, and query params.
 */
export function canonicalSportsEventKey(row: DedupeSportsCandidate): string {
  const day = madridDayKey(row);
  const sportNorm = normalizeSportsKeyText(row.sport_category ?? row.sport);
  const display = resolveSportDisplayTitle(row.title, row.teams);
  const titleNorm = normalizeSportsKeyText(display);
  const teamsNorm = normalizeSportsKeyText(stripSportsTitleNoise(row.teams));

  // Major pro clubs only play one home fixture per calendar day, so sponsor/name
  // variants ("Asisa Joventut" vs "Joventut Badalona") collapse to the same match.
  const club = detectSingleMatchClub(sportNorm, titleNorm, teamsNorm);
  if (club && day) {
    const sportBucket = sportNorm === 'basketball' ? 'baloncesto' : sportNorm === 'football' ? 'futbol' : sportNorm;
    return `club:${club}|${sportBucket}|${day}`;
  }

  // Strip trailing parenthetical city/round info and leading edition ordinals ("28º", "34º")
  // so AI typos like "34º circuito provincial de ciclismo" merge with "28º circuito provincial de ciclismo".
  const withoutParenCity = display.replace(/\s*\([^)]*\)\s*$/, '').trim();
  const coreTitle = normalizeSportsKeyText(withoutParenCity)
    .replace(/^\d+[oaºª°]?\s+/, '')
    .replace(/\s+(?:vs|v|contra|at)\s+/g, ' vs ')
    .trim();

  return `event:${coreTitle || titleNorm}|${day}`;
}

function isDefaultOrMidnightTime(iso: string | null | undefined): boolean {
  if (!iso) return true;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return true;
  const hhmm = formatInTimeZone(d, MADRID_TZ, 'HH:mm');
  return hhmm === '00:00' || hhmm === '12:00' || hhmm === '01:00' || hhmm === '02:00';
}

function scoreSportsCandidate(row: DedupeSportsCandidate): number {
  let score = 0;
  const venueNorm = normalizeSportsKeyText(row.venue_name ?? row.venue);
  if (venueNorm && !PLACEHOLDER_VENUES.has(venueNorm)) score += 40;

  const iso = row.start_datetime ?? row.start_at;
  if (iso && !isDefaultOrMidnightTime(iso)) score += 25;

  const tickets = row.tickets_url ?? row.ticketsUrl;
  if (tickets) score += 20;

  const img = row.image_url ?? row.imageUrl;
  if (img && !isLowResSportUrl(img)) score += 15;

  const rawTitle = (row.title ?? '').trim();
  const clean = stripSportsTitleNoise(rawTitle);
  if (clean && !isGenericSportsTitle(clean)) {
    score += 10;
    if (rawTitle === clean) score += 8;
    if (/[A-ZÁÉÍÓÚÑ]/.test(rawTitle.slice(1))) score += 4; // Proper title case vs all-lowercase
  }
  if (row.competition) score += 8;
  if (row.address) score += 8;
  if (row.price_info) score += 4;
  return score;
}

/**
 * Collapse duplicate sports rows into one canonical record per real-world event,
 * keeping the highest-quality row and enriching missing links/images from siblings.
 */
export function dedupeSportsEvents<T extends DedupeSportsCandidate>(rows: readonly T[]): T[] {
  const groups = new Map<string, T[]>();
  const order: string[] = [];

  for (const row of rows) {
    const display = resolveSportDisplayTitle(row.title, row.teams);
    if (!display || isGenericSportsTitle(display)) continue;
    const key = canonicalSportsEventKey(row);
    let list = groups.get(key);
    if (!list) {
      list = [];
      groups.set(key, list);
      order.push(key);
    }
    list.push(row);
  }

  const out: T[] = [];
  for (const key of order) {
    const list = groups.get(key)!;
    const sorted = [...list].sort((a, b) => {
      const diff = scoreSportsCandidate(b) - scoreSportsCandidate(a);
      if (diff !== 0) return diff;
      const updA = a.updated_at ?? '';
      const updB = b.updated_at ?? '';
      if (updA !== updB) return updB.localeCompare(updA);
      return (a.id ?? '').localeCompare(b.id ?? '');
    });

    const best = { ...sorted[0] };
    for (let i = 1; i < sorted.length; i++) {
      const sib = sorted[i];
      if (!best.tickets_url && sib.tickets_url) best.tickets_url = sib.tickets_url;
      if (!best.ticketsUrl && sib.ticketsUrl) best.ticketsUrl = sib.ticketsUrl;
      if ((!best.image_url || isLowResSportUrl(best.image_url)) && sib.image_url && !isLowResSportUrl(sib.image_url)) {
        best.image_url = sib.image_url;
      }
      if ((!best.imageUrl || isLowResSportUrl(best.imageUrl)) && sib.imageUrl && !isLowResSportUrl(sib.imageUrl)) {
        best.imageUrl = sib.imageUrl;
      }
      if (!best.competition && sib.competition) best.competition = sib.competition;
      if (!best.address && sib.address) best.address = sib.address;
      if (!best.price_info && sib.price_info) best.price_info = sib.price_info;
    }
    out.push(best);
  }

  return out;
}

export { isHighQualitySportImage };