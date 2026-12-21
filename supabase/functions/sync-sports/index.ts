/**
 * sync-sports Edge Function
 * Scrapes sports event data from approved sources using Jina Reader + AI extraction (primary)
 * with Firecrawl v1/scrape as fallback, and upserts into sports_events table.
 *
 * Security:
 * - x-sync-key header required (validated against SYNC_SPORTS_KEY secret)
 * - Hard domain allowlist
 * - All DB writes via SERVICE_ROLE (bypasses RLS)
 */

import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.1";
import {
  parseVerveClubScheduleHtml,
  VERVE_MALAGA_CLUBS,
} from "../_shared/sports-sync/verveFootball.ts";
import {
  chunkArray,
  hasSportsRowChanged,
} from "../_shared/sports-sync/upsert.ts";

// ============================================================================
// CONSTANTS
// ============================================================================

const CORS_HEADERS: Record<string, string> = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-sync-key",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const ALLOWED_DOMAINS = new Set([
  "malagacf.com",
  "unicajabaloncesto.com",
  "ironman.com",
  "koobin.com",
  "entradas.com",
  "maratonmalaga.com",
  "zurichmaratonmalaga.es",
  "mundodeportivo.com",
  "sportmaniacs.com",
  "rfef.es",
  "besoccer.com",
  "rfaf.es",
  "rfebm.com",
  "atletismomalaga.com",
  "triatlondemalaga.com",
  "fam.es",
  "juntadeandalucia.es",
  // Phase 3 additions
  "imd.malaga.eu",
  "malaga.eu",
  "malaga.es",
  "runedia.com",
  // Phase 3.1 additions (approved sports sources)
  "laliga.com",
  "acb.com",
  // Local Málaga football clubs & robots-allowed public team schedules
  "vervesports.es",
  "marbellafc.es",
  "antequeraclubdefutbol.com",
  "jtorremolinoscf.com",
]);

const COOLDOWN_MINUTES = 15;

const SPORT_EVENT_SCHEMA = {
  type: "object",
  properties: {
    events: {
      type: "array",
      items: {
        type: "object",
        properties: {
          title: { type: "string" },
          date: { type: "string", description: "ISO 8601 or dd/mm/yyyy" },
          time: { type: "string", description: "HH:MM format" },
          end_time: { type: "string" },
          venue: { type: "string" },
          city: { type: "string" },
          teams: { type: "string" },
          competition: { type: "string" },
          sport: { type: "string" },
          tickets_url: { type: "string" },
          image_url: { type: "string" },
          price_info: { type: "string" },
        },
        required: ["title", "date"],
      },
    },
  },
  required: ["events"],
};

// Source-specific extraction prompts
const SOURCE_PROMPTS: Record<string, string> = {
  malagacf:
    "Extract all upcoming football matches for Málaga CF from the calendar/schedule page. Include match title, date (YYYY-MM-DD format), time (HH:MM), opponent, competition name (e.g. LaLiga, Copa del Rey), venue, and ticket URL if available. Only include future matches.",
  unicaja:
    "Extract all upcoming basketball games for Unicaja Baloncesto from the calendar page. Include game title, date (YYYY-MM-DD), time (HH:MM), opponent teams, competition/league name (e.g. Liga Endesa, EuroCup), venue, and ticket URL. For HOME games at Martín Carpena / Palacio de Deportes, set venue to 'Palacio de Deportes Martín Carpena' and city to 'Málaga'. For AWAY games, use the actual away venue and city.",
  "unicaja-tickets":
    "Extract all upcoming Unicaja basketball match tickets available for sale. Include match title, date (YYYY-MM-DD), time (HH:MM), opponent, price info, buy URL. Indicate if it's a HOME or AWAY game.",
  "acb-unicaja":
    "Extract upcoming ACB basketball matches for Unicaja (club ID 14). Include match title, date (YYYY-MM-DD), time (HH:MM), teams, competition, venue, city.",
  "laliga-malaga":
    "Extract upcoming LaLiga football matches for Málaga CF. Include match title, date (YYYY-MM-DD), time (HH:MM), teams, competition, venue, city. Indicate HOME vs AWAY.",
  ironman:
    "Extract upcoming triathlon and endurance events in Málaga or Andalucía. Include event title, date (YYYY-MM-DD), venue, city, registration URL.",
  "malagacf-koobin":
    "Extract all upcoming Malaga CF football match tickets available for sale. Include match title, date (YYYY-MM-DD), time (HH:MM), opponent, price info, buy URL.",
  "entradas-com":
    "Extract upcoming sports events in Malaga province. Include title, date (YYYY-MM-DD), time, venue, sport type, teams, ticket URL, price.",
  "maraton-malaga":
    "Extract upcoming marathon and running events in Malaga. Include event title, date (YYYY-MM-DD), time, start location, registration URL, distance.",
  "zurich-maraton":
    "Extract upcoming Zurich Marathon Malaga race details. Include event title, date (YYYY-MM-DD), time, start location, distances, registration URL.",
  runedia:
    "Extract all upcoming running races and trail events listed for Málaga province. Include race title, date (YYYY-MM-DD), location/city, distance, registration URL. List ALL events visible on the page.",
  sportmaniacs:
    "Extract all upcoming sports events listed for Málaga province. Include event title, date (YYYY-MM-DD), location/city, sport type, registration URL. List every event visible.",
  "besoccer-malaga":
    "Extract upcoming Málaga CF football matches from the calendar. Include match title, date (YYYY-MM-DD), time (HH:MM), teams, competition, venue. Indicate if HOME or AWAY.",
  rfaf:
    "Extract upcoming football matches and events in Málaga province. Include title, date (YYYY-MM-DD), time, teams, competition, venue, city.",
  "rfaf-malaga":
    "Extract upcoming football matches in Málaga province from the federation calendar. Include title, date (YYYY-MM-DD), time (HH:MM), teams, competition, venue, city.",
  rfebm:
    "Extract upcoming handball matches in Málaga. Include title, date (YYYY-MM-DD), time, teams, competition, venue.",
  atletismo:
    "Extract upcoming running races and athletics events in Málaga province. Include event title, date (YYYY-MM-DD), time, venue/location, city, registration URL.",
  "atletismo-malaga":
    "Extract all upcoming athletics events and races from the Málaga athletics calendar. Include event title, date (YYYY-MM-DD), time, venue/location, city, distance, registration URL. List ALL visible events.",
  triatlon:
    "Extract upcoming triathlon events in Málaga. Include title, date (YYYY-MM-DD), time, venue, city, registration URL.",
  "triatlon-malaga":
    "Extract all upcoming triathlon events from the Málaga triathlon calendar. Include title, date (YYYY-MM-DD), time, venue, city, registration URL.",
  fam:
    "Extract upcoming athletics events and competitions in Málaga from the Andalusian Athletics Federation. Include title, date (YYYY-MM-DD), time, venue, city.",
  "fam-atletismo":
    "Extract all upcoming athletics competitions and events from the FAM calendar. Include event title, date (YYYY-MM-DD), time, venue, city, and registration URL if available. List ALL visible events.",
  junta:
    "Extract upcoming sports events in Málaga province from Junta de Andalucía. Include title, date (YYYY-MM-DD), time, venue, city, sport type.",
  "imd-malaga":
    "Extract all upcoming sports activities, competitions, and events from the IMD Málaga (Instituto Municipal de Deportes) page. Include title, date (YYYY-MM-DD), time, venue, city, sport type, registration URL. List ALL visible activities.",
  "koobin-deportes":
    "Extract all upcoming sports events and ticket listings for Málaga. Include event title, date (YYYY-MM-DD), time, venue, sport type, teams, ticket URL, price.",
  "diputacion-deportes":
    "Extract all upcoming sports events from Diputación de Málaga. Include event title, date (YYYY-MM-DD), time, venue, city, sport type.",
  "datosabiertos-deportes":
    "Extract all upcoming sports events from Málaga open data. Include event title, date (YYYY-MM-DD), time, venue, city, sport type.",
};

const DEFAULT_PROMPT =
  "Extract all upcoming sports events. Include title, date, time, venue, city, teams, competition, sport type, and ticket/registration URL if available.";

/**
 * Extra URLs per source for exhaustive ingestion (paginations, monthly calendars).
 * All URLs MUST live under the same registrable domain (validated via isDomainAllowed).
 */
const SOURCE_EXTRA_URLS: Record<string, string[]> = {
  runedia: [
    "https://runedia.mundodeportivo.com/carreras/malaga/?page=2",
    "https://runedia.mundodeportivo.com/carreras/malaga/?page=3",
  ],
  sportmaniacs: [
    "https://www.sportmaniacs.com/es/events?province=malaga&page=2",
    "https://www.sportmaniacs.com/es/events?province=malaga&page=3",
  ],
  "imd-malaga": [
    "https://imd.malaga.eu/es/actividades-deportivas/?page=2",
  ],
  "diputacion-deportes": [
    "https://www.malaga.es/deportes/agenda/",
  ],
  "koobin-deportes": [
    "https://www.koobin.com/deportes/malaga?page=2",
  ],
  "fam-atletismo": [
    "https://www.fam.es/calendario-de-pruebas/?provincia=malaga",
  ],
};

// ============================================================================
// MÁLAGA PROVINCE MUNICIPALITIES (complete whitelist, normalized)
// ============================================================================

const MALAGA_PROVINCE_MUNICIPALITIES: Set<string> = new Set([
  "malaga", "marbella", "mijas", "fuengirola", "torremolinos", "benalmadena",
  "estepona", "velez-malaga", "velez malaga", "rincon de la victoria",
  "antequera", "ronda", "alhaurin de la torre", "alhaurin el grande",
  "coin", "cartama", "nerja", "torre del mar", "torrox", "alora",
  "archidona", "campillos", "manilva", "casares", "ojen", "benahavis",
  "istan", "tolox", "yunquera", "el burgo", "ardales", "carratraca",
  "teba", "cuevas de san marcos", "villanueva de algaidas",
  "villanueva del rosario", "villanueva del trabuco", "villanueva de tapia",
  "alameda", "humilladero", "mollina", "fuente de piedra",
  "sierra de yeguas", "cuevas bajas", "algarrobo", "sayalonga",
  "canillas de aceituno", "canillas de albaida", "sedella", "salares",
  "archez", "competa", "frigiliana", "cortes de la frontera",
  "benaojan", "montejaque", "jimera de libar", "atajate", "benadalid",
  "benalauría", "benalauria", "gaucin", "algatocin", "jubrique",
  "genalguacil", "parauta", "igualeja", "pujerra", "juzcar",
  "farajan", "alpandeire", "cartajima", "arriate", "cuevas del becerro",
  "el gastor", "setenil de las bodegas",
  "colmenar", "comares", "cutar", "el borge", "benamargosa",
  "benamocarra", "iznate", "macharaviaya", "moclinejo",
  "almogía", "almogia", "casabermeja", "villanueva de la concepcion",
  "villanueva de la concepción",
  "pizarra", "alozaina", "guaro", "monda", "el chorro",
  "valle de abdalajis", "bobadilla",
  "cañete la real", "canete la real", "almargen", "cañete", "canete",
  "periana", "riogordo", "alfarnate", "alfarnatejo",
  "totalán", "totalan", "olias",
  "churriana", "guadalhorce", "teatinos", "campanillas",
  "puerto de la torre", "el palo", "pedregalejo", "huelin",
  "la malagueta", "la rosaleda",
  "torremolinos", "arroyo de la miel",
  "san pedro de alcantara", "san pedro alcantara", "nueva andalucia",
  "puerto banus", "las lagunas", "la cala de mijas", "cala de mijas",
  "calahonda", "riviera del sol", "la cala del moral",
  "benagalbon", "chilches", "benajarafe", "almayate", "cajiz",
  "lake district of malaga", "el torcal",
  "manilva", "sabinillas", "san luis de sabinillas",
  "cancelada", "bahia de casares",
  "cártama", "estacion de cartama",
  "pechina",
  // Major venue/area tokens
  "costa del sol", "axarquia", "axarquía", "serranía de ronda", "serrania de ronda",
  "guadalteba", "nororma", "valle del guadalhorce", "antequera",
]);

// Sources whose events are guaranteed Málaga-local
const LOCAL_ONLY_SOURCES = new Set([
  "maraton-malaga", "zurich-maraton", "atletismo", "triatlon",
  "atletismo-malaga", "triatlon-malaga", "imd-malaga", "diputacion-deportes",
]);

// Home venue tokens for team-based sources (only keep home matches)
const HOME_VENUE_RULES: Record<string, Set<string>> = {
  malagacf: new Set(["la rosaleda", "rosaleda", "estadio la rosaleda"]),
  "malagacf-koobin": new Set(["la rosaleda", "rosaleda", "estadio la rosaleda"]),
  "besoccer-malaga": new Set(["la rosaleda", "rosaleda", "estadio la rosaleda"]),
  "laliga-malaga": new Set(["la rosaleda", "rosaleda", "estadio la rosaleda"]),
  unicaja: new Set([
    "martin carpena", "martín carpena", "palacio de deportes",
    "j.m. martin carpena", "carpena", "palacio de los deportes",
    "palacio deportes martin carpena", "unicaja arena",
  ]),
  "unicaja-tickets": new Set([
    "martin carpena", "martín carpena", "palacio de deportes",
    "carpena", "palacio de los deportes", "unicaja arena",
  ]),
  "acb-unicaja": new Set([
    "martin carpena", "martín carpena", "palacio de deportes",
    "carpena", "palacio de los deportes", "unicaja arena",
  ]),
  marbellafc: new Set([
    "banus football center", "banús football center", "dama de noche",
    "antonio lorenzo cuevas", "marbella football center",
  ]),
  antequeracf: new Set([
    "estadio el mauli", "estadio el maulí", "el mauli", "el maulí",
  ]),
  "juventud-torremolinos": new Set([
    "estadio municipal el pozuelo", "estadio el pozuelo", "el pozuelo",
  ]),
};

const TEAM_SCHEDULE_SOURCES = new Set([
  "malagacf", "malagacf-koobin", "besoccer-malaga", "laliga-malaga",
  "marbellafc", "antequeracf", "juventud-torremolinos",
  "unicaja", "unicaja-tickets", "acb-unicaja", "unicaja-baloncesto",
]);

const LOCAL_CLUB_TOKENS = [
  "malaga cf", "malaga club de futbol", "unicaja baloncesto", "unicaja mijas", "unicaja",
  "rincon fertilidad", "costa del sol malaga", "marbella fc",
  "antequera cf", "juventud torremolinos", "juventud de torremolinos", "cd estepona", "atletico malagueno",
  "malaga cf femenino",
];

const PREFIX_NOISE_RE =
  /^(?:acb\s+basketball|basketball\s+match|basketball\s+champions\s+league|liga\s+endesa|laliga\s+ea\s+sports|laliga\s+hypermotion|laliga|baloncesto|f[uú]tbol|atletismo|ciclismo|b[aá]dminton)\s*[:\-–—]\s*/i;

const TRAILING_ROUND_RE =
  /\s*(?:[-–—]\s*(?:j\.?\s*\d+|jornada\s*\d+|liga\s+endesa.*|laliga.*|basketball\s+champions\s+league.*|home|away)|[\(\[]\s*(?:j\.?\s*\d+|jornada\s*\d+|\d+(?:st|nd|rd|th)?\s*round|\d+|home|away|local|visitante|liga\s+endesa[^)\]]*|basketball\s+champions\s+league[^)\]]*)\s*[\)\]])\s*$/i;

const CLUB_ABBR_RE =
  /\b(?:UNI|VBC|BUR|JOV|BAR|ILE|UCM|COR|MBA|BKN|RMA|BIL|BRE|GIR|OBR|MAL)\b/g;

const GENERIC_TITLE_RE =
  /^(?:basketball\s+match(?:\s+j\.?\s*\d+)?|liga\s+endesa(?:\s+j\.?\s*\d+)?|laliga(?:\s+ea\s+sports|\s+hypermotion)?|1a?\s+fase|primera\s+fase|partido\s+de\s+(?:baloncesto|futbol)|evento\s+deportivo|sin\s+titulo)$/i;

const NON_MATCH_TEAMS_RE =
  /^(?:n\/?a|individual|atletas\b|clubes\b|ciclistas\b|jugadores\b|participantes\b|todos\b|abierto\b|varios\b)/i;

// ============================================================================
// HELPERS
// ============================================================================

function normalizeText(text: string): string {
  if (!text) return "";
  return text
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9\s]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

function isDomainAllowed(url: string): boolean {
  try {
    const hostname = new URL(url).hostname.toLowerCase();
    for (const domain of ALLOWED_DOMAINS) {
      if (hostname === domain || hostname.endsWith("." + domain)) return true;
    }
    return false;
  } catch {
    return false;
  }
}

function getSourcePrompt(slug: string): string {
  return SOURCE_PROMPTS[slug] || DEFAULT_PROMPT;
}

function isAwayMatch(title: string, teams: string, venue: string): boolean {
  const nVenue = normalizeText(venue);
  if (/\b(plays away|does not play at home|away game|visitante|fuera de casa)\b/.test(nVenue)) {
    return true;
  }
  const candidates = [teams, title].filter(Boolean);
  for (const raw of candidates) {
    const sides = raw.split(/\s+(?:-|–|—|vs\.?|contra)\s+/i);
    if (sides.length < 2) continue;
    const home = normalizeText(sides[0]);
    const away = normalizeText(sides.slice(1).join(" "));
    const hasLocal = (s: string) => LOCAL_CLUB_TOKENS.some((t) => new RegExp(`(^| )${t}( |$)`).test(s));
    if (hasLocal(away) && !hasLocal(home)) return true;
  }
  return false;
}

function stripTitleNoise(raw: string): string {
  let t = cleanSportTitle(raw)
    .replace(/\b(?:HOME|AWAY)\b/g, " ")
    .replace(CLUB_ABBR_RE, " ");
  for (let i = 0; i < 3; i++) {
    const next = t
      .replace(PREFIX_NOISE_RE, "")
      .replace(TRAILING_ROUND_RE, "")
      .replace(/\s*\(\s*\)\s*/g, " ")
      .replace(/\s+/g, " ")
      .trim();
    if (next === t) break;
    t = next;
  }
  return t.replace(/^[-–—:]+\s*/, "").replace(/\s*[-–—:]+$/, "").trim();
}

function isGenericTitle(title: string): boolean {
  const norm = normalizeText(stripTitleNoise(title));
  if (!norm || norm.length < 3) return true;
  return GENERIC_TITLE_RE.test(norm);
}

function sanitizeTeamsValue(raw: string | null | undefined): string | null {
  const cleaned = stripTitleNoise(sanitizeText(raw));
  if (!cleaned || NON_MATCH_TEAMS_RE.test(cleaned)) return null;
  const parts = cleaned.split(/\s+(?:vs\.?|v\.?|contra|-|–|—)\s+/i).filter((p) => p.trim().length >= 2);
  return parts.length === 2 ? cleaned : null;
}

function canonicalizeVenueName(venue: string, sportCategory: string, title: string, sourceSlug: string): string {
  const nVenue = normalizeText(venue);
  const nTitle = normalizeText(title);
  if (
    sportCategory === "baloncesto" &&
    (/\b(carpena|palacio de deportes|palacio de los deportes|unicaja arena|unicaja home|unicaja stadium|unicaja tickets|acb unicaja|unicaja baloncesto calendario)\b/.test(nVenue) ||
      (TEAM_SCHEDULE_SOURCES.has(sourceSlug) && nTitle.includes("unicaja") && !nTitle.includes("unicaja mijas") && !nVenue.includes("murcia")))
  ) {
    return "Palacio de Deportes José María Martín Carpena";
  }
  if (
    sportCategory === "futbol" &&
    (/\b(rosaleda|laliga malaga cf|malaga cf home)\b/.test(nVenue) ||
      (TEAM_SCHEDULE_SOURCES.has(sourceSlug) && nTitle.includes("malaga")))
  ) {
    return "Estadio La Rosaleda";
  }
  return venue;
}

function canonicalEventIdentity(
  cleanTitle: string,
  teams: string | null,
  sportCategory: string,
  startDate: string,
): string {
  const titleNorm = normalizeText(cleanTitle);
  const teamsNorm = normalizeText(teams || "");
  const blob = `${titleNorm} ${teamsNorm}`.trim();
  if (sportCategory === "baloncesto") {
    if (/\bunicaja mijas\b/.test(blob)) return `club:unicaja-mijas|baloncesto|${startDate}`;
    if (/\bunicaja\b/.test(blob)) return `club:unicaja|baloncesto|${startDate}`;
  }
  if (sportCategory === "futbol" && /\bmalaga\b/.test(blob)) {
    return `club:malaga-cf|futbol|${startDate}`;
  }
  const withoutParen = cleanTitle.replace(/\s*\([^)]*\)\s*$/, "").trim();
  const core = normalizeText(withoutParen)
    .replace(/^\d+[oa]?\s+/, "")
    .replace(/\s+(?:vs|v|contra|at)\s+/g, " vs ")
    .trim();
  return `event:${core || titleNorm}|${startDate}`;
}

/** Check if a city/venue/address is in Málaga province */
function isInMalagaProvince(
  city: string,
  venueName: string,
  address: string,
  sourceSlug: string,
  title = "",
  teams = "",
): boolean {
  if (isAwayMatch(title, teams, venueName)) return false;

  // Sources guaranteed to be Málaga-local
  if (LOCAL_ONLY_SOURCES.has(sourceSlug)) return true;

  // Home venue rules for team sources (only home matches)
  const homeVenues = HOME_VENUE_RULES[sourceSlug];
  if (homeVenues) {
    const nVenue = normalizeText(venueName);
    for (const token of homeVenues) {
      if (nVenue.includes(token)) return true;
    }
    // Also allow team-source home fixtures when the local club is explicitly listed first
    const nTitle = normalizeText(title);
    const sides = (teams || title).split(/\s+(?:-|–|—|vs\.?|contra)\s+/i);
    if (sides.length >= 2) {
      const home = normalizeText(sides[0]);
      const isHome = LOCAL_CLUB_TOKENS.some((t) => new RegExp(`(^| )${t}( |$)`).test(home));
      if (isHome && !nVenue.includes("murcia") && !nTitle.startsWith("away")) return true;
    }
    // If it's a team source and venue doesn't match home → away match → discard
    return false;
  }

  // General municipality check
  const textsToCheck = [city, venueName, address].filter(Boolean);
  for (const text of textsToCheck) {
    const normalized = normalizeText(text);
    // Direct municipality match
    for (const muni of MALAGA_PROVINCE_MUNICIPALITIES) {
      if (normalized.includes(muni)) return true;
    }
    // Check for "malaga" token (covers "Málaga", "Malaga", etc.)
    if (normalized.includes("malaga")) return true;
  }

  return false;
}

/** Derive start_date string (YYYY-MM-DD) in Europe/Madrid timezone */
function toMadridDate(isoString: string): string {
  try {
    const d = new Date(isoString);
    if (isNaN(d.getTime())) throw new Error("Invalid date");
    const fmt = new Intl.DateTimeFormat("en-CA", {
      timeZone: "Europe/Madrid",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    });
    return fmt.format(d);
  } catch {
    return new Date().toISOString().slice(0, 10);
  }
}

/** Parse date string from scraped data into ISO 8601 */
function parseEventDate(dateStr: string, timeStr?: string): string | null {
  if (!dateStr) return null;

  // Preserve exact ISO 8601 timestamps with explicit offset / Z (e.g. JSON-LD or Next.js data)
  if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2})?(?:\.\d+)?(?:Z|[+-]\d{2}:?\d{2})$/i.test(dateStr.trim())) {
    const parsed = new Date(dateStr.trim());
    if (!Number.isNaN(parsed.getTime())) return parsed.toISOString();
  }

  const isoMatch = dateStr.match(/(\d{4})-(\d{2})-(\d{2})/);
  if (isoMatch) {
    const time = timeStr?.match(/(\d{2}):(\d{2})/);
    const hour = time ? time[1] : "12";
    const min = time ? time[2] : "00";
    return `${isoMatch[0]}T${hour}:${min}:00+01:00`;
  }

  const euroMatch = dateStr.match(/(\d{1,2})[\/\-.](\d{1,2})[\/\-.](\d{4})/);
  if (euroMatch) {
    const day = euroMatch[1].padStart(2, "0");
    const month = euroMatch[2].padStart(2, "0");
    const year = euroMatch[3];
    const time = timeStr?.match(/(\d{2}):(\d{2})/);
    const hour = time ? time[1] : "12";
    const min = time ? time[2] : "00";
    return `${year}-${month}-${day}T${hour}:${min}:00+01:00`;
  }

  return null;
}

/** Generate deterministic SHA-256 dedupe key from canonical event identity (cross-source & venue/time-jitter safe). */
async function generateDedupeKey(
  canonicalIdentity: string,
): Promise<string> {
  const data = new TextEncoder().encode(canonicalIdentity);
  const hashBuffer = await crypto.subtle.digest("SHA-256", data);
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  return hashArray.map((b) => b.toString(16).padStart(2, "0")).join("");
}

function mapSportCategory(sport: string, title?: string, competition?: string, venue?: string): string {
  const blob = `${sport || ""} ${title || ""} ${competition || ""} ${venue || ""}`.toLowerCase();
  if (!blob.trim()) return "otros";
  if (/f[uú]tbol\s*sala|futsal/.test(blob)) return "futsal";
  if (/balonmano|handball/.test(blob)) return "balonmano";
  if (/baloncesto|basketball|basket|acb|euroleague|eurocup/.test(blob)) return "baloncesto";
  if (/triatl[oó]n|triathlon|ironman/.test(blob)) return "atletismo";
  if (/atletismo|running|marat[oó]n|carrera|cross|10k|5k|trail|media\s*marat/.test(blob)) return "atletismo";
  if (/p[aá]del|tenis|tennis/.test(blob)) return "tenis";
  if (/motor|rally|karting|f1|motogp|formula/.test(blob)) return "motor";
  if (/f[uú]tbol|football|soccer|laliga|copa\s*del\s*rey|champions/.test(blob)) return "futbol";
  return "otros";
}

/** Clean ugly scraped sports titles (mirror of src/lib/sports.ts). */
const HOME_AWAY_TOKENS = /\s*[\(\[]\s*(home|away|local|visitante|visitor|fuera|casa)\s*[\)\]]/gi;
const KNOWN_BRANDS = /(M[aá]laga\s*CF|Unicaja|ACB|LaLiga|Liga\s*Endesa|EuroCup|Copa\s*del\s*Rey|Ironman|Zurich)/i;
const SMALL_WORDS = new Set(["de", "la", "el", "los", "las", "y", "vs", "del", "en", "al", "a"]);

function smartTitleCase(input: string): string {
  const original = input.split(" ");
  return input
    .toLowerCase()
    .split(" ")
    .map((w, i) => {
      if (!w) return w;
      if (/^[A-Z]{2,4}$/.test(original[i] || "")) return original[i];
      if (i > 0 && SMALL_WORDS.has(w)) return w;
      return w[0].toUpperCase() + w.slice(1);
    })
    .join(" ");
}

function cleanSportTitle(raw: string | null | undefined): string {
  if (!raw) return "";
  let t = String(raw)
    .replace(HOME_AWAY_TOKENS, " ")
    .replace(/\s*\(\s*\)\s*/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  const letters = t.replace(/[^A-Za-zÁÉÍÓÚÑ]/g, "");
  const upperRatio = letters
    ? letters.replace(/[^A-ZÁÉÍÓÚÑ]/g, "").length / letters.length
    : 0;
  if (t.length > 12 && upperRatio > 0.85 && !KNOWN_BRANDS.test(t)) {
    t = smartTitleCase(t);
  }
  return t;
}

/** Infer the canonical Málaga-province municipality from address/venue/city. */
const SUB_LOCALITY_TO_MUNICIPALITY: ReadonlyArray<[string, string]> = [
  ["estadio la rosaleda", "Málaga"],
  ["la rosaleda", "Málaga"],
  ["martin carpena", "Málaga"],
  ["ciudad deportiva de carranque", "Málaga"],
  ["carranque", "Málaga"],
  ["la malagueta", "Málaga"],
  ["puerto de la torre", "Málaga"],
  ["campanillas", "Málaga"],
  ["pedregalejo", "Málaga"],
  ["teatinos", "Málaga"],
  ["churriana", "Málaga"],
  ["el palo", "Málaga"],
  ["huelin", "Málaga"],
  ["san pedro de alcantara", "Marbella"],
  ["san pedro alcantara", "Marbella"],
  ["nueva andalucia", "Marbella"],
  ["puerto banus", "Marbella"],
  ["marbella football center", "Marbella"],
  ["antonio lorenzo cuevas", "Marbella"],
  ["arroyo de la miel", "Benalmádena"],
  ["la cala de mijas", "Mijas"],
  ["cala de mijas", "Mijas"],
  ["riviera del sol", "Mijas"],
  ["las lagunas", "Mijas"],
  ["calahonda", "Mijas"],
  ["torre del mar", "Vélez-Málaga"],
  ["vivar tellez", "Vélez-Málaga"],
  ["benajarafe", "Vélez-Málaga"],
  ["almayate", "Vélez-Málaga"],
  ["chilches", "Vélez-Málaga"],
  ["cajiz", "Vélez-Málaga"],
  ["la cala del moral", "Rincón de la Victoria"],
  ["benagalbon", "Rincón de la Victoria"],
  ["san luis de sabinillas", "Manilva"],
  ["sabinillas", "Manilva"],
  ["cancelada", "Estepona"],
  ["francisco munoz perez", "Estepona"],
  ["estacion de cartama", "Cártama"],
  ["el mauli", "Antequera"],
  ["el pozuelo", "Torremolinos"],
  ["municipal elola", "Fuengirola"],
];

const CANONICAL_MUNICIPALITY_ACCENTS: Record<string, string> = {
  malaga: "Málaga",
  "velez malaga": "Vélez-Málaga",
  "velez-malaga": "Vélez-Málaga",
  "rincon de la victoria": "Rincón de la Victoria",
  benalmadena: "Benalmádena",
  "alhaurin de la torre": "Alhaurín de la Torre",
  "alhaurin el grande": "Alhaurín el Grande",
  coin: "Coín",
  cartama: "Cártama",
  alora: "Álora",
  almogia: "Almogía",
  ojen: "Ojén",
  benahavis: "Benahavís",
  istan: "Istán",
  "canete la real": "Cañete la Real",
  totalan: "Totalán",
  competa: "Cómpeta",
  gaucin: "Gaucín",
  juzcar: "Júzcar",
  farajan: "Faraján",
  benalauria: "Benalauría",
  "villanueva de la concepcion": "Villanueva de la Concepción",
  "valle de abdalajis": "Valle de Abdalajís",
};

function inferMunicipality(
  city: string,
  venue: string,
  address: string,
): string | null {
  const haystacks = [address, venue, city].map((s) => normalizeText(s || ""));
  for (const text of haystacks) {
    if (!text) continue;
    for (const [needle, canonical] of SUB_LOCALITY_TO_MUNICIPALITY) {
      if (text.includes(needle)) return canonical;
    }
    for (const muni of MALAGA_PROVINCE_MUNICIPALITIES) {
      // Prefer multi-word municipality matches first (more specific)
      if (muni.length > 4 && text.includes(muni)) {
        if (CANONICAL_MUNICIPALITY_ACCENTS[muni]) return CANONICAL_MUNICIPALITY_ACCENTS[muni];
        // Title-case canonical name
        return muni
          .split(" ")
          .map((w) => w[0].toUpperCase() + w.slice(1))
          .join(" ");
      }
    }
  }
  return null;
}

function sanitizeText(text: string | null | undefined): string {
  if (!text) return "";
  return String(text)
    .replace(/<[^>]*>/g, "")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&nbsp;/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function sanitizePriceInfo(raw: string | null | undefined): string | null {
  const v = sanitizeText(raw);
  if (!v || /^[-–—\s]+$/.test(v)) return null;
  if (/^(movistar|dazn|laliga\s*tv|gol\s*play|rtve|teledeporte|eurosport|tbd|tba|n\/a)/i.test(v)) return null;
  return v;
}

function sanitizeUrl(url: string | null | undefined): string {
  if (!url) return "";
  try {
    const parsed = new URL(url);
    if (!["http:", "https:"].includes(parsed.protocol)) return "";
    return parsed.href;
  } catch {
    return "";
  }
}

// ============================================================================
// JINA READER + AI EXTRACTION (Primary) & FIRECRAWL (Fallback)
// ============================================================================

/**
 * Fast deterministic structured extractors for official Málaga CF schedule pages
 * (LaLiga JSON-LD SportsEvent & malagacf.com/partidos Next.js __NEXT_DATA__).
 * Falls back to Jina + AI automatically if the page format changes.
 */
async function scrapeStructuredFootball(
  slug: string,
  url: string,
): Promise<{ success: boolean; events?: any[]; error?: string }> {
  const verveClub = VERVE_MALAGA_CLUBS[slug];
  if (slug !== "laliga-malaga" && slug !== "malagacf" && !verveClub) {
    return { success: false };
  }
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 15000);
  try {
    const res = await fetch(url, {
      headers: {
        "User-Agent": "Mozilla/5.0 (compatible; MalagaConnectSportsBot/1.0)",
        Accept: "text/html,application/xhtml+xml",
      },
      redirect: "follow",
      signal: controller.signal,
    });
    if (!res.ok) return { success: false, error: `HTTP ${res.status}` };
    const html = await res.text();
    const nowMs = Date.now() - 4 * 3600_000;
    const events: any[] = [];

    if (slug === "laliga-malaga") {
      const re = /<script\b[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi;
      let m: RegExpExecArray | null;
      while ((m = re.exec(html))) {
        try {
          const parsed = JSON.parse(m[1].trim());
          const list = Array.isArray(parsed) ? parsed : [parsed];
          for (const item of list) {
            if (!item || typeof item !== "object") continue;
            const t = String(item["@type"] || "").toLowerCase();
            if (t !== "sportsevent" && t !== "event") continue;
            const startDate = typeof item.startDate === "string" ? item.startDate : "";
            if (!startDate || Number.isNaN(Date.parse(startDate)) || Date.parse(startDate) < nowMs) continue;
            const home = String(item.homeTeam?.name || "").trim();
            const away = String(item.awayTeam?.name || "").trim();
            const cleanName = String(item.name || "").replace(/^[\p{Emoji}\p{Extended_Pictographic}\uFE0F\s]+/gu, "").trim();
            const title = home && away ? `${home} vs ${away}` : cleanName;
            if (!title) continue;
            const loc = item.location || {};
            const addr = typeof loc.address === "string"
              ? loc.address
              : (loc.address?.streetAddress || "");
            const comp = /copa-del-rey/i.test(String(item.url || ""))
              ? "Copa del Rey"
              : /hypermotion/i.test(String(item.url || ""))
              ? "LALIGA HYPERMOTION"
              : "LALIGA EA SPORTS";
            events.push({
              title,
              teams: home && away ? `${home} vs ${away}` : title,
              date: startDate,
              venue: String(loc.name || "").trim(),
              address: String(addr || "").trim(),
              city: /rosaleda|m[aá]laga/i.test(`${loc.name || ""} ${addr}`) ? "Málaga" : "",
              competition: comp,
              sport: "futbol",
              tickets_url: typeof item.url === "string" ? item.url : undefined,
            });
          }
        } catch { /* skip invalid block */ }
      }
    } else if (slug === "malagacf") {
      const nextMatch = html.match(/<script\s+id="__NEXT_DATA__"[^>]*>([\s\S]*?)<\/script>/i);
      if (nextMatch) {
        const nextData = JSON.parse(nextMatch[1]);
        const collect = (node: unknown) => {
          if (!node || typeof node !== "object") return;
          if (Array.isArray(node)) {
            for (const el of node) collect(el);
            return;
          }
          const obj = node as Record<string, any>;
          if (obj.homeTeam && obj.awayTeam && (obj.time || obj.date)) {
            const rawTime = typeof obj.time === "string" && obj.time.trim() ? obj.time.trim() : "";
            const rawDate = typeof obj.date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(obj.date.trim())
              ? `${obj.date.trim()}T00:00:00Z`
              : String(obj.date || "");
            const dt = rawTime || rawDate;
            if (dt && !Number.isNaN(Date.parse(dt)) && Date.parse(dt) >= nowMs) {
              const home = String(obj.homeTeam?.shortName || obj.homeTeam?.name || "").trim();
              const away = String(obj.awayTeam?.shortName || obj.awayTeam?.name || "").trim();
              const venue = String(obj.venue?.name || obj.venueName || "").trim();
              const ticketBtn = Array.isArray(obj.ticketing?.buttons) ? obj.ticketing.buttons[0] : null;
              const ticketUrl = typeof ticketBtn?.buttonUrl === "string" ? ticketBtn.buttonUrl : undefined;
              if (home && away) {
                events.push({
                  title: `${home} vs ${away}`,
                  teams: `${home} vs ${away}`,
                  date: dt,
                  venue,
                  city: /rosaleda/i.test(venue) ? "Málaga" : "",
                  address: /rosaleda/i.test(venue) ? "Paseo Martiricos, s/n, 29011 Málaga" : "",
                  competition: String(obj.competition?.name || "LALIGA").trim(),
                  sport: "futbol",
                  tickets_url: ticketUrl,
                });
              }
            }
            return;
          }
          for (const v of Object.values(obj)) collect(v);
        };
        collect(nextData?.props?.pageProps);
      }
    } else if (verveClub) {
      events.push(...parseVerveClubScheduleHtml(html, verveClub));
    }

    return events.length > 0 ? { success: true, events } : { success: false, error: "No structured matches found" };
  } catch (e) {
    return { success: false, error: e instanceof Error ? e.message : String(e) };
  } finally {
    clearTimeout(timeoutId);
  }
}

/** Step 1: Fetch page content as markdown via Jina Reader (handles JS-heavy SPAs) */
async function fetchWithJina(
  url: string,
  signal: AbortSignal
): Promise<{ success: boolean; content?: string; error?: string }> {
  try {
    const jinaUrl = `https://r.jina.ai/${encodeURIComponent(url)}`;
    console.log(`[sync-sports] Jina Reader: fetching ${url}`);

    const response = await fetch(jinaUrl, {
      headers: { Accept: "application/json" },
      signal,
    });

    if (!response.ok) {
      const errorText = await response.text();
      return { success: false, error: `Jina HTTP ${response.status}: ${errorText.substring(0, 200)}` };
    }

    const result = await response.json();
    const content = result?.content || result?.data?.content || "";
    if (!content || content.length < 50) {
      return { success: false, error: "Jina returned empty/short content" };
    }

    console.log(`[sync-sports] Jina Reader: got ${content.length} chars`);
    return { success: true, content };
  } catch (error) {
    if (error instanceof DOMException && error.name === "AbortError") {
      return { success: false, error: "Jina timeout" };
    }
    return { success: false, error: `Jina error: ${error instanceof Error ? error.message : String(error)}` };
  }
}

/** Step 2: Extract structured events from markdown using Lovable AI Gateway */
async function extractEventsWithAI(
  markdown: string,
  prompt: string,
  lovableApiKey: string,
  signal: AbortSignal
): Promise<{ success: boolean; events?: any[]; error?: string }> {
  try {
    console.log(`[sync-sports] AI extraction: sending ${Math.min(markdown.length, 30000)} chars`);

    const response = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${lovableApiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "google/gemini-3.8-flash",
        temperature: 0,
        messages: [
          {
            role: "system",
            content: "You are a sports event data extractor. Extract structured sports event data from webpage content. Only extract real events with specific dates. Current date: " + new Date().toISOString().slice(0, 10),
          },
          {
            role: "user",
            content: `${prompt}\n\nWebpage content:\n${markdown.substring(0, 30000)}`,
          },
        ],
        tools: [
          {
            type: "function",
            function: {
              name: "extract_events",
              description: "Extract sports events from the webpage content",
              parameters: SPORT_EVENT_SCHEMA,
            },
          },
        ],
        tool_choice: { type: "function", function: { name: "extract_events" } },
      }),
      signal,
    });

    if (!response.ok) {
      const errorText = await response.text();
      return { success: false, error: `AI Gateway HTTP ${response.status}: ${errorText.substring(0, 200)}` };
    }

    const result = await response.json();

    // Extract events from tool call response
    const toolCall = result?.choices?.[0]?.message?.tool_calls?.[0];
    if (!toolCall?.function?.arguments) {
      return { success: false, error: "AI returned no tool call" };
    }

    let parsed: any;
    try {
      parsed = typeof toolCall.function.arguments === "string"
        ? JSON.parse(toolCall.function.arguments)
        : toolCall.function.arguments;
    } catch {
      return { success: false, error: "Failed to parse AI tool call arguments" };
    }

    const events = parsed?.events || [];
    console.log(`[sync-sports] AI extraction: got ${events.length} events`);
    return { success: true, events };
  } catch (error) {
    if (error instanceof DOMException && error.name === "AbortError") {
      return { success: false, error: "AI extraction timeout" };
    }
    return { success: false, error: `AI error: ${error instanceof Error ? error.message : String(error)}` };
  }
}

/** Primary pipeline: Jina Reader + AI extraction */
async function scrapeWithJinaAndAI(
  url: string,
  prompt: string,
  lovableApiKey: string
): Promise<{ success: boolean; events?: any[]; error?: string }> {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 60000); // 60s total

  try {
    // Step 1: Fetch with Jina
    const jinaResult = await fetchWithJina(url, controller.signal);
    if (!jinaResult.success || !jinaResult.content) {
      clearTimeout(timeoutId);
      return { success: false, error: jinaResult.error };
    }

    // Step 2: Extract with AI
    const aiResult = await extractEventsWithAI(jinaResult.content, prompt, lovableApiKey, controller.signal);
    clearTimeout(timeoutId);
    return aiResult;
  } catch (error) {
    clearTimeout(timeoutId);
    return { success: false, error: error instanceof Error ? error.message : String(error) };
  }
}

/** Fallback: Firecrawl scraping (used when Jina+AI fails and FIRECRAWL_API_KEY is available) */
async function scrapeSourceFirecrawl(
  url: string,
  prompt: string,
  apiKey: string
): Promise<{ success: boolean; data?: any; error?: string }> {
  try {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 45000);

    const response = await fetch("https://api.firecrawl.dev/v1/scrape", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        url,
        formats: ["json", "markdown"],
        jsonOptions: {
          schema: SPORT_EVENT_SCHEMA,
          prompt,
        },
        onlyMainContent: true,
        waitFor: 3000,
        timeout: 30000,
      }),
      signal: controller.signal,
    });

    clearTimeout(timeoutId);

    if (!response.ok) {
      const errorText = await response.text();
      return { success: false, error: `Firecrawl HTTP ${response.status}: ${errorText.substring(0, 200)}` };
    }

    const result = await response.json();
    return { success: true, data: result };
  } catch (error) {
    if (error instanceof DOMException && error.name === "AbortError") {
      return { success: false, error: "Firecrawl timeout (45s)" };
    }
    return { success: false, error: error instanceof Error ? error.message : String(error) };
  }
}

/** Use Firecrawl Search API to find sports events via web search */
async function searchSportsEvents(
  query: string,
  apiKey: string,
  limit: number = 10
): Promise<{ success: boolean; results?: any[]; error?: string }> {
  try {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 30000);

    const response = await fetch("https://api.firecrawl.dev/v1/search", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        query,
        limit,
        lang: "es",
        country: "es",
        scrapeOptions: {
          formats: ["json"],
          jsonOptions: {
            schema: SPORT_EVENT_SCHEMA,
            prompt: `Extract ALL sports events from this page. For each event: title, date (YYYY-MM-DD), time (HH:MM), venue, city, sport type, teams, competition, tickets_url. Only events in Málaga province, Spain. Current date: ${new Date().toISOString().slice(0, 10)}.`,
          },
        },
      }),
      signal: controller.signal,
    });

    clearTimeout(timeoutId);

    if (!response.ok) {
      const errorText = await response.text();
      return { success: false, error: `HTTP ${response.status}: ${errorText.substring(0, 200)}` };
    }

    const result = await response.json();
    return { success: true, results: result?.data || [] };
  } catch (error) {
    if (error instanceof DOMException && error.name === "AbortError") {
      return { success: false, error: "Search timeout (30s)" };
    }
    return { success: false, error: error instanceof Error ? error.message : String(error) };
  }
}

// Search queries for discovering sports events in Málaga
const SEARCH_QUERIES = [
  "eventos deportivos Málaga 2026 calendario",
  "carreras populares Málaga provincia 2026",
  "partidos fútbol Málaga febrero marzo 2026",
  "Unicaja baloncesto próximos partidos 2026",
  "triatlón atletismo Málaga Costa del Sol 2026",
  "padel tenis torneos Málaga 2026",
  "ciclismo running trail Málaga 2026",
  "natación waterpolo balonmano Málaga 2026",
];

// ============================================================================
// MAIN HANDLER
// ============================================================================

Deno.serve(async (req) => {
  // CORS preflight
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: CORS_HEADERS });
  }

  if (req.method !== "POST") {
    return new Response(
      JSON.stringify({ error: "Method not allowed" }),
      { status: 405, headers: { ...CORS_HEADERS, "Content-Type": "application/json" } }
    );
  }

  // Auth: ONLY x-sync-key header (used by cron AND admin-sync-sports).
  // The key may come from the function env var or from the vault copy that the
  // scheduled job reads; both are accepted so the cron cannot silently 401.
  const syncKey = req.headers.get("x-sync-key");
  const expectedKey = Deno.env.get("SYNC_SPORTS_KEY");

  let authorized = !!expectedKey && !!syncKey && syncKey === expectedKey;
  if (!authorized && syncKey) {
    try {
      const authClient = createClient(
        Deno.env.get("SUPABASE_URL")!,
        Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
        { auth: { autoRefreshToken: false, persistSession: false } },
      );
      const { data, error } = await authClient.rpc("verify_sync_sports_key", { _key: syncKey });
      if (error) console.error("[auth] vault key check failed:", error.message);
      authorized = data === true;
    } catch (e) {
      console.error("[auth] vault key check threw:", (e as Error).message);
    }
  }

  if (!authorized) {
    return new Response(
      JSON.stringify({ error: "Unauthorized" }),
      { status: 401, headers: { ...CORS_HEADERS, "Content-Type": "application/json" } }
    );

  }

  const firecrawlApiKey = Deno.env.get("FIRECRAWL_API_KEY") || "";
  const lovableApiKey = Deno.env.get("LOVABLE_API_KEY") || "";

  if (!lovableApiKey && !firecrawlApiKey) {
    return new Response(
      JSON.stringify({ error: "Neither LOVABLE_API_KEY nor FIRECRAWL_API_KEY configured" }),
      { status: 500, headers: { ...CORS_HEADERS, "Content-Type": "application/json" } }
    );
  }

  // Parse body
  let body: { slug?: string; force?: boolean; cooldownMinutes?: number; searchOnly?: boolean } = {};
  try {
    body = await req.json();
  } catch {
    // empty body is fine — sync all
  }

  const cooldownMin = body.cooldownMinutes ?? COOLDOWN_MINUTES;

  const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
  const supabase = createClient(supabaseUrl, serviceRoleKey);

  // Fetch active sources
  let sourcesQuery = supabase
    .from("sports_sources")
    .select("*")
    .eq("is_active", true);

  if (body.slug) {
    sourcesQuery = sourcesQuery.eq("slug", body.slug);
  }

  const { data: sources, error: sourcesError } = await sourcesQuery;
  if (sourcesError || !sources?.length) {
    return new Response(
      JSON.stringify({
        error: sourcesError?.message || "No active sources found",
      }),
      { status: 404, headers: { ...CORS_HEADERS, "Content-Type": "application/json" } }
    );
  }

  const results: Array<{
    slug: string;
    status: string;
    fetched: number;
    upserted: number;
    failed: number;
    skippedProvince: number;
    error?: string;
  }> = [];

  for (const source of sources) {
    // Domain check
    if (!isDomainAllowed(source.url)) {
      results.push({
        slug: source.slug,
        status: "skipped",
        fetched: 0, upserted: 0, failed: 0, skippedProvince: 0,
        error: "Domain not in allowlist",
      });
      continue;
    }

    // Cooldown check
    if (!body.force && source.last_sync_at) {
      const lastSync = new Date(source.last_sync_at).getTime();
      const cooldownMs = cooldownMin * 60 * 1000;
      if (Date.now() - lastSync < cooldownMs) {
        results.push({
          slug: source.slug,
          status: "cooldown",
          fetched: 0, upserted: 0, failed: 0, skippedProvince: 0,
          error: `Synced ${Math.round((Date.now() - lastSync) / 60000)}min ago`,
        });
        continue;
      }
    }

    // Create sync run
    const { data: runData } = await supabase
      .from("sports_sync_runs")
      .insert({ source_slug: source.slug, status: "running" })
      .select("id")
      .single();

    const runId = runData?.id;
    const prompt = getSourcePrompt(source.slug);

    // Build URL list: primary + extras (paginations / monthly calendars).
    const extraUrls = (SOURCE_EXTRA_URLS[source.slug] || []).filter(isDomainAllowed);
    const urlsToScrape = [source.url, ...extraUrls];
    console.log(`[sync-sports] Scraping ${source.slug}: ${urlsToScrape.length} URL(s)`);

    let rawEvents: any[] = [];
    let scrapeError: string | undefined;
    const seenEventKeys = new Set<string>();

    for (let urlIdx = 0; urlIdx < urlsToScrape.length; urlIdx++) {
      const url = urlsToScrape[urlIdx];
      let urlEvents: any[] = [];
      let urlError: string | undefined;

      // Fast deterministic structured parser for official & Málaga club football schedules
      if (
        urlIdx === 0 &&
        (source.slug === "laliga-malaga" ||
          source.slug === "malagacf" ||
          Boolean(VERVE_MALAGA_CLUBS[source.slug]))
      ) {
        const direct = await scrapeStructuredFootball(source.slug, url);
        if (direct.success && direct.events?.length) {
          urlEvents = direct.events;
        }
      }

      // Primary: Jina Reader + AI extraction
      if (urlEvents.length === 0 && lovableApiKey) {
        const jinaResult = await scrapeWithJinaAndAI(url, prompt, lovableApiKey);
        if (jinaResult.success && jinaResult.events?.length) {
          urlEvents = jinaResult.events;
        } else {
          urlError = jinaResult.error;
        }
      }

      // Fallback: Firecrawl
      if (urlEvents.length === 0 && firecrawlApiKey) {
        const fcResult = await scrapeSourceFirecrawl(url, prompt, firecrawlApiKey);
        if (fcResult.success) {
          urlEvents =
            fcResult.data?.data?.json?.events ||
            fcResult.data?.data?.events ||
            fcResult.data?.json?.events ||
            [];
          if (urlEvents.length === 0 && !urlError) urlError = "Firecrawl returned no events";
        } else {
          urlError = `Jina: ${urlError || "skipped"} | Firecrawl: ${fcResult.error}`;
        }
      }

      // Cheap dedupe across URLs of same source: title+date
      let kept = 0;
      for (const evt of urlEvents) {
        const key = `${(evt.title || "").toLowerCase().trim()}|${(evt.date || "").trim()}`;
        if (!key || seenEventKeys.has(key)) continue;
        seenEventKeys.add(key);
        rawEvents.push(evt);
        kept++;
      }
      console.log(
        `[sync-sports] ${source.slug} url=${url} fetched=${urlEvents.length} kept=${kept}${urlError ? ` err="${urlError.substring(0, 80)}"` : ""}`,
      );

      if (urlError && urlIdx === 0 && urlEvents.length === 0) {
        scrapeError = urlError;
      }

      // Polite delay between URLs of the same source
      if (urlIdx < urlsToScrape.length - 1) {
        await new Promise((r) => setTimeout(r, 1500));
      }
    }

    // Clear scrapeError if we got events from any URL
    if (rawEvents.length > 0) scrapeError = undefined;

    // Both failed
    if (rawEvents.length === 0 && scrapeError) {
      console.error(`[sync-sports] All methods failed for ${source.slug}: ${scrapeError}`);

      if (runId) {
        await supabase
          .from("sports_sync_runs")
          .update({
            status: "error",
            finished_at: new Date().toISOString(),
            error_sample: scrapeError?.substring(0, 500),
          })
          .eq("id", runId);
      }

      await supabase
        .from("sports_sources")
        .update({
          last_error: scrapeError?.substring(0, 500),
          last_sync_at: new Date().toISOString(),
        })
        .eq("id", source.id);

      results.push({
        slug: source.slug,
        status: "error",
        fetched: 0, upserted: 0, failed: 0, skippedProvince: 0,
        error: scrapeError,
      });
      continue;
    }

    console.log(`[sync-sports] ${source.slug}: processing ${rawEvents.length} events`);

    let upserted = 0;
    let failed = 0;
    let skippedProvince = 0;
    const nowIso = new Date().toISOString();

    const BATCH_SIZE = 50;
    const rowsByKey = new Map<string, any>();

    for (const evt of rawEvents) {
      try {
        const rawTitle = sanitizeText(evt.title);
        if (!rawTitle || rawTitle.length < 3) continue;
        const teams = sanitizeTeamsValue(evt.teams);
        let title = stripTitleNoise(rawTitle);
        if (isGenericTitle(title)) {
          if (teams) title = teams;
          else continue;
        }
        if (!title || title.length < 3) continue;

        const startDatetime = parseEventDate(evt.date, evt.time);
        if (!startDatetime) continue;

        const normalizedTitle = normalizeText(title);
        const rawVenue = sanitizeText(evt.venue) || source.name;
        const rawCity = sanitizeText(evt.city) || "Málaga";
        const address = sanitizeText(evt.address || "");
        const competition = sanitizeText(evt.competition) || null;
        const sportCategory = mapSportCategory(
          evt.sport || source.sport_category,
          title,
          competition || "",
          rawVenue,
        );

        const inMalaga = isInMalagaProvince(rawCity, rawVenue, address, source.slug, title, teams || "");
        if (!inMalaga) {
          skippedProvince++;
          continue;
        }

        const venue = canonicalizeVenueName(rawVenue, sportCategory, title, source.slug);
        const normalizedVenue = normalizeText(venue);
        const inferred = inferMunicipality(rawCity, venue, address);
        const isRosaleda = venue === "Estadio La Rosaleda";
        const isCarpena = venue === "Palacio de Deportes José María Martín Carpena";
        const city = isRosaleda || isCarpena ? "Málaga" : (inferred || rawCity);
        const finalAddress =
          address ||
          (isRosaleda
            ? "Paseo Martiricos, s/n, 29011 Málaga"
            : isCarpena
            ? "Calle Miguel Mérida Nicolich, 2, 29004 Málaga"
            : "");
        const startDate = toMadridDate(startDatetime);
        const identity = canonicalEventIdentity(title, teams, sportCategory, startDate);
        const dedupeKey = await generateDedupeKey(identity);

        const candidate = {
          dedupe_key: dedupeKey,
          title,
          normalized_title: normalizedTitle,
          sport_category: sportCategory,
          competition,
          teams,
          start_datetime: startDatetime,
          start_date: startDate,
          venue_name: venue,
          normalized_venue: normalizedVenue,
          city,
          address: finalAddress || null,
          tickets_url: sanitizeUrl(evt.tickets_url) || null,
          image_url: sanitizeUrl(evt.image_url) || null,
          price_info: sanitizePriceInfo(evt.price_info),
          source_id: source.id,
          source_name: source.slug,
          source_url: source.url,
          last_seen_at: nowIso,
          missed_syncs: 0,
          status: "scheduled",
          is_in_malaga_province: true,
        };

        const prev = rowsByKey.get(dedupeKey);
        if (!prev) {
          rowsByKey.set(dedupeKey, candidate);
        } else {
          // Merge optional fields so a single scrape never duplicates within a batch
          rowsByKey.set(dedupeKey, {
            ...prev,
            tickets_url: prev.tickets_url || candidate.tickets_url,
            image_url: prev.image_url || candidate.image_url,
            competition: prev.competition || candidate.competition,
            address: prev.address || candidate.address,
            price_info: prev.price_info || candidate.price_info,
          });
        }
      } catch (e) {
        failed++;
        console.warn(`[sync-sports] Failed to process event: ${e}`);
      }
    }

    const rows = Array.from(rowsByKey.values());
    const rowsToUpsert: typeof rows = [];
    const unchangedIds: string[] = [];

    // Merge with existing canonical rows so a second source enriches instead of wiping fields
    if (rows.length > 0) {
      const keys = rows.map((r) => r.dedupe_key);
      const { data: existingRows } = await supabase
        .from("sports_events")
        .select("id, dedupe_key, title, sport_category, teams, start_datetime, start_date, venue_name, city, address, tickets_url, image_url, competition, price_info, status, missed_syncs")
        .in("dedupe_key", keys);
      const existingByKey = new Map<string, any>();
      for (const ex of existingRows || []) existingByKey.set(ex.dedupe_key, ex);
      for (const r of rows) {
        const ex = existingByKey.get(r.dedupe_key);
        if (ex) {
          if (!r.tickets_url && ex.tickets_url) r.tickets_url = ex.tickets_url;
          if (!r.image_url && ex.image_url) r.image_url = ex.image_url;
          if (!r.competition && ex.competition) r.competition = ex.competition;
          if (!r.address && ex.address) r.address = ex.address;
          if (!r.price_info && sanitizePriceInfo(ex.price_info)) r.price_info = sanitizePriceInfo(ex.price_info);
        }
        if (ex && !hasSportsRowChanged(ex, r)) {
          unchangedIds.push(ex.id);
        } else {
          rowsToUpsert.push(r);
        }
      }
    }

    // Upsert only new or modified rows in batches
    for (let i = 0; i < rowsToUpsert.length; i += BATCH_SIZE) {
      const batch = rowsToUpsert.slice(i, i + BATCH_SIZE);
      const { error: upsertError } = await supabase
        .from("sports_events")
        .upsert(batch, { onConflict: "dedupe_key", ignoreDuplicates: false })
        .select("id");

      if (upsertError) {
        console.error(`[sync-sports] Upsert error: ${upsertError.message}`);
        failed += batch.length;
      } else {
        upserted += batch.length;
      }
    }

    // Refresh last_seen_at / updated_at for unchanged rows in a single batched UPDATE per chunk
    let unchangedTouched = 0;
    for (const idChunk of chunkArray(unchangedIds, 100)) {
      const { error: touchErr } = await supabase
        .from("sports_events")
        .update({ last_seen_at: nowIso, missed_syncs: 0, updated_at: nowIso })
        .in("id", idChunk);
      if (touchErr) {
        console.warn(`[sync-sports] Batch touch error: ${touchErr.message}`);
      } else {
        unchangedTouched += idChunk.length;
      }
    }
    const seenTotal = upserted + unchangedTouched;

    // Archive stale upcoming rows for active team-schedule sources when this run succeeded
    if (TEAM_SCHEDULE_SOURCES.has(source.slug) && seenTotal > 0 && failed === 0) {
      const cutoffIso = new Date(Date.now() - 72 * 60 * 60 * 1000).toISOString();
      const todayStr = toMadridDate(nowIso);
      await supabase
        .from("sports_events")
        .update({ status: "cancelled_or_unpublished" })
        .eq("source_id", source.id)
        .eq("status", "scheduled")
        .gte("start_date", todayStr)
        .lt("updated_at", cutoffIso);
    }

    // Update sync run
    if (runId) {
      await supabase
        .from("sports_sync_runs")
        .update({
          status: "done",
          finished_at: new Date().toISOString(),
          items_fetched: rawEvents.length,
          items_parsed: rows.length,
          items_upserted: upserted,
          items_failed: failed,
        })
        .eq("id", runId);
    }

    // Update source
    const finishedAtIso = new Date().toISOString();
    await supabase
      .from("sports_sources")
      .update({
        last_sync_at: finishedAtIso,
        last_attempt_at: finishedAtIso,
        last_status: seenTotal > 0 ? "success" : "empty",
        ...(seenTotal > 0 ? { last_success_at: finishedAtIso, consecutive_failures: 0 } : {}),
        last_error: null,
        items_fetched: rawEvents.length,
        items_upserted: seenTotal,
      })
      .eq("id", source.id);

    results.push({
      slug: source.slug,
      status: "done",
      fetched: rawEvents.length,
      upserted,
      failed,
      skippedProvince,
    });

    // Delay between sources
    if (sources.indexOf(source) < sources.length - 1) {
      await new Promise((r) => setTimeout(r, 1500));
    }
  }

  // ========================================================================
  // PHASE 2: SEARCH-BASED DISCOVERY (runs after per-source scraping)
  // ========================================================================
  // When searchOnly=true, skip scraping and only do search.
  // Otherwise, search runs after scraping when no slug filter is set.
  const shouldSearch = (body.searchOnly || (!body.slug)) && firecrawlApiKey;
  
  if (shouldSearch) {
    console.log(`[sync-sports] Starting search-based discovery (${SEARCH_QUERIES.length} queries)...`);
    
    const { data: searchRunData } = await supabase
      .from("sports_sync_runs")
      .insert({ source_slug: "search-discovery", status: "running" })
      .select("id")
      .single();
    const searchRunId = searchRunData?.id;

    let searchUpserted = 0;
    let searchFailed = 0;
    let searchFetched = 0;
    let searchSkippedProvince = 0;
    const searchRowsByKey = new Map<string, any>();

    for (const query of SEARCH_QUERIES) {
      console.log(`[sync-sports] Searching: "${query}"`);
      const searchResult = await searchSportsEvents(query, firecrawlApiKey, 5);
      
      if (!searchResult.success) {
        console.warn(`[sync-sports] Search failed for "${query}": ${searchResult.error}`);
        continue;
      }

      // Each search result page may contain events
      for (const page of (searchResult.results || [])) {
        const pageEvents = page?.json?.events || page?.data?.json?.events || [];
        searchFetched += pageEvents.length;
        
        for (const evt of pageEvents) {
          try {
            const rawTitle = sanitizeText(evt.title);
            if (!rawTitle || rawTitle.length < 3) continue;
            const teams = sanitizeTeamsValue(evt.teams);
            let title = stripTitleNoise(rawTitle);
            if (isGenericTitle(title)) {
              if (teams) title = teams;
              else continue;
            }
            if (!title || title.length < 3) continue;

            const startDatetime = parseEventDate(evt.date, evt.time);
            if (!startDatetime) continue;

            // Skip past events
            const evtDate = new Date(startDatetime);
            if (evtDate < new Date(Date.now() - 24 * 60 * 60 * 1000)) continue;

            const normalizedTitle = normalizeText(title);
            const rawVenue = sanitizeText(evt.venue) || "Málaga";
            const city = sanitizeText(evt.city) || "Málaga";
            const sportCategory = mapSportCategory(evt.sport || "otros", title, evt.competition || "", rawVenue);

            // Province filter
            if (!isInMalagaProvince(city, rawVenue, "", "search-discovery", title, teams || "")) {
              searchSkippedProvince++;
              continue;
            }

            const venue = canonicalizeVenueName(rawVenue, sportCategory, title, "search-discovery");
            const normalizedVenue = normalizeText(venue);
            const startDate = toMadridDate(startDatetime);
            const dedupeKey = await generateDedupeKey(
              canonicalEventIdentity(title, teams, sportCategory, startDate),
            );

            const row = {
              dedupe_key: dedupeKey,
              title,
              normalized_title: normalizedTitle,
              sport_category: sportCategory,
              competition: sanitizeText(evt.competition) || null,
              teams,
              start_datetime: startDatetime,
              start_date: startDate,
              venue_name: venue,
              normalized_venue: normalizedVenue,
              city,
              tickets_url: sanitizeUrl(evt.tickets_url) || null,
              image_url: sanitizeUrl(evt.image_url) || null,
              price_info: sanitizeText(evt.price_info) || null,
              source_url: page?.url || null,
              last_seen_at: new Date().toISOString(),
              status: "scheduled",
              is_in_malaga_province: true,
            };
            if (!searchRowsByKey.has(dedupeKey)) {
              searchRowsByKey.set(dedupeKey, row);
            }
          } catch (e) {
            searchFailed++;
          }
        }
      }

      // Small delay between search queries
      await new Promise((r) => setTimeout(r, 1000));
    }

    // Batch upsert only new/changed search-discovered rows
    const searchRows = Array.from(searchRowsByKey.values());
    if (searchRows.length > 0) {
      const searchKeys = searchRows.map((r) => r.dedupe_key);
      const { data: existingSearch } = await supabase
        .from("sports_events")
        .select("id, dedupe_key, title, sport_category, teams, start_datetime, start_date, venue_name, city, address, tickets_url, image_url, competition, price_info, status, missed_syncs")
        .in("dedupe_key", searchKeys);
      const existingSearchMap = new Map<string, any>();
      for (const ex of existingSearch || []) existingSearchMap.set(ex.dedupe_key, ex);
      const changedSearchRows = searchRows.filter((r) => hasSportsRowChanged(existingSearchMap.get(r.dedupe_key), r));
      for (const batch of chunkArray(changedSearchRows, BATCH_SIZE)) {
        const { error: upsertErr } = await supabase
          .from("sports_events")
          .upsert(batch, { onConflict: "dedupe_key", ignoreDuplicates: false });
        if (upsertErr) {
          searchFailed += batch.length;
          console.warn(`[sync-sports] Search batch upsert error: ${upsertErr.message}`);
        } else {
          searchUpserted += batch.length;
        }
      }
    }

    if (searchRunId) {
      await supabase
        .from("sports_sync_runs")
        .update({
          status: "done",
          finished_at: new Date().toISOString(),
          items_fetched: searchFetched,
          items_parsed: searchFetched,
          items_upserted: searchUpserted,
          items_failed: searchFailed,
        })
        .eq("id", searchRunId);
    }

    results.push({
      slug: "search-discovery",
      status: "done",
      fetched: searchFetched,
      upserted: searchUpserted,
      failed: searchFailed,
      skippedProvince: searchSkippedProvince,
    });

    console.log(`[sync-sports] Search discovery: fetched=${searchFetched} upserted=${searchUpserted} failed=${searchFailed} skipped=${searchSkippedProvince}`);
  }

  console.log(`[sync-sports] Complete. Results:`, JSON.stringify(results));

  return new Response(
    JSON.stringify({ success: true, results }),
    { status: 200, headers: { ...CORS_HEADERS, "Content-Type": "application/json" } }
  );
});
