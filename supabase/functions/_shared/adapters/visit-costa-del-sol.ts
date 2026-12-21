// Visit Costa del Sol (adapter_key: visit-costa-del-sol).
//
// Source: https://www.visitacostadelsol.com/agenda
// Robots.txt: allow-all (no Disallow, only Sitemap). Terms: reuse permitted
// citing the source (aviso legal). Adapter stores `sourceUrl` on every event.
//
// Fetch strategy:
//   1. Fetch the "art" sitemap
//      (https://www.visitacostadelsol.com/base/sitemap/?site=art&idi=es) — a
//      plain XML index of every `/agenda/<slug>-p<n>` detail URL.
//   2. For each URL (bounded to 20/run), Firecrawl the detail page with
//      `waitFor:3000` (required — the site injects the event card via JS)
//      and parse the markdown for title, locality, date range, description
//      and hero image.
//   3. Emit CanonicalEvent[] with externalId = `vcs-<numericId>` (matches the
//      trailing `-p<n>` fragment; stable across renders).
//
// SAFETY: pure adapter, no writes, no @supabase/supabase-js import.

import type {
  SourceAdapter,
  CanonicalEvent,
  AdapterContext,
} from "../ingestion/types.ts";
import { madridWallTimeToDate } from "../ingestion/dates.ts";
import { safeFetch } from "./lib/http.ts";
import {
  firecrawlScrapePage,
  sleep,
  type FirecrawlDeps,
} from "./lib/firecrawl.ts";
import {
  extractVisitSitemapLinks,
  parseVisitDetailMarkdown,
  type VisitDetail,
} from "./lib/junta-visit.ts";

const SITEMAP_URL =
  "https://www.visitacostadelsol.com/base/sitemap/?site=art&idi=es";
const DEFAULT_LIMIT = 20;
const DETAIL_DELAY_MS = 600;
const DETAIL_CONCURRENCY = 4;

export type XmlGetter = (url: string) => Promise<string>;

export interface VisitBuildDeps {
  firecrawl: FirecrawlDeps;
  sitemapGet?: XmlGetter;
  sitemapUrl?: string;
  limit?: number;
  detailDelayMs?: number;
  logger?: AdapterContext["logger"];
}

export function visitDetailToCanonical(
  detail: VisitDetail,
): CanonicalEvent | null {
  const start = madridWallTimeToDate(
    detail.year,
    detail.month,
    detail.day,
    10,
    0,
  );
  const end = madridWallTimeToDate(
    detail.endYear,
    detail.endMonth,
    detail.endDay,
    22,
    0,
  );
  if (!start) return null;

  return {
    title: detail.title,
    description: detail.descriptionText,
    startAt: start.toISOString(),
    endAt: end ? end.toISOString() : null,
    timezone: "Europe/Madrid",
    venueName: null,
    venueAddress: null,
    locality: detail.locality,
    category: null,
    imageUrl: detail.imageUrl,
    sourceUrl: detail.detailUrl,
    ticketUrl: detail.externalWebsite,
    priceText: null,
    externalId: `vcs-${detail.externalId}`,
    organizer: "Turismo Costa del Sol",
    raw: null,
  };
}

export async function defaultVisitSitemapGet(url: string): Promise<string> {
  const res = await safeFetch(url, {
    accept: "application/xml, text/xml",
    headers: {
      "User-Agent":
        "Mozilla/5.0 (compatible; MalagaEventsBot/1.0; +https://malagaevents.lovable.app)",
    },
    timeoutMs: 30_000,
    maxBytes: 5_000_000,
  });
  if (res.status !== 200) {
    throw new Error(`visit_sitemap_http_${res.status}`);
  }
  return res.body;
}

export async function runVisitCostaDelSol(
  deps: VisitBuildDeps,
): Promise<CanonicalEvent[]> {
  const sitemapGet = deps.sitemapGet ?? defaultVisitSitemapGet;
  const sitemapUrl = deps.sitemapUrl ?? SITEMAP_URL;
  const limit = deps.limit ?? DEFAULT_LIMIT;
  const logger = deps.logger;
  const detailDelay = deps.detailDelayMs ?? DETAIL_DELAY_MS;

  const xml = await sitemapGet(sitemapUrl);
  const items = extractVisitSitemapLinks(xml);
  logger?.info("[visit-costa-del-sol] sitemap", {
    sitemapUrl,
    itemsFound: items.length,
  });

  const bounded = items.slice(0, Math.max(0, limit));
  // Space request starts globally, while allowing slow renders to overlap.
  // The cache belongs to this run only and also shares in-flight requests.
  const pages = new Map<string, ReturnType<typeof firecrawlScrapePage>>();
  let nextStart = 0;
  let nextIndex = 0;
  const canonical: (CanonicalEvent | null)[] = new Array(bounded.length).fill(null);

  const getPage = (url: string) => {
    let page = pages.get(url);
    if (!page) {
      page = firecrawlScrapePage(url, deps.firecrawl);
      pages.set(url, page);
    }
    return page;
  };

  async function worker() {
    while (nextIndex < bounded.length) {
      const i = nextIndex++;
      const item = bounded[i];
      const now = Date.now();
      const start = Math.max(now, nextStart);
      nextStart = start + Math.max(0, detailDelay);
      if (start > now) await sleep(start - now);
      try {
        const page = await getPage(item.detailUrl);
        const parsed = parseVisitDetailMarkdown(page.markdown, item.detailUrl);
        if (!parsed) {
          logger?.warn("[visit-costa-del-sol] parse failed", {
            detailUrl: item.detailUrl,
            externalId: item.externalId,
          });
          continue;
        }
        canonical[i] = visitDetailToCanonical(parsed);
      } catch (e) {
        logger?.warn("[visit-costa-del-sol] detail fetch error", {
          detailUrl: item.detailUrl,
          error: (e as Error).message,
        });
      }
    }
  }
  await Promise.all(Array.from({ length: Math.min(DETAIL_CONCURRENCY, bounded.length) }, worker));

  return canonical.filter((event): event is CanonicalEvent => event !== null);
}

export const visitCostaDelSolAdapter: SourceAdapter = {
  key: "visit-costa-del-sol",
  name: "Visit Costa del Sol",
  fetchEvents: async (ctx) => {
    const denoGlobal = (globalThis as unknown as {
      Deno?: { env: { get(k: string): string | undefined } };
    }).Deno;
    const firecrawlKey = denoGlobal?.env.get("FIRECRAWL_API_KEY");
    if (!firecrawlKey) {
      ctx.logger.warn("[visit-costa-del-sol] FIRECRAWL_API_KEY missing, returning []");
      return [];
    }
    try {
      return await runVisitCostaDelSol({
        firecrawl: {
          apiKey: firecrawlKey,
          timeoutMs: 90_000,
          waitFor: 3000,
          onlyMainContent: false,
        },
        logger: ctx.logger,
      });
    } catch (e) {
      ctx.logger.error("[visit-costa-del-sol] fetch failed", {
        error: (e as Error).message,
      });
      return [];
    }
  },
};
