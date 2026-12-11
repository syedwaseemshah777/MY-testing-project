/*
 * Women Development Department Data Portal - Government of Balochistan
 *
 * Start-up: draw from data/snapshot.json at once, then read the live Google Sheet tabs listed in
 * config/sources.json and redraw. Every figure is calculated by js/build.js from the tables; this
 * file only handles loading, tabs, filters, downloads and messages.
 *
 *   js/csv.js       CSV reading and writing
 *   js/validate.js  checks each table against schema/datasets.schema.json
 *   js/data.js      loading (snapshot and live)
 *   js/build.js     tables -> data object D (all calculations and sentences)
 *   js/render.js    D -> charts
 */
import { loadMeta, snapshotRows, loadLive } from './data.js';
import { build, dShort } from './build.js';
import { TABS, TAB_DATA, $, esc } from './render.js';
import { toCSV } from './csv.js';
import { columnsOf } from './validate.js';

const LIVE_REFRESH_MINUTES = 10;
/* Shareable addresses: #budget opens the Budget tab. */
const SLUGS = { ov: 'overview', ft: 'footprint', po: 'positions', bu: 'budget', ps: 'psdp', sb: 'sbbwc', om: 'ombudsperson', wd: 'wedp', en: 'fund', hl: 'helpline', wz: 'women-bazar', ho: 'hostels', wb: 'wbic' };
const TAB_OF = Object.fromEntries(Object.entries(SLUGS).map(([k, v]) => [v, k]));

const defaults = () => ({ hl: {}, om: {}, sb: {}, ps: {}, bu: {}, en: {}, wd: { sk: 'a', sd: -1, q: '' } });
const ui = defaults();
const state = { schema: null, cfg: null, rows: {}, info: {}, D: null, checkedAt: null };

/* ---------- tabs and addresses ---------- */
function showTab(id, push) {
  if (!TABS[id]) id = 'ov';
  document.querySelectorAll('.tabs button').forEach(b => { const on = b.dataset.p === id; b.classList.toggle('on', on); b.setAttribute('aria-selected', on); b.tabIndex = on ? 0 : -1; });
  document.querySelectorAll('.pane').forEach(p => p.classList.toggle('on', p.id === id));
  const want = '#' + SLUGS[id];
  if (push && location.hash !== want) history.replaceState(null, '', want);
}
const tabs = $('.tabs');
tabs.querySelectorAll('button').forEach(b => { b.id = 'tab-' + b.dataset.p; $('#' + b.dataset.p).setAttribute('aria-labelledby', b.id); b.setAttribute('aria-controls', b.dataset.p); });
tabs.onclick = e => { const b = e.target.closest('button'); if (b) showTab(b.dataset.p, true); };
tabs.onkeydown = e => {
  if (!['ArrowRight', 'ArrowLeft', 'Home', 'End'].includes(e.key)) return;
  const bs = [...tabs.querySelectorAll('button')], i = bs.indexOf(document.activeElement);
  const n = e.key === 'Home' ? 0 : e.key === 'End' ? bs.length - 1 : (i + (e.key === 'ArrowRight' ? 1 : -1) + bs.length) % bs.length;
  bs[n].focus(); showTab(bs[n].dataset.p, true); e.preventDefault();
};
window.addEventListener('hashchange', () => showTab(TAB_OF[location.hash.slice(1)] || location.hash.slice(1), false));
showTab(TAB_OF[location.hash.slice(1)] || location.hash.slice(1) || 'ov', false);

/* ---------- drawing ---------- */
function drawTab(id) {
  const pane = $('#' + id), sec = state.D[TAB_DATA[id]];
  pane.querySelector('.state')?.remove();
  pane.classList.remove('empty');
  const fail = msg => { pane.classList.add('empty'); pane.querySelector('.tools').insertAdjacentHTML('afterend', `<div class="state" role="status">${msg}</div>`); };
  if (!sec || sec.error) {
    return fail(`<b>No data to show here yet.</b> ${esc(sec ? sec.error : '')} If you manage this data, approve at least one row in the matching tab of the Google Sheet and run <i>Check data</i>. Visitors: please try again later.`);
  }
  try { TABS[id](state.D, ui); } catch (e) {
    console.warn('Could not draw tab', id, e);
    fail('<b>This section could not be drawn.</b> Reload the page. If it keeps happening, tell the portal administrator.');
  }
}
function draw() {
  state.D = build(state.rows);
  for (const id of Object.keys(TABS)) drawTab(id);
  document.querySelectorAll('.pane').forEach(p => {
    const d = state.D.last_updated[p.id];
    p.querySelector('.tools .upd').textContent = d ? `Data last updated ${d}` : '';
  });
  addDownloadButtons();
  messages();
}

/* ---------- messages ---------- */
const TAB_NAME = id => document.querySelector(`.tabs button[data-p="${id}"]`)?.textContent || id;
function messages() {
  const sch = state.schema.datasets, info = state.info;
  const failed = Object.keys(info).filter(n => info[n].failed && info[n].source === 'snapshot');
  const missing = Object.keys(info).filter(n => info[n].source === 'none');
  const banner = $('#banner');
  const parts = [];
  if (failed.length) {
    const dates = failed.map(n => info[n].updated_at).filter(Boolean).sort();
    const tabsHit = [...new Set(failed.map(n => sch[n]['x-tab']))].map(t => (t === 'all' ? 'settings' : TAB_NAME(t)));
    parts.push(`Showing data last updated ${dates[0] ? dShort(new Date(dates[0])) : 'earlier'} for ${esc(tabsHit.join(', '))}. The latest figures could not be read, so the last good copy is shown.`);
    console.info('Live data not used for:', Object.fromEntries(failed.map(n => [n, info[n].reason])));
  }
  if (missing.length) parts.push(`Some tables could not be loaded at all: ${esc(missing.map(n => sch[n].title).join(', '))}.`);
  banner.hidden = !parts.length;
  banner.className = 'banner' + (missing.length ? ' bad' : '');
  banner.innerHTML = parts.join(' ');
  const live = Object.values(info).filter(i => i.source === 'live').length;
  const t = state.checkedAt ? state.checkedAt.toLocaleString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '';
  $('#status').textContent = live
    ? `Live figures from the department's published data, checked ${t}.`
    : state.snapAt ? `Figures from the saved copy of ${dShort(new Date(state.snapAt))}.` : '';
}

/* ---------- downloads ---------- */
function addDownloadButtons() {
  document.querySelectorAll('.c[data-ds]').forEach(c => {
    if (c.querySelector(':scope > .dl')) return;
    const h = c.querySelector('h2');
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'btn dl'; b.textContent = 'Download CSV';
    b.setAttribute('aria-label', `Download CSV: ${h ? h.textContent : c.dataset.ds}`);
    c.insertBefore(b, c.firstChild);
  });
}
document.addEventListener('click', e => {
  const b = e.target.closest('.dl');
  if (!b) return;
  const [name, section] = b.closest('.c').dataset.ds.split(':');
  let rows = state.rows[name] || [];
  if (section) rows = rows.filter(r => r.section === section);
  const blob = new Blob(['﻿' + toCSV(rows, columnsOf(state.schema, name))], { type: 'text/csv;charset=utf-8' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `wdd-${name}${section ? '-' + section : ''}.csv`;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
});

/* ---------- filters ---------- */
const bind = (sel, tab, key) => { $(sel).onchange = e => { ui[tab][key] = e.target.value; drawTab(tab); }; };
bind('#hlFrom', 'hl', 'from'); bind('#hlTo', 'hl', 'to');
bind('#omFrom', 'om', 'from'); bind('#omTo', 'om', 'to');
bind('#sbFrom', 'sb', 'from'); bind('#sbTo', 'sb', 'to');
bind('#psFY', 'ps', 'fy'); bind('#buFY', 'bu', 'fy');
bind('#wdDist', 'wd', 'district'); bind('#enDist', 'en', 'district');
document.addEventListener('click', e => {
  const r = e.target.closest('[data-reset]');
  if (!r) return;
  const id = r.dataset.reset;
  ui[id] = defaults()[id];
  document.querySelectorAll(`#${id} .seg`).forEach(s => { if (s.id !== 'sSb') delete s.dataset.s; });
  if (id === 'hl') delete $('#hC').dataset.s;
  drawTab(id);
});

/* ---------- start ---------- */
async function refreshLive() {
  if (!state.schema) return;
  const live = await loadLive(state.schema, state.cfg, snapshotRows(state.schema, state.snap));
  if (!live.connected) return;
  state.rows = live.rows; state.info = live.info; state.checkedAt = new Date();
  draw();
}
async function start() {
  document.body.classList.add('loading');
  try {
    const { schema, cfg, snap } = await loadMeta();
    Object.assign(state, { schema, cfg, snap, snapAt: snap && snap.generated_at });
    if (snap && snap.schema_version !== schema.schema_version) console.warn(`Snapshot schema_version ${snap.schema_version} differs from schema ${schema.schema_version}.`);
    const base = snapshotRows(schema, snap);
    state.rows = base.rows; state.info = base.info;
    if (Object.keys(base.rows).length) draw();
    else $('#status').textContent = 'Loading the latest figures…';
    await refreshLive();
    if (!Object.keys(state.rows).length) throw new Error('no data could be read');
    if (!state.D) draw();
  } catch (e) {
    console.warn(e);
    $('#status').textContent = '';
    const b = $('#banner');
    b.hidden = false; b.className = 'banner bad';
    b.innerHTML = `<b>The data could not be loaded.</b> Check your internet connection and reload the page. ${location.protocol === 'file:' ? 'This page must be opened from a web address, not from a file on your computer (see README.md).' : ''}`;
  } finally {
    document.body.classList.remove('loading');
  }
}
start();
setInterval(() => { if (!document.hidden) refreshLive().catch(() => {}); }, LIVE_REFRESH_MINUTES * 60e3);
