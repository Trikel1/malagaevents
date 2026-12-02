// Pure decision function: given a canonical event and the existing DB row (if any),
// return the action to take. Isolated from Supabase so vitest can drive it directly.

import type { CanonicalSportsEvent } from "./types.ts";
import { computeFingerprint, computePayloadHash } from "./fingerprint.ts";

export type ExistingRow = {
  id: string;
  raw_payload_hash: string | null;
  missed_syncs: number | null;
  status: string | null;
} | null;

export type UpsertDecision =
  | { action: "insert"; hash: string; fingerprint: string }
  | { action: "update"; hash: string; fingerprint: string; id: string }
  | { action: "unchanged"; id: string };

export async function decideUpsert(
  ev: CanonicalSportsEvent,
  existing: ExistingRow,
): Promise<UpsertDecision> {
  const hash = await computePayloadHash(ev);
  const fp = computeFingerprint(ev);
  if (!existing) return { action: "insert", hash, fingerprint: fp };
  if (existing.raw_payload_hash === hash && existing.status !== "cancelled_or_unpublished"
      && existing.status !== "missing_from_feed") {
    return { action: "unchanged", id: existing.id };
  }
  return { action: "update", hash, fingerprint: fp, id: existing.id };
}

/**
 * Given the set of external_ids seen in this run and the rows currently
 * attributed to `source_name`, decide which rows should have their
 * missed_syncs bumped and which should be marked as cancelled.
 *
 *   - JSON adapter → threshold 3, target status `cancelled_or_unpublished`
 *   - ICS  adapter → threshold 2, target status `missing_from_feed`
 */
export function decideDeactivations(
  seenKeys: Set<string>,
  candidates: Array<{ id: string; key: string; missed_syncs: number | null; status: string | null }>,
  threshold: number,
  targetStatus: "cancelled_or_unpublished" | "missing_from_feed",
): Array<{ id: string; nextMissed: number; nextStatus: string | null }> {
  const out: Array<{ id: string; nextMissed: number; nextStatus: string | null }> = [];
  for (const row of candidates) {
    // Rows with neither external_id nor fingerprint belong to the AI/legacy
    // sync-sports pipeline; normalized sync must never deactivate them.
    if (!row.key || row.key === "ext:" || row.key === "fp:") continue;
    if (seenKeys.has(row.key)) continue;
    const nextMissed = (row.missed_syncs ?? 0) + 1;
    const nextStatus = nextMissed >= threshold ? targetStatus : row.status;
    out.push({ id: row.id, nextMissed, nextStatus });
  }
  return out;
}

export function chunkArray<T>(items: T[], size = 100): T[][] {
  if (items.length === 0) return [];
  const out: T[][] = [];
  for (let i = 0; i < items.length; i += size) {
    out.push(items.slice(i, i + size));
  }
  return out;
}

export interface DeactivationGroup {
  nextMissed: number;
  nextStatus: string | null;
  ids: string[];
}

/**
 * Group deactivation decisions by (nextMissed, nextStatus) so callers issue one
 * batched `UPDATE ... WHERE id IN (...)` per distinct target state instead of
 * one query per row.
 */
export function groupDeactivationUpdates(
  decisions: Array<{ id: string; nextMissed: number; nextStatus: string | null }>,
): DeactivationGroup[] {
  const buckets = new Map<string, DeactivationGroup>();
  for (const d of decisions) {
    const key = `${d.nextMissed}::${d.nextStatus ?? ""}`;
    const bucket = buckets.get(key);
    if (bucket) {
      bucket.ids.push(d.id);
    } else {
      buckets.set(key, { nextMissed: d.nextMissed, nextStatus: d.nextStatus, ids: [d.id] });
    }
  }
  return Array.from(buckets.values());
}

export interface ComparableSportsRow {
  title: string | null;
  sport_category: string | null;
  teams: string | null;
  start_datetime: string | null;
  start_date: string | null;
  venue_name: string | null;
  city: string | null;
  address?: string | null;
  tickets_url?: string | null;
  image_url?: string | null;
  competition?: string | null;
  price_info?: string | null;
  status?: string | null;
  missed_syncs?: number | null;
}

function normVal(v: string | null | undefined): string {
  return (v ?? "").trim();
}

function sameInstant(a: string | null | undefined, b: string | null | undefined): boolean {
  if (!a && !b) return true;
  if (!a || !b) return false;
  const ta = Date.parse(a);
  const tb = Date.parse(b);
  if (Number.isNaN(ta) || Number.isNaN(tb)) return a === b;
  return ta === tb;
}

/**
 * Returns true only when a freshly scraped row differs semantically from the
 * stored row (or needs to be resurrected from a non-scheduled / missed state).
 * Skipping full-row ON CONFLICT upserts for unchanged rows avoids index bloat
 * and WAL churn on hourly sync runs.
 */
export function hasSportsRowChanged(
  existing: ComparableSportsRow | null | undefined,
  candidate: ComparableSportsRow,
): boolean {
  if (!existing) return true;
  if (existing.status !== (candidate.status ?? "scheduled")) return true;
  if ((existing.missed_syncs ?? 0) !== 0) return true;
  if (normVal(existing.title) !== normVal(candidate.title)) return true;
  if (normVal(existing.sport_category) !== normVal(candidate.sport_category)) return true;
  if (normVal(existing.teams) !== normVal(candidate.teams)) return true;
  if (!sameInstant(existing.start_datetime, candidate.start_datetime)) return true;
  if (normVal(existing.start_date) !== normVal(candidate.start_date)) return true;
  if (normVal(existing.venue_name) !== normVal(candidate.venue_name)) return true;
  if (normVal(existing.city) !== normVal(candidate.city)) return true;
  if (normVal(existing.address) !== normVal(candidate.address)) return true;
  if (normVal(existing.tickets_url) !== normVal(candidate.tickets_url)) return true;
  if (normVal(existing.image_url) !== normVal(candidate.image_url)) return true;
  if (normVal(existing.competition) !== normVal(candidate.competition)) return true;
  if (normVal(existing.price_info) !== normVal(candidate.price_info)) return true;
  return false;
}
