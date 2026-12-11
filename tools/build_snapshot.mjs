#!/usr/bin/env node
/*
 * Builds data/snapshot.json, the last good copy of every dataset.
 *
 *   node tools/build_snapshot.mjs                 read the published Sheet tabs in config/sources.json
 *   node tools/build_snapshot.mjs --from-dir sheet-templates   read <dataset>.csv files from a folder
 *   options: --out <file> (default data/snapshot.json)
 *
 * A dataset that fails validation keeps its previous rows; it is never replaced with bad data.
 * The file is rewritten only when the data changed, so the scheduled job commits only real changes.
 * Writes a plain-English report to the console (and to the GitHub Actions job summary), and
 * "problems=<n>" and "changed=<true|false>" to $GITHUB_OUTPUT when run in GitHub Actions.
 */
import { readFileSync, writeFileSync, existsSync, appendFileSync } from 'node:fs';
import { join } from 'node:path';
import { parseCSV } from '../js/csv.js';
import { validateDataset } from '../js/validate.js';
import { checks, SCHEMA_VERSION } from '../js/build.js';
import { sourceURL } from '../js/data.js';
import { ROOT, loadSchema, readJSON } from './lib.mjs';

const arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d; };
const fromDir = arg('--from-dir', '');
const outFile = join(ROOT, arg('--out', 'data/snapshot.json'));
const schema = loadSchema();
const cfg = readJSON('config/sources.json');
const prev = existsSync(outFile) ? JSON.parse(readFileSync(outFile, 'utf8')) : { datasets: {} };
const now = new Date().toISOString();

async function getCSV(name) {
  if (fromDir) {
    const p = join(ROOT, fromDir, name + '.csv');
    if (!existsSync(p)) throw new Error(`${name}.csv is not in ${fromDir}`);
    return readFileSync(p, 'utf8');
  }
  const url = sourceURL(cfg, name);
  if (!url) return null;
  for (let attempt = 1; ; attempt++) {
    try {
      const r = await fetch(url, { headers: { 'Cache-Control': 'no-cache' }, signal: AbortSignal.timeout(30000) });
      if (!r.ok) throw new Error(`the Sheet answered ${r.status}`);
      const t = await r.text();
      if (/^\s*<(!doctype|html)/i.test(t)) throw new Error('the link returned a web page, not CSV');
      return t;
    } catch (e) {
      if (attempt >= 3) throw e;
      await new Promise(res => setTimeout(res, 2000 * attempt));
    }
  }
}

const report = [], problems = [];
const next = {};
for (const name of Object.keys(schema.datasets)) {
  const old = prev.datasets?.[name];
  let text;
  try { text = await getCSV(name); } catch (e) { problems.push(`${name}: could not be read (${e.message}). Kept the last good copy.`); if (old) next[name] = old; continue; }
  if (text === null) { if (old) next[name] = old; report.push(`${name}: not connected yet (no address in config/sources.json). Kept the snapshot copy.`); continue; }
  const { header, rows } = parseCSV(text);
  const v = validateDataset(schema, name, rows, header);
  if (!v.ok) {
    problems.push(`${name}: ${v.errors.length} problem${v.errors.length > 1 ? 's' : ''}. ${v.errors.slice(0, 5).join(' ')}${v.errors.length > 5 ? ' …' : ''} Kept the last good copy.`);
    if (old) next[name] = old;
    continue;
  }
  const same = old && JSON.stringify(old.rows) === JSON.stringify(v.rows);
  next[name] = { updated_at: same ? old.updated_at : now, rows: v.rows };
}

/* Cross-table checks. Errors keep the last good copy of the dataset concerned; warnings are reported only. */
const rowsNow = Object.fromEntries(Object.entries(next).map(([k, v]) => [k, v.rows]));
for (const c of checks(rowsNow)) {
  if (c.level === 'error') {
    problems.push(`${c.dataset}: ${c.message} Kept the last good copy.`);
    if (prev.datasets?.[c.dataset]) next[c.dataset] = prev.datasets[c.dataset]; else delete next[c.dataset];
  } else report.push(`${c.level === 'warning' ? 'Warning' : 'Note'} (${c.dataset}): ${c.message}`);
}

const changed = JSON.stringify(prev.datasets || {}) !== JSON.stringify(next) || prev.schema_version !== SCHEMA_VERSION;
if (changed) {
  const snap = { schema_version: SCHEMA_VERSION, generated_at: now, datasets: next };
  writeFileSync(outFile, JSON.stringify(snap, null, 1) + '\n');
}

const lines = [
  `Snapshot ${changed ? 'updated' : 'unchanged'}: ${Object.keys(next).length} of ${Object.keys(schema.datasets).length} datasets present.`,
  ...(problems.length ? ['', `Problems (${problems.length}):`, ...problems.map(p => '- ' + p)] : ['', 'No problems found.']),
  ...(report.length ? ['', 'Notes:', ...report.map(r => '- ' + r)] : [])
];
console.log(lines.join('\n'));
if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, '## Data refresh\n\n' + lines.join('\n') + '\n');
if (process.env.GITHUB_OUTPUT) appendFileSync(process.env.GITHUB_OUTPUT, `problems=${problems.length}\nchanged=${changed}\n`);
if (process.argv.includes('--strict') && problems.length) process.exit(1);
