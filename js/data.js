/*
 * Loading for the browser.
 * 1. loadMeta() reads the schema, config/sources.json and data/snapshot.json (one small request each).
 * 2. snapshotRows() gives rows from the snapshot so the page can draw at once.
 * 3. loadLive() reads each published Sheet tab, validates it and uses it if it passes. A dataset that
 *    fails keeps its snapshot rows, so one broken tab never affects another.
 */
import { parseCSV } from './csv.js';
import { validateDataset } from './validate.js';

const getJSON = async url => {
  const r = await fetch(url, { cache: 'no-cache' });
  if (!r.ok) throw new Error(`${url} answered ${r.status}`);
  return r.json();
};

export async function loadMeta() {
  const [schema, cfg, snap] = await Promise.all([
    getJSON('schema/datasets.schema.json'),
    getJSON('config/sources.json').catch(() => ({ datasets: {} })),
    getJSON('data/snapshot.json').catch(() => null)
  ]);
  return { schema, cfg, snap };
}

/** The published CSV address for a dataset, or '' when it is not connected yet. */
export function sourceURL(cfg, name) {
  const d = cfg && cfg.datasets && cfg.datasets[name];
  if (!d) return '';
  if (d.url) return d.url;
  if (cfg.published_id && d.gid !== undefined && d.gid !== null && String(d.gid) !== '') {
    return String(cfg.url_template).replace('{published_id}', encodeURIComponent(cfg.published_id)).replace('{gid}', encodeURIComponent(d.gid));
  }
  return '';
}

/** Rows from the snapshot, checked again against the schema. */
export function snapshotRows(schema, snap) {
  const rows = {}, info = {};
  const sets = (snap && snap.datasets) || {};
  for (const name of Object.keys(schema.datasets)) {
    const s = sets[name];
    if (!s) { info[name] = { source: 'none', reason: 'not in the snapshot' }; continue; }
    const v = validateDataset(schema, name, s.rows);
    if (v.ok) { rows[name] = v.rows; info[name] = { source: 'snapshot', updated_at: s.updated_at }; }
    else info[name] = { source: 'none', reason: v.errors[0] };
  }
  return { rows, info };
}

async function fetchText(url, ms) {
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), ms);
  try {
    const sep = url.includes('?') ? '&' : '?';
    const r = await fetch(url + sep + '_=' + Date.now(), { cache: 'no-store', credentials: 'omit', referrerPolicy: 'no-referrer', signal: ctl.signal });
    if (!r.ok) throw new Error(`the Sheet answered ${r.status}`);
    const t = await r.text();
    if (/^\s*<(!doctype|html)/i.test(t)) throw new Error('the link returned a web page, not CSV. Check that the tab is published as CSV');
    return t;
  } catch (e) {
    throw new Error(e.name === 'AbortError' ? 'the Sheet took too long to answer' : e.message);
  } finally { clearTimeout(timer); }
}

/**
 * Read every connected dataset from the Sheet.
 * @returns {Promise<{ rows: object, info: object, connected: number }>} rows to use and, per dataset,
 *   { source: 'live' | 'snapshot' | 'none', reason?, updated_at? }
 */
export async function loadLive(schema, cfg, base) {
  const rows = { ...base.rows }, info = { ...base.info };
  const names = Object.keys(schema.datasets).filter(n => sourceURL(cfg, n));
  await Promise.all(names.map(async name => {
    try {
      const { header, rows: raw } = parseCSV(await fetchText(sourceURL(cfg, name), 15000));
      const v = validateDataset(schema, name, raw, header);
      if (!v.ok) throw new Error(v.errors[0] + (v.errors.length > 1 ? ` (and ${v.errors.length - 1} more)` : ''));
      rows[name] = v.rows;
      info[name] = { source: 'live' };
    } catch (e) {
      info[name] = { ...(base.info[name] || {}), failed: true, reason: e.message };
    }
  }));
  return { rows, info, connected: names.length };
}
