/**
 * Copia datos PÚBLICOS de producción a STAGING para probar con contenido real.
 *
 *   npm run staging:seed              → copia (upsert por id)
 *   npm run staging:seed -- --reset   → vacía antes las tablas de datos de staging (recomendado la
 *                                       primera vez: las migraciones crean municipios, recintos y
 *                                       fuentes con ids distintos a los de producción). El TRUNCATE
 *                                       CASCADE también vacía favoritos, entradas y alias de staging.
 *   npm run staging:seed -- --dry-run → solo lee producción y muestra cuántas filas copiaría
 *
 * Después de copiar se regeneran los alias de recintos ejecutando el bloque de alias de la
 * migración 20260714105546 (idempotente), ahora sobre los ids reales de producción.
 *
 * Producción se LEE (nunca se escribe) con la clave pública de `.env`, así que el RLS decide qué
 * filas salen: nunca usuarios, favoritos, entradas ni tokens. La configuración de fuentes, que la
 * clave pública no ve, solo se copia si defines PROD_READ_SERVICE_ROLE_KEY, y únicamente para las
 * tablas de CONFIG_TABLES. Staging se escribe con STAGING_SERVICE_ROLE_KEY (de .env.staging.local).
 *
 * Las claves foráneas se leen de src/integrations/supabase/types.ts: si una fila apunta a algo que
 * no se ha copiado (usuarios, ejecuciones de ingesta…), esa columna se deja a NULL.
 */
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { PROD_PROJECT_REF, assertNotProduction } from './guard.mjs';

type Row = Record<string, unknown>;
type Spec = { table: string; filter?: string; needsServiceKey?: boolean };

const DRY_RUN = process.argv.includes('--dry-run');
const RESET = process.argv.includes('--reset');
const ALIAS_MIGRATION = 'supabase/migrations/20260714105546_97e86133-2a21-4111-9d1f-50f22ea0f238.sql';
const DAY = 864e5;
const isoDaysAgo = (d: number) => new Date(Date.now() - d * DAY).toISOString();
const dateDaysAgo = (d: number) => isoDaysAgo(d).slice(0, 10);

/** Tablas que solo se leen con PROD_READ_SERVICE_ROLE_KEY. Lista cerrada: nada de usuarios. */
const CONFIG_TABLES = new Set(['locality_aliases', 'venue_aliases', 'event_sources', 'scraping_sources']);

/** Orden de copia: padres antes que hijos. */
const SPECS: Spec[] = [
  { table: 'municipalities' },
  { table: 'municipality_aliases' },
  { table: 'locations' },
  { table: 'locality_aliases', needsServiceKey: true },
  { table: 'venues' },
  { table: 'venue_aliases', needsServiceKey: true },
  { table: 'event_sources', needsServiceKey: true },
  { table: 'events' },
  { table: 'event_occurrences' },
  { table: 'sports_sources' },
  { table: 'scraping_sources', needsServiceKey: true },
  { table: 'sports_entities' },
  { table: 'sports_venues' },
  // Volúmenes grandes en producción: solo una ventana reciente.
  { table: 'sports_events', filter: `start_datetime=gte.${isoDaysAgo(30)}` },
  { table: 'pharmacies_directory' },
  { table: 'pharmacies_guard', filter: `date_to=gte.${dateDaysAgo(14)}` },
];


// ── Configuración y protecciones ────────────────────────────────────────────

function readDotEnv(path: string): Record<string, string> {
  const out: Record<string, string> = {};
  for (const line of readFileSync(path, 'utf8').split('\n')) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*"?([^"\n]*)"?\s*$/);
    if (m) out[m[1]] = m[2];
  }
  return out;
}

const prodEnv = readDotEnv('.env');
const PROD_URL = prodEnv.VITE_SUPABASE_URL;
const PROD_ANON = prodEnv.VITE_SUPABASE_PUBLISHABLE_KEY;
if (!PROD_URL?.includes(PROD_PROJECT_REF) || !PROD_ANON) {
  throw new Error('.env no contiene la configuración pública de producción esperada.');
}

const stagingEnv = readDotEnv('.env.staging.local');
const STAGING_URL = stagingEnv.VITE_SUPABASE_URL;
const STAGING_KEY = stagingEnv.STAGING_SERVICE_ROLE_KEY;
const PROD_READ_KEY = stagingEnv.PROD_READ_SERVICE_ROLE_KEY || '';
assertNotProduction({ url: STAGING_URL, projectRef: stagingEnv.STAGING_PROJECT_REF, label: 'staging:seed' });
if (!DRY_RUN && !STAGING_KEY) throw new Error('Falta STAGING_SERVICE_ROLE_KEY en .env.staging.local.');

// ── Claves foráneas desde los tipos generados ───────────────────────────────

type Fk = { column: string; refTable: string };
function parseForeignKeys(): { fks: Record<string, Fk[]>; views: Set<string> } {
  const src = readFileSync('src/integrations/supabase/types.ts', 'utf8');
  const publicSchema = src.slice(src.indexOf('public: {'));
  const [tablesPart, rest] = publicSchema.split('\n    Views: {');
  const viewsPart = rest?.split('\n    Functions: {')[0] ?? '';
  const views = new Set([...viewsPart.matchAll(/\n {6}([a-z_]+): \{\n {8}Row:/g)].map((m) => m[1]));
  const fks: Record<string, Fk[]> = {};
  for (const m of tablesPart.matchAll(/\n {6}([a-z_]+): \{\n {8}Row:[\s\S]*?Relationships: \[([\s\S]*?)\n {8}\]/g)) {
    fks[m[1]] = [...m[2].matchAll(/columns: \["([a-z_]+)"\][\s\S]*?referencedRelation: "([a-z_]+)"/g)].map((r) => ({
      column: r[1],
      refTable: r[2],
    }));
  }
  return { fks, views };
}

// ── HTTP ────────────────────────────────────────────────────────────────────

async function readAll(spec: Spec): Promise<Row[] | null> {
  let key = PROD_ANON;
  if (spec.needsServiceKey) {
    if (!CONFIG_TABLES.has(spec.table)) throw new Error(`Tabla no permitida con clave de servicio: ${spec.table}`);
    if (!PROD_READ_KEY) return null;
    key = PROD_READ_KEY;
  }
  // Paginación por cursor (id > último) en vez de OFFSET: las páginas profundas con OFFSET
  // superan el statement timeout de producción en tablas grandes.
  const rows: Row[] = [];
  let lastId: string | null = null;
  let pageSize = 1000;
  for (let retries = 0; ; ) {
    const qs = ['select=*', 'order=id', `limit=${pageSize}`, spec.filter, lastId && `id=gt.${lastId}`]
      .filter(Boolean)
      .join('&');
    const res = await fetch(`${PROD_URL}/rest/v1/${spec.table}?${qs}`, {
      method: 'GET',
      headers: { apikey: key, Authorization: `Bearer ${key}` },
    });
    if (!res.ok) {
      const body = await res.text();
      // Timeout o error transitorio: página más pequeña, espera y reintenta (máx. 4 veces).
      if ((res.status >= 500 || body.includes('57014')) && retries < 4) {
        retries++;
        pageSize = Math.max(100, Math.floor(pageSize / 2));
        await new Promise((r) => setTimeout(r, 1000 * retries));
        continue;
      }
      throw new Error(`Lectura de ${spec.table} en producción: HTTP ${res.status} ${body.slice(0, 200)}`);
    }
    retries = 0;
    const page = (await res.json()) as Row[];
    rows.push(...page);
    if (page.length < pageSize) return rows;
    lastId = page[page.length - 1].id as string;
  }
}

async function upsert(table: string, rows: Row[]): Promise<{ ok: boolean; status: number; body: string }> {
  const res = await fetch(`${STAGING_URL}/rest/v1/${table}?on_conflict=id`, {
    method: 'POST',
    headers: {
      apikey: STAGING_KEY,
      Authorization: `Bearer ${STAGING_KEY}`,
      'Content-Type': 'application/json',
      Prefer: 'resolution=merge-duplicates,return=minimal',
    },
    body: JSON.stringify(rows),
  });
  return { ok: res.ok, status: res.status, body: res.ok ? '' : await res.text() };
}

// ── Copia ───────────────────────────────────────────────────────────────────

/** Ordena filas con autorreferencia para que el padre se inserte antes que el hijo. */
function orderSelfReferences(rows: Row[], selfCols: string[]): Row[] {
  if (!selfCols.length) return rows;
  const pending = new Map(rows.map((r) => [r.id as string, r]));
  const done = new Set<string>();
  const out: Row[] = [];
  while (pending.size) {
    const before = pending.size;
    for (const [id, r] of pending) {
      if (selfCols.every((c) => !r[c] || done.has(r[c] as string) || !pending.has(r[c] as string))) {
        out.push(r);
        done.add(id);
        pending.delete(id);
      }
    }
    if (pending.size === before) {
      // Ciclo: rompe las referencias restantes.
      for (const r of pending.values()) {
        selfCols.forEach((c) => (r[c] = null));
        out.push(r);
      }
      break;
    }
  }
  return out;
}

async function writeTable(table: string, input: Row[], warnings: string[]): Promise<{ writtenIds: Set<string>; failed: number }> {
  // Columnas GENERATED o inexistentes en staging: se detectan con el error de Postgres y se omiten.
  const dropped = new Set<string>();
  const strip = (r: Row) => Object.fromEntries(Object.entries(r).filter(([k]) => !dropped.has(k)));
  const writtenIds = new Set<string>();
  let failed = 0;

  const tryBatch = async (batch: Row[]): Promise<boolean> => {
    for (let attempt = 0; attempt < 10; attempt++) {
      const res = await upsert(table, batch.map(strip));
      if (res.ok) return true;
      // Columna generada o inexistente en staging (deriva de esquema): se quita y se reintenta.
      const col =
        res.body.match(/non-DEFAULT value into column \\?"([a-z_]+)\\?"/)?.[1] ??
        res.body.match(/Could not find the '([a-z_]+)' column/)?.[1];
      if (col && !dropped.has(col)) {
        dropped.add(col);
        warnings.push(`${table}.${col}: omitida (${res.body.includes('non-DEFAULT') ? 'generada' : 'no existe en staging'})`);
        continue;
      }
      if (batch.length === 1 && failed < 3) {
        warnings.push(`${table} id=${batch[0].id}: HTTP ${res.status} ${res.body.slice(0, 200)}`);
      }
      return false;
    }
    return false;
  };

  for (let i = 0; i < input.length; i += 500) {
    const batch = input.slice(i, i + 500);
    if (await tryBatch(batch)) {
      batch.forEach((r) => writtenIds.add(r.id as string));
      continue;
    }
    // Un lote falló: fila a fila para aislar las problemáticas.
    for (const row of batch) {
      if (await tryBatch([row])) writtenIds.add(row.id as string);
      else failed++;
    }
  }
  return { writtenIds, failed };
}

/** Ejecuta SQL en STAGING con el CLI (--remote explícito; nunca el proyecto enlazado). */
function runStagingSql(label: string, sql: string) {
  const ref = new URL(STAGING_URL).hostname.split('.')[0];
  assertNotProduction({ url: STAGING_URL, projectRef: ref, label: `staging:seed ${label}` });
  console.log(`▶ ${label}`);
  // Por archivo: un SQL que empieza por "--" (comentario) se tomaría como una opción del CLI.
  const dir = mkdtempSync(join(tmpdir(), 'staging-sql-'));
  const file = join(dir, 'query.sql');
  writeFileSync(file, sql);
  try {
    const res = spawnSync('supabase', ['db', 'query', `--remote=${ref}`, '-f', file], {
      stdio: ['inherit', 'pipe', 'inherit'],
    });
    if (res.status !== 0) throw new Error(`Falló "${label}" en staging (código ${res.status}).`);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

async function main() {
  const { fks, views } = parseForeignKeys();
  const copiedIds = new Map<string, Set<string>>();
  const copiedTables = new Set(SPECS.map((s) => s.table));
  const warnings: string[] = [];

  console.log(`Producción (solo lectura): ${PROD_PROJECT_REF}`);
  console.log(`Staging (escritura):       ${new URL(STAGING_URL).hostname}${DRY_RUN ? '  [DRY RUN: no se escribe]' : ''}\n`);

  if (RESET && !DRY_RUN) {
    const tables = SPECS.filter((s) => !s.needsServiceKey || PROD_READ_KEY).map((s) => `public.${s.table}`);
    runStagingSql('Vaciando tablas de datos de staging', `TRUNCATE ${tables.join(', ')} CASCADE;`);
  }

  for (const spec of SPECS) {
    const rows = await readAll(spec);
    if (rows === null) {
      console.log(`${spec.table.padEnd(22)} omitida (requiere PROD_READ_SERVICE_ROLE_KEY)`);
      copiedTables.delete(spec.table);
      continue;
    }

    // Anula claves foráneas que apuntan a filas no copiadas.
    const tableFks = (fks[spec.table] ?? []).filter((fk) => !views.has(fk.refTable));
    const selfCols = tableFks.filter((fk) => fk.refTable === spec.table).map((fk) => fk.column);
    const ownIds = new Set(rows.map((r) => r.id as string));
    let nulled = 0;
    for (const row of rows) {
      for (const fk of tableFks) {
        const value = row[fk.column];
        if (value == null) continue;
        const valid =
          fk.refTable === spec.table ? ownIds : copiedTables.has(fk.refTable) ? copiedIds.get(fk.refTable) : undefined;
        if (!valid?.has(value as string)) {
          row[fk.column] = null;
          nulled++;
        }
      }
    }
    const ordered = orderSelfReferences(rows, selfCols);

    if (DRY_RUN) {
      copiedIds.set(spec.table, ownIds);
      console.log(`${spec.table.padEnd(22)} ${String(rows.length).padStart(6)} filas${nulled ? `  (${nulled} FK a NULL)` : ''}`);
      continue;
    }

    const { writtenIds, failed } = await writeTable(spec.table, ordered, warnings);
    copiedIds.set(spec.table, writtenIds);
    console.log(
      `${spec.table.padEnd(22)} ${String(writtenIds.size).padStart(6)} copiadas` +
        (failed ? `, ${failed} fallidas` : '') +
        (nulled ? `  (${nulled} FK a NULL)` : ''),
    );
  }

  if (warnings.length) console.log(`\nAvisos:\n- ${warnings.join('\n- ')}`);

  if (!DRY_RUN && !PROD_READ_KEY) {
    // Sin la clave de lectura no se copian los alias de producción: se regeneran los de la migración.
    const migration = readFileSync(ALIAS_MIGRATION, 'utf8');
    const block = migration.slice(migration.indexOf('-- ── 5. Aliases'));
    if (!block.startsWith('-- ── 5. Aliases')) throw new Error(`No encuentro el bloque de alias en ${ALIAS_MIGRATION}`);
    runStagingSql('Regenerando alias de recintos', block);
  }
}

main().catch((err) => {
  console.error(`\n✖ ${err instanceof Error ? err.message : err}`);
  process.exit(1);
});
