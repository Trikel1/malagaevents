// Shared types for the modular ingestion engine (Phase 2A).
// This module DOES NOT touch sync-events, sync-sports or scrape-pharmacies.

export type CanonicalEvent = {
  title: string;
  description?: string | null;
  startAt: string; // ISO 8601 with timezone offset (Europe/Madrid)
  endAt?: string | null;
  timezone: "Europe/Madrid";
  venueName?: string | null;
  venueAddress?: string | null;
  locality: string;
  category?: string | null;
  imageUrl?: string | null;
  sourceUrl: string;
  ticketUrl?: string | null;
  priceText?: string | null;
  /** Stable identifier issued by the source (e.g. ID_EVENTO in the Málaga CSV). */
  externalId?: string | null;
  /** Free-form organizer/promoter name. */
  organizer?: string | null;
  /**
   * True when `startAt` does NOT reflect an explicit clock time from the
   * source (e.g. the CSV only carried a date). Consumers should render
   * "Hora por confirmar" instead of an HH:mm value. Additive/optional: the
   * UI already treats midnight-UTC as the same sentinel.
   */
  timeAssumed?: boolean;
  raw?: unknown;
};

export type EventSourceRow = {
  id: string;
  slug: string;
  name: string;
  kind: string | null;
  base_url: string | null;
  adapter_key: string | null;
  locality_slug: string | null;
  category_hints: string[] | null;
  priority: number | null;
  enabled: boolean;
  schedule_cron: string | null;
  robots_ok: boolean;
  notes: string | null;
  write_confirmed_at?: string | null;
  write_confirmed_by?: string | null;
  consecutive_errors?: number;
};

export type RunStatus = "running" | "success" | "partial" | "error";

export type RunSummary = {
  runId: string;
  sourceId: string;
  status: RunStatus;
  inserted: number;
  updated: number;
  skippedDupes: number;
  errors: number;
  durationMs: number;
  dryRun: boolean;
  preview?: CanonicalEvent[];
};

export type AdapterContext = {
  source: EventSourceRow;
  dryRun: boolean;
  logger: {
    info: (msg: string, extra?: Record<string, unknown>) => void;
    warn: (msg: string, extra?: Record<string, unknown>) => void;
    error: (msg: string, extra?: Record<string, unknown>) => void;
  };
};

export type SourceAdapter = {
  key: string;
  name: string;
  fetchEvents: (ctx: AdapterContext) => Promise<CanonicalEvent[]>;
};

export type IngestionStage =
  | "auth"
  | "load_source"
  | "fetch"
  | "parse"
  | "normalize"
  | "dedupe"
  | "upsert"
  | "finalize";
