/*
 * Checks one dataset against schema/datasets.schema.json and converts its cells to the right types.
 * Shared by the browser (js/data.js), the snapshot builder (tools/build_snapshot.mjs) and the tests.
 *
 * Supported JSON Schema keywords: type (array, object, string, number, integer), required, properties,
 * items, enum, minimum, maximum, minLength, pattern, minItems, $ref (to #/$defs/...).
 * Custom keywords: x-unique, x-required-values, x-required-keys, x-numeric-keys, x-date-keys.
 */
import { toNumber } from './csv.js';

const resolve = (doc, s) => {
  if (s && s.$ref) {
    const name = s.$ref.replace('#/$defs/', '');
    const base = doc.$defs[name];
    if (!base) throw new Error('Unknown schema reference ' + s.$ref);
    const { $ref, ...rest } = s;
    return { ...resolve(doc, base), ...rest };
  }
  return s;
};

/** The ordered column names of a dataset. */
export function columnsOf(doc, name) {
  return Object.keys(doc.datasets[name].items.properties);
}

/** Resolved column definitions: [{ name, type, enum, minimum, maximum, pattern, list, required }]. */
export function columnDefs(doc, name) {
  const ds = doc.datasets[name];
  const req = new Set(ds.items.required || []);
  return Object.entries(ds.items.properties).map(([col, s]) => {
    const r = resolve(doc, s);
    return { name: col, type: r.type, enum: r.enum, minimum: r.minimum, maximum: r.maximum, pattern: r.pattern, minLength: r.minLength, list: r['x-list'], required: req.has(col) };
  });
}

const isDate = v => /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(v + 'T00:00:00Z'));
const keyMatch = (pattern, key) => pattern.startsWith('*.') ? key.endsWith(pattern.slice(1)) : pattern === key;

/**
 * Validate rows for one dataset.
 * @param {object} doc  the parsed datasets.schema.json
 * @param {string} name dataset name
 * @param {object[]} rows rows as objects (strings from CSV, or already-typed values from a snapshot)
 * @param {string[]} [header] the CSV header, used to report missing columns
 * @returns {{ ok: boolean, rows: object[], errors: string[] }}
 */
export function validateDataset(doc, name, rows, header) {
  const ds = doc.datasets[name];
  if (!ds) return { ok: false, rows: [], errors: [`"${name}" is not a known dataset.`] };
  const defs = columnDefs(doc, name);
  const errors = [];
  if (header && header.length) {
    const missing = defs.filter(d => !header.includes(d.name)).map(d => d.name);
    if (missing.length) errors.push(`Missing column${missing.length > 1 ? 's' : ''}: ${missing.join(', ')}. Check the header row of the pub_${name} tab.`);
  }
  if (!Array.isArray(rows)) return { ok: false, rows: [], errors: ['The data is not a list of rows.'] };
  if (rows.length < (ds.minItems ?? 0)) errors.push(`It has ${rows.length} approved row${rows.length === 1 ? '' : 's'}; at least ${ds.minItems} ${ds.minItems === 1 ? 'is' : 'are'} needed.`);

  const out = rows.map((raw, i) => {
    const line = i + 2; // row 1 is the header
    const o = {};
    for (const d of defs) {
      let v = raw[d.name];
      const blank = v === undefined || v === null || String(v).trim() === '';
      if (blank) {
        if (d.required && !(d.type === 'string' && d.minLength === undefined && !d.enum)) errors.push(`Row ${line}, column "${d.name}" is blank.`);
        o[d.name] = d.type === 'string' ? '' : null;
        continue;
      }
      if (d.type === 'number' || d.type === 'integer') {
        const n = toNumber(v);
        if (n === null) { errors.push(`Row ${line}, column "${d.name}": "${v}" is not a number.`); o[d.name] = null; continue; }
        if (d.type === 'integer' && !Number.isInteger(n)) errors.push(`Row ${line}, column "${d.name}": ${n} should be a whole number.`);
        if (d.minimum !== undefined && n < d.minimum) errors.push(`Row ${line}, column "${d.name}": ${n} is below the lowest allowed value, ${d.minimum}.`);
        if (d.maximum !== undefined && n > d.maximum) errors.push(`Row ${line}, column "${d.name}": ${n} is above the highest allowed value, ${d.maximum}.`);
        o[d.name] = n;
      } else {
        const s = String(v).trim();
        if (d.enum && !d.enum.includes(s)) errors.push(`Row ${line}, column "${d.name}": "${s}" is not allowed. Use one of: ${d.enum.join(', ')}.`);
        if (d.pattern && !new RegExp(d.pattern).test(s)) errors.push(`Row ${line}, column "${d.name}": "${s}" is not in the expected format${d.pattern.includes('{4}-[0-9]{2}$') ? ' (for example 2026-27)' : ''}.`);
        o[d.name] = s;
      }
    }
    return o;
  });

  const uniq = ds['x-unique'];
  if (uniq) {
    const seen = new Map();
    out.forEach((r, i) => {
      const k = uniq.map(c => String(r[c]).toLowerCase()).join(' | ');
      if (seen.has(k)) errors.push(`Row ${i + 2} repeats ${uniq.join(' and ')} "${uniq.map(c => r[c]).join(', ')}" already used in row ${seen.get(k)}.`);
      else seen.set(k, i + 2);
    });
  }
  const reqVals = ds['x-required-values'];
  if (reqVals) for (const [col, vals] of Object.entries(reqVals)) {
    const have = new Set(out.map(r => r[col]));
    const miss = vals.filter(v => !have.has(v));
    if (miss.length) errors.push(`A row is needed with ${col} = ${miss.join(', ')}.`);
  }
  if (name === 'settings') {
    const map = new Map(out.map(r => [`${r.section}.${r.key}`, r.value]));
    for (const k of ds['x-required-keys'] || []) if (!map.has(k) || map.get(k) === '') errors.push(`Setting "${k}" is missing or blank.`);
    for (const [k, v] of map) {
      if (v === '') continue;
      if ((ds['x-numeric-keys'] || []).includes(k) && toNumber(v) === null) errors.push(`Setting "${k}": "${v}" is not a number.`);
      if ((ds['x-date-keys'] || []).some(p => keyMatch(p, k)) && !isDate(v)) errors.push(`Setting "${k}": "${v}" is not a date written as YYYY-MM-DD.`);
    }
  }
  return { ok: errors.length === 0, rows: out, errors };
}
