/* Shared helpers for the Node tools and tests. */
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseCSV } from '../js/csv.js';
import { validateDataset } from '../js/validate.js';

export const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
export const readJSON = p => JSON.parse(readFileSync(join(ROOT, p), 'utf8'));
export const loadSchema = () => readJSON('schema/datasets.schema.json');

/** Read every <dataset>.csv in a folder and validate it. Returns { rows, errors } keyed by dataset. */
export function loadCSVDir(dir, schema = loadSchema()) {
  const rows = {}, errors = {};
  const abs = join(ROOT, dir);
  for (const name of Object.keys(schema.datasets)) {
    const file = join(abs, name + '.csv');
    if (!existsSync(file)) { errors[name] = [`${name}.csv was not found in ${dir}.`]; continue; }
    const { header, rows: raw } = parseCSV(readFileSync(file, 'utf8'));
    const v = validateDataset(schema, name, raw, header);
    if (v.ok) rows[name] = v.rows; else errors[name] = v.errors;
  }
  return { rows, errors, files: readdirSync(abs) };
}
