import { describe, it, expect, vi } from 'vitest';

// The edge entrypoint imports the client from a URL; stub it (no network).
vi.mock('https://esm.sh/@supabase/supabase-js@2.45.4', () => ({ createClient: () => null }));
vi.mock('../../supabase/functions/_shared/security.ts', () => ({ getAllHeaders: () => ({}) }));
// Loaded through a non-literal path so the app typecheck does not pull the
// Deno edge entrypoint (Deno globals, URL imports) into the browser project.
const ENTRY = '../../supabase/functions/scrape-source/index';
type Mod = {
  findExistingEvent: (...a: unknown[]) => Promise<{ id: string } | null>;
  applyResolvedIds: (row: Record<string, unknown>, v: unknown, l: unknown) => Record<string, unknown>;
  buildSourceHealthPatch: (status: 'success' | 'partial' | 'error' | 'running', consecutiveErrors: number, finishedAt: string) => Record<string, string | number>;
  finishRun: (...a: unknown[]) => Promise<void>;
};
const mod = (await import(/* @vite-ignore */ ENTRY)) as Mod;
const { findExistingEvent, applyResolvedIds, buildSourceHealthPatch, finishRun } = mod;
import { mapCategory } from '../../supabase/functions/_shared/adapters/fycma';

type Row = { id: string; content_hash: string | null; dedupe_key: string | null; source_id?: string; external_id?: string };

/** Minimal in-memory stand-in for the events query builder (eq/gte/lte/limit/maybeSingle). */
function fakeDb(rows: Row[]) {
  const calls: Array<Record<string, unknown>> = [];
  return {
    calls,
    from() {
      const filters: Record<string, unknown> = {};
      const q = {
        select: () => q,
        eq: (k: string, v: unknown) => { filters[k] = v; return q; },
        gte: () => q, lte: () => q, limit: () => q,
        maybeSingle: async () => {
          calls.push({ ...filters });
          const hit = rows.find((r) => Object.entries(filters).every(([k, v]) => (r as Record<string, unknown>)[k] === v));
          return { data: hit ? { id: hit.id, content_hash: hit.content_hash, dedupe_key: hit.dedupe_key } : null };
        },
      };
      return q;
    },
  };
}

const ev = (over: Record<string, unknown> = {}) => ({
  title: 'Revolver', startAt: '2026-12-12T20:00:00.000Z', timezone: 'Europe/Madrid' as const,
  locality: 'malaga', sourceUrl: 'https://fycma.com/evento/revolver/', externalId: '101', ...over,
});

const SRC = 'src-fycma';
const existing: Row = { id: 'evt-uuid-1', content_hash: 'h', dedupe_key: 'old-key', source_id: SRC, external_id: '101' };

describe('scrape-source identity', () => {
  it('FYCMA reschedule with same externalId returns the same event UUID', async () => {
    const db = fakeDb([existing]);
    const moved = ev({ startAt: '2027-01-20T19:00:00.000Z', title: 'Revolver (nueva fecha)' });
    const r = await findExistingEvent(db, moved as never, null, 'new-key', { adapterKey: 'fycma', sourceId: SRC });
    expect(r?.id).toBe('evt-uuid-1');
    expect(db.calls[0]).toEqual({ source_id: SRC, external_id: '101' });
  });

  it('FYCMA lookup is scoped to its own source_id', async () => {
    const db = fakeDb([{ ...existing, source_id: 'other-source' }]);
    const r = await findExistingEvent(db, ev() as never, null, 'new-key', { adapterKey: 'fycma', sourceId: SRC });
    expect(r).toBeNull();
  });

  it('other adapters never use external_id and keep dedupe_key lookup', async () => {
    const db = fakeDb([existing]);
    const r = await findExistingEvent(db, ev() as never, null, 'new-key', { adapterKey: 'ayto-malaga-csv', sourceId: SRC });
    expect(r).toBeNull();
    expect(db.calls.every((c) => !('external_id' in c))).toBe(true);
    expect(db.calls[0]).toEqual({ dedupe_key: 'new-key' });
  });

  it('FYCMA without externalId falls back to dedupe_key', async () => {
    const db = fakeDb([existing]);
    const r = await findExistingEvent(db, ev({ externalId: null }) as never, null, 'old-key', { adapterKey: 'fycma', sourceId: SRC });
    expect(r?.id).toBe('evt-uuid-1');
    expect(db.calls[0]).toEqual({ dedupe_key: 'old-key' });
  });

  it('persists venue_id/location_id only when resolvers returned IDs', () => {
    expect(applyResolvedIds({}, 'venue-1', 'loc-1')).toEqual({ venue_id: 'venue-1', location_id: 'loc-1' });
    expect(applyResolvedIds({}, null, undefined)).toEqual({});
    expect(applyResolvedIds({}, '', 'loc-1')).toEqual({ location_id: 'loc-1' });
  });
});

describe('FYCMA canonical categories restored', () => {
  it('festival → festivals, deporte → sports', () => {
    expect(mapCategory([{ name: 'Festival' }])).toBe('festivals');
    expect(mapCategory([{ name: 'Deporte' }])).toBe('sports');
  });
});

describe('scrape-source health tracking', () => {
  it('records a clean run and resets the consecutive error count', () => {
    expect(buildSourceHealthPatch('success', 3, '2026-11-05T12:00:00.000Z')).toEqual({
      last_success_at: '2026-11-05T12:00:00.000Z',
      consecutive_errors: 0,
    });
  });

  it('records partial and failed runs without advancing last success', () => {
    expect(buildSourceHealthPatch('partial', 2, '2026-11-05T12:00:00.000Z')).toEqual({
      last_error_at: '2026-11-05T12:00:00.000Z',
      consecutive_errors: 3,
    });
    expect(buildSourceHealthPatch('error', 0, '2026-11-05T12:00:00.000Z')).toEqual({
      last_error_at: '2026-11-05T12:00:00.000Z',
      consecutive_errors: 1,
    });
  });

  it('writes run completion and source health for the same source', async () => {
    const updates: Array<{ table: string; values: Record<string, unknown>; filter?: [string, unknown] }> = [];
    const db = {
      from(table: string) {
        return {
          update(values: Record<string, unknown>) {
            const record = { table, values } as typeof updates[number];
            updates.push(record);
            return {
              eq: async (column: string, value: unknown) => { record.filter = [column, value]; return { error: null }; },
            };
          },
        };
      },
    };

    await finishRun(db, 'source-1', 2, 'run-1', {
      status: 'success', inserted: 1, updated: 0, skippedDupes: 0, errors: 0, durationMs: 25,
    });

    expect(updates).toHaveLength(2);
    expect(updates[0]).toMatchObject({
      table: 'event_source_runs',
      values: { status: 'success', inserted: 1 },
      filter: ['id', 'run-1'],
    });
    expect(updates[1]).toMatchObject({
      table: 'event_sources',
      values: { consecutive_errors: 0 },
      filter: ['id', 'source-1'],
    });
    expect(updates[1].values.last_success_at).toEqual(expect.any(String));
  });
});
