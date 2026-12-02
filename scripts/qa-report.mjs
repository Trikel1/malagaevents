import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

/*
 * QA runner + report.
 *
 * Local (default):   node scripts/qa-report.mjs
 *   Runs unit tests, production build and every Playwright E2E, then writes
 *   qa-report.md and .qa/*.log.
 *
 * CI part:           QA_PART=<label> QA_STAGES=unit,build,e2e-list node scripts/qa-report.mjs
 *                    QA_PART=<label> QA_STAGES=e2e QA_E2E_ARGS="--project=ipad" node scripts/qa-report.mjs
 *   Runs only the listed stages, writes .qa/<stage>-<label>.log and
 *   .qa/result-<label>.json (no qa-report.md).
 *
 * CI aggregate:      node scripts/qa-report.mjs --aggregate <dir>
 *   Reads every result-*.json below <dir>, writes qa-report.md and fails
 *   unless every stage passed and the E2E parts together ran exactly the
 *   number of tests reported by `playwright test --list`.
 */

const ROOT = process.cwd();
const QA_DIR = path.join(ROOT, '.qa');
const REPORT = path.join(ROOT, 'qa-report.md');

const STAGES = {
  unit: {
    id: 'unit',
    name: 'Tests unitarios',
    command: 'npm',
    args: ['run', 'test'],
  },
  build: {
    id: 'build',
    name: 'Build de producción',
    command: 'npm',
    args: ['run', 'build'],
  },
  'e2e-list': {
    id: 'e2e-list',
    name: 'Inventario E2E',
    command: 'npx',
    args: ['playwright', 'test', '--list'],
  },
  e2e: {
    id: 'e2e',
    name: 'Playwright E2E',
    command: 'npx',
    args: ['playwright', 'test'],
  },
};

const DEFAULT_STAGES = ['unit', 'build', 'e2e'];

function cleanAnsi(text) {
  return text.replace(/\x1B\[[0-?]*[ -/]*[@-~]/g, '');
}

function count(output, label) {
  // Playwright prints its summary last; take the final occurrence.
  const matches = [...output.matchAll(new RegExp(`^\\s*(\\d+)\\s+${label}\\b`, 'gm'))];
  return matches.length ? Number(matches[matches.length - 1][1]) : 0;
}

function extractUnitSummary(output) {
  const tests =
    output.match(/Tests\s+(\d+)\s+passed(?:\s+\((\d+)\))?/) ||
    output.match(/(\d+)\s+passed/);

  const files =
    output.match(/Test Files\s+(\d+)\s+passed(?:\s+\((\d+)\))?/);

  const parts = [];

  if (tests) parts.push(`${tests[1]} tests`);
  if (files) parts.push(`${files[1]} archivos`);

  return parts.length ? parts.join(', ') : 'completado';
}

function e2eCounts(output) {
  return {
    passed: count(output, 'passed'),
    failed: count(output, 'failed'),
    flaky: count(output, 'flaky'),
    skipped: count(output, 'skipped'),
    interrupted: count(output, 'interrupted'),
    didNotRun: count(output, 'did not run'),
  };
}

function formatE2E(c) {
  const parts = [];
  if (c.passed) parts.push(`${c.passed} passed`);
  if (c.failed) parts.push(`${c.failed} failed`);
  if (c.flaky) parts.push(`${c.flaky} flaky`);
  if (c.skipped) parts.push(`${c.skipped} skipped`);
  if (c.interrupted) parts.push(`${c.interrupted} interrupted`);
  if (c.didNotRun) parts.push(`${c.didNotRun} did not run`);
  return parts.length ? parts.join(', ') : 'completado';
}

function extractBuildSummary(output) {
  const match = output.match(/✓ built in ([^\n]+)/);
  return match ? `build en ${match[1].trim()}` : 'build completado';
}

function extractListTotal(output) {
  const match = output.match(/Total:\s+(\d+)\s+tests?\s+in\s+(\d+)\s+files?/);
  return match ? { total: Number(match[1]), files: Number(match[2]) } : null;
}

function warningsFrom(output) {
  const warnings = [];

  if (output.includes('not wrapped in act')) {
    warnings.push('React tests: avisos `act(...)`.');
  }

  if (output.includes('HTMLCanvasElement.prototype.getContext')) {
    warnings.push('jsdom/axe: `HTMLCanvasElement.getContext` no implementado.');
  }

  if (output.includes('React Router Future Flag Warning')) {
    warnings.push('React Router: Future Flag Warning para v7.');
  }

  if (output.includes('Some chunks are larger than 500 kB')) {
    warnings.push('Vite: existe al menos un chunk superior a 500 kB.');
  }

  if (output.includes('Supabase env vars missing')) {
    warnings.push('Generación local del sitemap sin variables Supabase.');
  }

  return warnings;
}

function failureExcerpt(output) {
  const lines = output.split('\n');

  const interesting = lines.filter(line =>
    /FAIL|failed|Error:|Timeout|Expected:|Received:|broken|rotas|invalid|403|500/i.test(line)
  );

  if (interesting.length) {
    return interesting.slice(-40).join('\n');
  }

  return lines.slice(-60).join('\n');
}

function splitArgs(value) {
  return (value || '').split(/\s+/).filter(Boolean);
}

function runStage(stage, part) {
  const label = part ? `${stage.name} [${part}]` : stage.name;
  const args = stage.id === 'e2e'
    ? [...stage.args, ...splitArgs(process.env.QA_E2E_ARGS)]
    : stage.args;

  console.log(`\n━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━`);
  console.log(`▶ ${label}`);
  console.log(`  ${stage.command} ${args.join(' ')}`);
  console.log(`━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n`);

  const started = Date.now();

  const result = spawnSync(stage.command, args, {
    cwd: ROOT,
    encoding: 'utf8',
    env: {
      ...process.env,
      FORCE_COLOR: '0',
    },
    maxBuffer: 1024 * 1024 * 100,
  });

  const stdout = cleanAnsi(result.stdout || '');
  const stderr = cleanAnsi(result.stderr || '');
  const combined = `${stdout}${stderr ? `\n${stderr}` : ''}`.trim();

  const logName = part ? `${stage.id}-${part}.log` : `${stage.id}.log`;
  fs.writeFileSync(path.join(QA_DIR, logName), combined + '\n');

  // Keep the CI job log useful on its own.
  if (process.env.CI) console.log(combined);

  const duration = ((Date.now() - started) / 1000).toFixed(1);
  const passed = result.status === 0;

  const data = {
    id: stage.id,
    name: stage.name,
    part: part || null,
    args,
    status: passed ? 'PASS' : 'FAIL',
    exitCode: result.status ?? 1,
    duration,
    log: logName,
    warnings: warningsFrom(combined),
    excerpt: passed ? '' : failureExcerpt(combined),
  };

  if (stage.id === 'unit') data.summary = extractUnitSummary(combined);
  if (stage.id === 'build') data.summary = extractBuildSummary(combined);
  if (stage.id === 'e2e') {
    data.counts = e2eCounts(combined);
    data.summary = formatE2E(data.counts);
  }
  if (stage.id === 'e2e-list') {
    data.list = extractListTotal(combined);
    if (!data.list) {
      data.status = 'FAIL';
      data.excerpt = failureExcerpt(combined);
    }
    data.summary = data.list
      ? `${data.list.total} tests en ${data.list.files} archivos`
      : 'sin inventario';
  }

  console.log(`${data.status === 'PASS' ? '✅' : '❌'} ${label}: ${data.status} (${duration}s) — ${data.summary}`);

  return data;
}

function statusCell(status) {
  return status === 'PASS' ? '✅ PASS' : '❌ FAIL';
}

function renderReport(results, problems) {
  const allPassed = !problems.length && results.every(r => r.status === 'PASS');

  const warningSet = new Set();
  for (const result of results) {
    for (const warning of result.warnings || []) warningSet.add(warning);
  }

  const rows = results.map(r => {
    const name = r.part ? `${r.name} · ${r.part}` : r.name;
    return `| ${name} | ${statusCell(r.status)} | ${r.summary} | ${r.duration}s |`;
  });

  const e2e = results.filter(r => r.id === 'e2e');
  if (e2e.length > 1) {
    const total = e2e.reduce((acc, r) => {
      for (const [key, value] of Object.entries(r.counts || {})) {
        acc[key] = (acc[key] || 0) + value;
      }
      return acc;
    }, {});
    const status = e2e.every(r => r.status === 'PASS') ? 'PASS' : 'FAIL';
    const slowest = Math.max(...e2e.map(r => Number(r.duration))).toFixed(1);
    rows.push(`| **Playwright E2E (total)** | ${statusCell(status)} | ${formatE2E(total)} | ${slowest}s (en paralelo) |`);
  }

  let markdown = `# Málaga Connect — QA Report

Generado: ${new Date().toLocaleString('es-ES')}

## Estado

**${allPassed ? '✅ PASS — QA completo correcto' : '❌ FAIL — existen errores que revisar'}**

| Etapa | Estado | Resumen | Tiempo |
|---|---|---|---:|
${rows.join('\n')}

## Cobertura E2E actual

Playwright comprueba actualmente:

- carga de rutas principales;
- errores graves de consola;
- navegación principal mediante BottomNav;
- imágenes rotas;
- enlaces HTML inválidos;
- overflow horizontal;
- comportamiento en desktop;
- comportamiento en iPhone;
- comportamiento en iPad.

## Warnings conocidos
`;

  if (warningSet.size) {
    for (const warning of warningSet) {
      markdown += `\n- ${warning}`;
    }
  } else {
    markdown += `\n- Ninguno detectado.`;
  }

  markdown += `\n\n## Errores reales\n`;

  const failures = results.filter(r => r.status === 'FAIL');

  if (!failures.length && !problems.length) {
    markdown += `\nNo se han detectado errores bloqueantes.\n`;
  } else {
    for (const problem of problems) {
      markdown += `\n- ${problem}`;
    }
    if (problems.length) markdown += '\n';
    for (const failure of failures) {
      markdown += `\n### ${failure.part ? `${failure.name} · ${failure.part}` : failure.name}\n\n`;
      markdown += '```text\n';
      markdown += failure.excerpt;
      markdown += '\n```\n';
    }
  }

  markdown += `

## Logs completos

${results.map(r => `- \`.qa/${r.log}\``).join('\n')}

## Prompt para Codex

`;

  if (allPassed) {
    markdown += `\`\`\`text
El QA completo de Málaga Connect está en verde.

No hagas cambios simplemente por hacerlos.

Revisa qa-report.md y los logs de .qa/ únicamente si necesitas contexto.
Si vas a modificar código, conserva el comportamiento existente y ejecuta npm run qa antes de considerar terminado el trabajo.
\`\`\`
`;
  } else {
    markdown += `\`\`\`text
Analiza qa-report.md y reproduce únicamente los fallos reales indicados.

Consulta los logs completos dentro de .qa/ cuando necesites más contexto.

Corrige la causa raíz con el cambio mínimo necesario.
No cambies tests para ocultar un bug real.
No modifiques funcionalidad no relacionada.
Después de cada corrección ejecuta npm run qa.

El trabajo solo puede considerarse terminado cuando npm run qa quede completamente en verde.
\`\`\`
`;
  }

  fs.writeFileSync(REPORT, markdown);
  return allPassed;
}

function printFooter(allPassed) {
  console.log('\n━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
  console.log(allPassed ? '✅ QA COMPLETO: PASS' : '❌ QA COMPLETO: FAIL');
  console.log(`📄 Informe: ${REPORT}`);
  console.log(`📁 Logs:    ${QA_DIR}`);
  console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n');
}

function findResultFiles(dir) {
  const found = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) found.push(...findResultFiles(full));
    else if (/^result-.+\.json$/.test(entry.name)) found.push(full);
  }
  return found;
}

function aggregate(dir) {
  const files = fs.existsSync(dir) ? findResultFiles(dir) : [];
  const results = files.flatMap(file => JSON.parse(fs.readFileSync(file, 'utf8')));
  const problems = [];

  const order = ['unit', 'build', 'e2e-list', 'e2e'];
  results.sort((a, b) =>
    order.indexOf(a.id) - order.indexOf(b.id) || String(a.part).localeCompare(String(b.part))
  );

  for (const id of ['unit', 'build', 'e2e-list', 'e2e']) {
    if (!results.some(r => r.id === id)) {
      problems.push(`Falta el resultado de la etapa \`${id}\` (¿falló o se canceló su job?).`);
    }
  }

  for (const expected of splitArgs(process.env.QA_EXPECTED_PARTS)) {
    if (!results.some(r => r.id === 'e2e' && r.part === expected)) {
      problems.push(`Falta el resultado E2E de \`${expected}\`.`);
    }
  }

  const list = results.find(r => r.id === 'e2e-list')?.list;
  const e2e = results.filter(r => r.id === 'e2e');
  const executed = e2e.reduce(
    (sum, r) => sum + (r.counts ? r.counts.passed + r.counts.failed + r.counts.flaky + r.counts.skipped : 0),
    0
  );

  if (list && executed !== list.total) {
    problems.push(
      `Los jobs E2E ejecutaron ${executed} tests, pero \`playwright test --list\` inventaría ${list.total}.`
    );
  }

  const allPassed = renderReport(results, problems);
  if (list) console.log(`E2E: ${executed}/${list.total} tests ejecutados en ${e2e.length} jobs.`);
  for (const problem of problems) console.log(`❌ ${problem}`);
  printFooter(allPassed);
  process.exit(allPassed ? 0 : 1);
}

const aggregateIndex = process.argv.indexOf('--aggregate');

if (aggregateIndex !== -1) {
  aggregate(path.resolve(ROOT, process.argv[aggregateIndex + 1] || '.qa'));
} else {
  fs.mkdirSync(QA_DIR, { recursive: true });

  const part = process.env.QA_PART || '';
  const stageIds = process.env.QA_STAGES ? splitArgs(process.env.QA_STAGES.replace(/,/g, ' ')) : DEFAULT_STAGES;

  for (const id of stageIds) {
    if (!STAGES[id]) {
      console.error(`Etapa desconocida: ${id}`);
      process.exit(2);
    }
  }

  const results = stageIds.map(id => runStage(STAGES[id], part));

  if (part) {
    fs.writeFileSync(path.join(QA_DIR, `result-${part}.json`), JSON.stringify(results, null, 2));
    const ok = results.every(r => r.status === 'PASS');
    console.log(`\n${ok ? '✅' : '❌'} QA parcial [${part}]: ${ok ? 'PASS' : 'FAIL'}`);
    process.exit(ok ? 0 : 1);
  }

  const allPassed = renderReport(results, []);
  printFooter(allPassed);
  process.exit(allPassed ? 0 : 1);
}
