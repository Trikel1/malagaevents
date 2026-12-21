export interface VerveClubConfig {
  slug: string;
  clubName: string;
  venueName: string;
  city: string;
  address: string;
  officialTicketsUrl: string;
  defaultCompetition: string;
}

export const VERVE_MALAGA_CLUBS: Record<string, VerveClubConfig> = {
  marbellafc: {
    slug: "marbellafc",
    clubName: "Marbella FC",
    venueName: "Banús Football Center",
    city: "Marbella",
    address: "Camino del Ángel, s/n, 29660 Nueva Andalucía, Marbella",
    officialTicketsUrl: "https://marbellafc.es/entradas/",
    defaultCompetition: "Segunda Federación · Grupo 4",
  },
  antequeracf: {
    slug: "antequeracf",
    clubName: "Antequera CF",
    venueName: "Estadio El Maulí",
    city: "Antequera",
    address: "Calle Antonio Ladrón de Guevara, s/n, 29200 Antequera",
    officialTicketsUrl: "https://antequeracf.compralaentrada.com/",
    defaultCompetition: "Primera Federación · Grupo 2",
  },
  "juventud-torremolinos": {
    slug: "juventud-torremolinos",
    clubName: "Juventud de Torremolinos CF",
    venueName: "Estadio Municipal El Pozuelo",
    city: "Torremolinos",
    address: "Calle Pedro Navarro Bruna, 6, 29620 Torremolinos",
    officialTicketsUrl: "https://www.jtorremolinoscf.com/",
    defaultCompetition: "Primera Federación · Grupo 2",
  },
};

export interface ParsedClubMatch {
  title: string;
  teams: string;
  date: string;
  venue: string;
  city: string;
  address: string;
  competition: string;
  sport: "futbol";
  tickets_url: string;
}

function decodeEntities(raw: string): string {
  return raw
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#0?39;/g, "'")
    .replace(/&nbsp;/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Parses public schedule HTML from vervesports.es/equipo/... (explicitly allowed
 * in vervesports.es/robots.txt) and extracts ONLY upcoming HOME matches.
 * Unconfirmed kickoff times (data-provisional / por-confirmar / midnight UTC)
 * are normalized to YYYY-MM-DDT00:00:00Z so the UI displays "Hora por confirmar".
 */
export function parseVerveClubScheduleHtml(
  html: string,
  club: VerveClubConfig,
  nowMs: number = Date.now(),
): ParsedClubMatch[] {
  const upcomingIdx = html.search(/Pr[oó]ximos\s+partidos/i);
  const scopedHtml = upcomingIdx >= 0 ? html.slice(upcomingIdx) : html;
  const endMatch = scopedHtml.search(/<[hH][23][^>]*>\s*(?:[UÚ]ltimos\s+partidos|Resultados)/i);
  const section = endMatch > 0 ? scopedHtml.slice(0, endMatch) : scopedHtml;

  const cutoffMs = nowMs - 4 * 3600_000;
  const itemRe = /<li\s+class=["'][^"']*\bpartido\b[^"']*["'][^>]*>([\s\S]*?)<\/li>/gi;
  const results: ParsedClubMatch[] = [];
  let match: RegExpExecArray | null;

  while ((match = itemRe.exec(section))) {
    const item = match[1];
    const lvMatch = item.match(/<span\s+class=["']lv["'][^>]*>\s*([^<]+?)\s*<\/span>/i);
    if (!lvMatch || lvMatch[1].trim().toLowerCase() !== "vs") continue;

    const timeTagMatch = item.match(/<time\b([^>]*)>([\s\S]*?)<\/time>/i);
    if (!timeTagMatch) continue;
    const timeAttrs = timeTagMatch[1];
    const timeInner = timeTagMatch[2];
    const dtAttr = timeAttrs.match(/datetime=["']([^"']+)["']/i)?.[1]?.trim() ?? "";
    if (!dtAttr) continue;
    const parsedMs = Date.parse(dtAttr);
    if (Number.isNaN(parsedMs) || parsedMs < cutoffMs) continue;

    const parsedUtc = new Date(parsedMs);
    const isMidnightUtc =
      parsedUtc.getUTCHours() === 0 &&
      parsedUtc.getUTCMinutes() === 0 &&
      parsedUtc.getUTCSeconds() === 0;
    const isProvisional =
      /\bdata-provisional\b/i.test(timeAttrs) ||
      /\bpor-confirmar\b/i.test(timeInner) ||
      isMidnightUtc;

    const normalizedDate = isProvisional
      ? `${dtAttr.slice(0, 10)}T00:00:00Z`
      : dtAttr;

    const oppMatch = item.match(/<strong>\s*(?:<a[^>]*>)?([\s\S]*?)(?:<\/a>)?\s*<\/strong>/i);
    const opponent = oppMatch
      ? decodeEntities(oppMatch[1].replace(/<[^>]+>/g, ""))
      : "";
    if (!opponent) continue;

    let competition = club.defaultCompetition;
    const detalleMatch = item.match(/<div\s+class=["']detalle["'][^>]*>([\s\S]*?)<\/div>/i);
    if (detalleMatch) {
      const spanRe = /<span(?:\s+class=["']([^"']*)["'])?[^>]*>([\s\S]*?)<\/span>/gi;
      let sm: RegExpExecArray | null;
      while ((sm = spanRe.exec(detalleMatch[1]))) {
        const cls = (sm[1] ?? "").toLowerCase();
        const rawSpan = sm[2];
        if (cls.includes("tv") || rawSpan.includes("i-pin") || rawSpan.includes("i-tv")) continue;
        const text = decodeEntities(rawSpan.replace(/<[^>]+>/g, ""));
        if (text) {
          competition = text;
          break;
        }
      }
    }

    const title = `${club.clubName} vs ${opponent}`;
    results.push({
      title,
      teams: title,
      date: normalizedDate,
      venue: club.venueName,
      city: club.city,
      address: club.address,
      competition,
      sport: "futbol",
      tickets_url: club.officialTicketsUrl,
    });
  }

  return results;
}