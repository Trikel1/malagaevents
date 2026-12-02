import { normalize } from '@/lib/sportsEligibility';

interface AssetPointer {
  url: string;
}

export interface ClubCrestInfo {
  slug: string;
  name: string;
  logoUrl: string;
  /** Accent HSL triple ("H S% L%") used for subtle broadcast lighting glow. */
  accentHsl: string;
}

export interface SportsMatchupCrests {
  home: ClubCrestInfo;
  away: ClubCrestInfo;
}

const POINTER_MODULES = import.meta.glob<AssetPointer>(
  '../assets/club-crests/*.webp.asset.json',
  { eager: true, import: 'default' },
);

const CREST_URL_BY_SLUG: Record<string, string> = {};
for (const [path, pointer] of Object.entries(POINTER_MODULES)) {
  const match = path.match(/\/([^/]+)\.webp\.asset\.json$/);
  if (match && pointer?.url) {
    CREST_URL_BY_SLUG[match[1]] = pointer.url;
  }
}

const CLUB_ACCENTS: Record<string, string> = {
  'malaga-cf': '204 82% 52%',
  'antequera-cf': '146 68% 42%',
  'marbella-fc': '210 25% 88%',
  'juventud-torremolinos': '145 72% 40%',
  'cd-estepona': '354 78% 52%',
  'fc-barcelona': '344 76% 48%',
  'real-madrid': '45 78% 56%',
  'atletico-madrid': '354 80% 50%',
  'elche-cf': '145 70% 42%',
  'deportivo-alaves': '215 80% 52%',
  'real-betis': '146 74% 40%',
  'rayo-vallecano': '355 82% 52%',
  'ca-osasuna': '352 78% 46%',
  'valencia-cf': '28 90% 54%',
  'getafe-cf': '214 82% 50%',
  'rc-celta': '199 82% 60%',
  'sevilla-fc': '356 80% 50%',
  'athletic-club': '354 80% 48%',
  'real-sociedad': '212 80% 52%',
  'villarreal-cf': '48 92% 54%',
  'rcd-espanyol': '208 82% 52%',
  'levante-ud': '224 68% 48%',
  'ce-europa': '214 78% 52%',
  'cda-aguilas': '208 76% 50%',
  'real-madrid-b': '45 78% 56%',
  'villarreal-cf-b': '48 92% 54%',
  'hercules-cf': '210 82% 52%',
  'algeciras-cf': '355 78% 50%',
  'real-zaragoza': '212 82% 52%',
  'ue-sant-andreu': '44 90% 52%',
  'cd-teruel': '355 78% 48%',
  'sd-huesca': '224 68% 46%',
  'gimnastic-tarragona': '354 78% 48%',
  'ud-ibiza': '198 82% 56%',
  'alcorcon-cf': '48 92% 52%',
  'real-jaen': '272 52% 54%',
  'rayo-majadahonda': '355 78% 52%',
  'ciudad-lucena': '202 78% 56%',
  'puente-genil': '352 76% 48%',
  'cd-badajoz': '210 18% 82%',
  'ca-antoniano': '355 78% 50%',
  'xerez-cd': '212 82% 52%',
  'cd-don-benito': '354 78% 50%',
  'sevilla-atletico': '356 80% 50%',
  'tenerife-b': '212 82% 54%',
  'ud-tamaraceite': '214 78% 52%',
  'linares-deportivo': '210 82% 54%',
  'unicaja-baloncesto': '146 72% 44%',
  'barca-basket': '344 76% 48%',
  'real-madrid-basket': '45 78% 56%',
  'valencia-basket': '26 92% 54%',
  'baskonia-dark': '352 78% 48%',
  'la-laguna-tenerife-dark': '46 92% 52%',
  'joventut-badalona-dark': '144 70% 42%',
  'bilbao-basket-dark': '210 14% 78%',
  'ucam-murcia-dark': '214 82% 52%',
  'casademont-zaragoza': '355 82% 50%',
  'morabanc-andorra-dark': '212 82% 52%',
  'baxi-manresa': '356 80% 50%',
  'basquet-girona-dark': '354 80% 50%',
  'leyma-coruna-dark': '28 92% 54%',
  'monbus-obradoiro-dark': '206 78% 54%',
  'hiopos-lleida': '348 76% 48%',
  'san-pablo-burgos': '210 82% 52%',
  'rio-breogan': '205 84% 48%',
  'bc-juventus-utena': '354 80% 48%',
  'oses-construccion-ardoi': '214 82% 50%',
  'maristas-coruna': '352 82% 50%',
};

/** Normalized aliases -> crest slug. Basketball-only overrides checked first for basketball. */
const BASKETBALL_ALIASES: Record<string, string> = {
  unicaja: 'unicaja-baloncesto',
  'unicaja baloncesto': 'unicaja-baloncesto',
  'unicaja malaga': 'unicaja-baloncesto',
  'unicaja mijas': 'unicaja-baloncesto',
  barca: 'barca-basket',
  'fc barcelona': 'barca-basket',
  'barcelona': 'barca-basket',
  'real madrid': 'real-madrid-basket',
  'real madrid baloncesto': 'real-madrid-basket',
  'valencia basket': 'valencia-basket',
  baskonia: 'baskonia-dark',
  'kosner baskonia': 'baskonia-dark',
  'la laguna tenerife': 'la-laguna-tenerife-dark',
  'cb canarias': 'la-laguna-tenerife-dark',
  'lenovo tenerife': 'la-laguna-tenerife-dark',
  joventut: 'joventut-badalona-dark',
  'asisa joventut': 'joventut-badalona-dark',
  'joventut badalona': 'joventut-badalona-dark',
  'surne bilbao': 'bilbao-basket-dark',
  'surne bilbao basket': 'bilbao-basket-dark',
  'bilbao basket': 'bilbao-basket-dark',
  'ucam murcia': 'ucam-murcia-dark',
  'casademont zaragoza': 'casademont-zaragoza',
  'morabanc andorra': 'morabanc-andorra-dark',
  'baxi manresa': 'baxi-manresa',
  'kids us manresa': 'baxi-manresa',
  'kidsus manresa': 'baxi-manresa',
  'basquet girona': 'basquet-girona-dark',
  'fiatc girona': 'basquet-girona-dark',
  'leyma coruna': 'leyma-coruna-dark',
  'monbus obradoiro': 'monbus-obradoiro-dark',
  'ilerna lleida': 'hiopos-lleida',
  'hiopos lleida': 'hiopos-lleida',
  'san pablo burgos': 'san-pablo-burgos',
  'recoletas salud san pablo burgos': 'san-pablo-burgos',
  'rio breogan': 'rio-breogan',
  'cb breogan': 'rio-breogan',
  breogan: 'rio-breogan',
  'leche rio breogan': 'rio-breogan',
  'bc juventus utena': 'bc-juventus-utena',
  'juventus utena': 'bc-juventus-utena',
  'utenos juventus': 'bc-juventus-utena',
  'oses construccion': 'oses-construccion-ardoi',
  'oses construccion ardoi': 'oses-construccion-ardoi',
  ardoi: 'oses-construccion-ardoi',
  'fnb ardoi': 'oses-construccion-ardoi',
  'sparking truth maristas': 'maristas-coruna',
  'maristas coruna': 'maristas-coruna',
  'club maristas coruna': 'maristas-coruna',
  maristas: 'maristas-coruna',
};

const FOOTBALL_ALIASES: Record<string, string> = {
  'malaga cf': 'malaga-cf',
  malaga: 'malaga-cf',
  'malaga club de futbol': 'malaga-cf',
  'antequera cf': 'antequera-cf',
  antequera: 'antequera-cf',
  'marbella fc': 'marbella-fc',
  'fc marbella': 'marbella-fc',
  marbella: 'marbella-fc',
  'juventud de torremolinos cf': 'juventud-torremolinos',
  'juventud torremolinos cf': 'juventud-torremolinos',
  'juventud de torremolinos': 'juventud-torremolinos',
  'juventud torremolinos': 'juventud-torremolinos',
  'cd estepona': 'cd-estepona',
  'fc barcelona': 'fc-barcelona',
  barcelona: 'fc-barcelona',
  barca: 'fc-barcelona',
  'real madrid': 'real-madrid',
  'real madrid cf': 'real-madrid',
  'atletico de madrid': 'atletico-madrid',
  'atletico madrid': 'atletico-madrid',
  'club atletico de madrid': 'atletico-madrid',
  'atletico madrid b': 'atletico-madrid',
  'atletico madrileno': 'atletico-madrid',
  'elche cf': 'elche-cf',
  elche: 'elche-cf',
  'deportivo alaves': 'deportivo-alaves',
  alaves: 'deportivo-alaves',
  'real betis': 'real-betis',
  'real betis balompie': 'real-betis',
  betis: 'real-betis',
  'rayo vallecano': 'rayo-vallecano',
  'ca osasuna': 'ca-osasuna',
  osasuna: 'ca-osasuna',
  'valencia cf': 'valencia-cf',
  valencia: 'valencia-cf',
  'getafe cf': 'getafe-cf',
  getafe: 'getafe-cf',
  celta: 'rc-celta',
  'rc celta': 'rc-celta',
  'rc celta de vigo': 'rc-celta',
  'celta de vigo': 'rc-celta',
  'sevilla fc': 'sevilla-fc',
  sevilla: 'sevilla-fc',
  'athletic club': 'athletic-club',
  'athletic bilbao': 'athletic-club',
  'real sociedad': 'real-sociedad',
  'villarreal cf': 'villarreal-cf',
  villarreal: 'villarreal-cf',
  'rcd espanyol': 'rcd-espanyol',
  'rcd espanyol barcelona': 'rcd-espanyol',
  espanyol: 'rcd-espanyol',
  'levante ud': 'levante-ud',
  'ce europa': 'ce-europa',
  'cda aguilas fc': 'cda-aguilas',
  'aguilas fc': 'cda-aguilas',
  'real madrid b': 'real-madrid-b',
  'real madrid castilla': 'real-madrid-b',
  'villarreal cf b': 'villarreal-cf-b',
  'villarreal b': 'villarreal-cf-b',
  'hercules de alicante cf': 'hercules-cf',
  'hercules cf': 'hercules-cf',
  hercules: 'hercules-cf',
  'algeciras cf': 'algeciras-cf',
  'real zaragoza': 'real-zaragoza',
  'ue sant andreu': 'ue-sant-andreu',
  'sant andreu': 'ue-sant-andreu',
  'cd teruel': 'cd-teruel',
  'sd huesca': 'sd-huesca',
  'gimnastic de tarragona': 'gimnastic-tarragona',
  'nastic de tarragona': 'gimnastic-tarragona',
  'ud ibiza': 'ud-ibiza',
  'ad alcorcon': 'alcorcon-cf',
  alcorcon: 'alcorcon-cf',
  'real jaen cf': 'real-jaen',
  'real jaen': 'real-jaen',
  'cf rayo majadahonda': 'rayo-majadahonda',
  'rayo majadahonda': 'rayo-majadahonda',
  'ciudad lucena': 'ciudad-lucena',
  'ciudad de lucena': 'ciudad-lucena',
  'cd ciudad de lucena': 'ciudad-lucena',
  'puente genil': 'puente-genil',
  'puente genil fc': 'puente-genil',
  'salerm puente genil': 'puente-genil',
  'cd badajoz': 'cd-badajoz',
  'ca antoniano': 'ca-antoniano',
  'club atletico antoniano': 'ca-antoniano',
  xerez: 'xerez-cd',
  'xerez cd': 'xerez-cd',
  'cd don benito': 'cd-don-benito',
  'don benito': 'cd-don-benito',
  'sevilla atletico': 'sevilla-atletico',
  'tenerife b': 'tenerife-b',
  'cd tenerife b': 'tenerife-b',
  tamaraceite: 'ud-tamaraceite',
  'ud tamaraceite': 'ud-tamaraceite',
  'linares deportivo': 'linares-deportivo',
};

const isBasketballSport = (sport?: string | null): boolean =>
  /baloncesto|basket/i.test(sport ?? '');

export function resolveClubCrest(teamName: string, sport?: string | null): ClubCrestInfo | null {
  const key = normalize(teamName);
  if (!key) return null;
  const basket = isBasketballSport(sport);
  const slug = basket
    ? BASKETBALL_ALIASES[key] ?? FOOTBALL_ALIASES[key]
    : FOOTBALL_ALIASES[key] ?? BASKETBALL_ALIASES[key];
  if (!slug) return null;
  const logoUrl = CREST_URL_BY_SLUG[slug];
  if (!logoUrl) return null;
  return {
    slug,
    name: teamName.trim(),
    logoUrl,
    accentHsl: CLUB_ACCENTS[slug] ?? '152 68% 44%',
  };
}

/**
 * Resolves both verified club crests for a team matchup ("Home vs Away").
 * Returns null whenever either club lacks a verified crest so the caller falls
 * back cleanly to the discipline photograph (grass + ball, court, etc.).
 */
export function resolveSportsMatchupCrests(
  title?: string | null,
  teams?: string | null,
  sport?: string | null,
): SportsMatchupCrests | null {
  const candidates = [teams, title].filter((v): v is string => Boolean(v?.trim()));
  for (const raw of candidates) {
    const parts = raw.split(/\s+(?:vs\.?|v\.?|contra|-|–|—)\s+/i).map((p) => p.trim()).filter(Boolean);
    if (parts.length !== 2) continue;
    const home = resolveClubCrest(parts[0], sport);
    const away = resolveClubCrest(parts[1], sport);
    if (home && away) {
      return { home, away };
    }
  }
  return null;
}