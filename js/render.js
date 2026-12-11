/*
 * Draws every tab from the data object D made by js/build.js. All text that comes from the data
 * goes through esc() before it reaches the page.
 *
 * TABS[id](D, ui) draws one tab. ui holds the filter state (see js/app.js) and is never changed here,
 * except through the callbacks the filters call.
 */
import { pal, C } from './build.js';

export const $ = s => document.querySelector(s);
export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const f = n => Number(n).toLocaleString('en-US', { maximumFractionDigits: 2 });
const P = (a, b) => (b ? (a / b * 100).toFixed(1) : '0.0') + '%';
const sum = a => a.reduce((x, y) => x + y, 0);
const max = a => Math.max(1e-9, ...a);
const set = (id, text) => { const e = $(id); if (e) e.textContent = text ?? ''; };
const T = C.T, O = C.O, R = C.R, B = C.B, G = C.G;

/* ---------- chart helpers (unchanged look) ---------- */
/* KPI cards. Each item is [label, value, note]. */
export function kp(id, a) {
  $(id).innerHTML = a.map(k => `<div class="c k"><span>${esc(k[0])}</span><b>${esc(k[1])}</b><small>${esc(k[2])}</small></div>`).join('');
}
/* Horizontal bars. Row: {l, v, t, c, s}. */
export function bars(id, rows, o = {}) {
  const m = o.max || max(rows.map(r => r.v));
  $(id).innerHTML = rows.map((r, i) => `<div class="br${o.cl ? ' cl' : ''}${o.sel === i ? ' sel' : ''}" data-i="${i}" ${o.cl ? 'tabindex=0 role="button"' : ''}><span class="bl">${esc(r.l)}</span><span class="bt" aria-hidden="true"><i style="width:${r.v / m * 100}%;background:${r.c || T}"></i>${r.s ? `<i class="s" style="width:${r.s / m * 100}%"></i>` : ''}</span><span class="bv">${esc(r.t ?? f(r.v))}</span></div>`).join('');
}
/* Vertical columns. Row: {l, v, t, c, s}. */
export function cols(id, rows) {
  const m = max(rows.map(r => r.v));
  const e = $(id);
  e.setAttribute('role', 'img');
  e.setAttribute('aria-label', rows.map(r => `${r.l}: ${r.t}`).join(', '));
  e.innerHTML = rows.map(r => `<div class="co" aria-hidden="true"><b>${esc(r.t)}</b><div class="cb"><i style="height:${r.v / m * 100}%;background:${r.c}"></i></div><em>${esc(r.l)}</em><small>${esc(r.s || '')}</small></div>`).join('');
}
/* Pairs of columns (registered / disposed). Row: [label, first, second]. */
export function pairs(id, rows) {
  const m = max(rows.map(r => r[1]));
  const e = $(id);
  e.setAttribute('role', 'img');
  e.setAttribute('aria-label', rows.map(r => `${r[0]}: ${r[1]} registered, ${r[2]} disposed`).join('; '));
  e.innerHTML = rows.map(r => `<div class="co" aria-hidden="true"><b style="font-size:12px">${esc(r[1])}<br>${esc(r[2])}</b><div class="cb" style="gap:3px"><i style="height:${r[1] / m * 100}%;background:${T}"></i><i style="height:${r[2] / m * 100}%;background:${G}"></i></div><em>${esc(r[0])}</em></div>`).join('');
}
/* Donut or pie. Segment: {l, v, c, t}. pie=true removes the centre label. */
export function donut(id, sg, ct, cs, pie) {
  const t = sum(sg.map(s => s.v)) || 1;
  let a = 0;
  const g = sg.map(s => `${s.c} ${a / t * 360}deg ${(a += s.v) / t * 360}deg`).join(',');
  const label = `${cs}: ${sg.map(s => `${s.l} ${s.t || f(s.v)} (${P(s.v, t)})`).join(', ')}`;
  $(id).innerHTML = `<div class="dn${pie ? ' pie' : ''}" role="img" aria-label="${esc(label)}" style="background:conic-gradient(${g})"><div><b>${esc(ct)}</b><small>${esc(cs)}</small></div></div><div class="lg v">${sg.map(s => `<span><i style="background:${s.c}"></i>${esc(s.l)}: <b>${esc(s.t || f(s.v))}</b> (${P(s.v, t)})</span>`).join('')}</div>`;
}
/* Stacked bar with legend. */
function stack(id, lid, rows, tot, minShare) {
  const e = $(id);
  e.setAttribute('aria-label', rows.map(p => `${p.l}: ${f(p.v)} (${P(p.v, tot)})`).join(', '));
  e.innerHTML = rows.map(p => `<div style="width:${tot ? p.v / tot * 100 : 0}%;background:${p.c}" title="${esc(p.l)}: ${f(p.v)}">${tot && p.v / tot >= minShare ? f(p.v) : ''}</div>`).join('');
  $(lid).innerHTML = rows.map(p => `<span><i style="background:${p.c}"></i>${esc(p.l)} ${f(p.v)} (${P(p.v, tot)})</span>`).join('');
}
/* Pill buttons that switch a chart. Keeps the chosen button when the page is redrawn. */
export function seg(id, opts, cb) {
  const e = $(id);
  let s = +(e.dataset.s || 0);
  if (s >= opts.length) s = 0;
  e.className = 'seg';
  e.setAttribute('role', 'group');
  e.innerHTML = opts.map((o, i) => `<button type="button" aria-pressed="${i === s}" class="${i === s ? 'on' : ''}">${esc(o)}</button>`).join('');
  e.onclick = ev => {
    const b = ev.target.closest('button');
    if (!b) return;
    const i = [...e.children].indexOf(b);
    e.dataset.s = i;
    [...e.children].forEach(x => { x.classList.toggle('on', x === b); x.setAttribute('aria-pressed', x === b); });
    cb(i);
  };
  cb(s);
}
/* Fill a <select> and keep the current choice when it still exists. */
export function options(id, list, value, allLabel) {
  const e = $(id);
  const opts = (allLabel ? [['', allLabel]] : []).concat(list.map(v => [String(v), String(v)]));
  e.innerHTML = opts.map(([v, l]) => `<option value="${esc(v)}"${String(value) === v ? ' selected' : ''}>${esc(l)}</option>`).join('');
  return e.value;
}
const inRange = (y, r) => (!r.from || +y >= +r.from) && (!r.to || +y <= +r.to);

/* ---------- tabs ---------- */
export const TABS = {
  ov(D) {
    const V = D.overview;
    kp('#kov', V.kpis);
    set('#ovYs', V.years_sub);
    cols('#ovY', V.years);
    set('#ovFs', V.funnel_sub);
    const FN = V.funnel;
    if (FN.length) bars('#ovF', FN.map((x, i) => ({ l: x[0], v: x[1], t: `${f(x[1])} (${P(x[1], FN[0][1])})`, c: i < 3 ? T : O })), { max: FN[0][1] });
    $('#ovN').innerHTML = V.notes.map(n => `<div class="note"><b>${esc(n[0])}</b> ${esc(n[1])}</div>`).join('');
  },

  ft(D) {
    const FT = D.footprint, nA = FT.active_hqs.length, nT = FT.total_divisional_hqs;
    donut('#fD', [{ l: 'Active HQs', v: nA, c: T }, { l: 'Remaining HQs', v: nT - nA, c: O }], FT.share, `of ${nT} HQs`);
    $('#fH').innerHTML = FT.active_hqs.map(n => `<div class="hq">${esc(n)}</div>`).join('');
    set('#fHn', FT.hq_note);
    set('#fT', FT.coverage_title);
    bars('#fB', FT.coverage, { max: FT.total_districts });
    set('#fN', FT.coverage_note);
  },

  po(D) {
    const PO = D.positions;
    kp('#kpo', PO.kpis);
    set('#poH', PO.title); set('#poSub', PO.scope);
    stack('#poS', '#poL', PO.categories, PO.sanctioned, 30 / 260);
    donut('#poP', PO.categories, f(PO.sanctioned), 'Sanctioned posts', 1);
    bars('#poB', PO.categories);
    set('#poN', PO.note);
  },

  bu(D, ui) {
    const BU = D.budget;
    kp('#kbu', BU.kpis);
    $('#buD').innerHTML = BU.splits.map((s, i) => `<div class="c" data-ds="budget_totals"><h2>Budget split, ${esc(s.fy)}</h2><div class="dw" id="buD${i}"></div></div>`).join('');
    BU.splits.forEach((s, i) => donut('#buD' + i, [{ l: 'Salaried', v: s.s, c: T, t: `Rs. ${s.s}M` }, { l: 'Non-salaried', v: s.n, c: O, t: `Rs. ${s.n}M` }], `Rs. ${s.t.toFixed(2)}M`, s.fy, 1));
    const fy = options('#buFY', BU.office_years, ui.bu.fy || BU.office_year);
    const offices = BU.offices(fy);
    set('#buOh', `Salaried and non-salaried share by office, ${fy}`);
    seg('#sBu', ['By budget size', 'By non-salaried share'], m => {
      const r = [...offices].sort((a, b) => (m ? b[3] - a[3] || b[1] - a[1] : b[1] - a[1]));
      $('#buO').innerHTML = r.map(o => `<div class="br"><span class="bl">${esc(o[0])} (Rs. ${f(o[1])}M)</span><span class="bt" aria-hidden="true"><i style="width:${o[2]}%;background:${T}"></i><i style="left:${o[2]}%;width:${o[3]}%;background:${O}"></i></span><span class="bv">${o[2]} / ${o[3]}</span></div>`).join('');
    });
    set('#buN', fy === BU.office_year ? BU.offices_note : '');
    set('#lcS', BU.law_charges_sub);
    bars('#lcB', BU.law_charges, { max: max(BU.law_charges.map(r => r.v)) });
    set('#lcN', BU.law_charges_note);
    set('#lhA', BU.honorarium); set('#lhS', BU.sufficiency); set('#lhD', BU.distress);
  },

  ps(D, ui) {
    const fy = options('#psFY', D.psdp.years, ui.ps.fy || D.psdp.fiscal_year);
    const PS = D.psdp.by_year[fy] || D.psdp;
    kp('#kps', PS.kpis);
    set('#pBh', PS.top_title);
    seg('#sP', ['Rs. million', 'Share of cost'], m => bars('#pB', PS.top_schemes.map(p => ({ ...p, t: m ? P(p.v, PS.total_cost_m) : 'Rs. ' + f(p.v) + 'M' }))));
    set('#pBn', PS.top_note);
    set('#pEh', PS.bve_title);
    bars('#pE', PS.budget_vs_expenditure, { max: PS.allocated || 1 });
    set('#pEn', PS.status_note);
    set('#pNh', PS.new_title); set('#pNs', PS.new_sub);
    bars('#pN', PS.new_schemes);
  },

  sb(D, ui) {
    seg('#sSb', ['Quetta centre', 'Sibi centre'], m => ['q', 's'].forEach((k, i) => $('#sb' + k).classList.toggle('on', i === m)));
    const Q = D.sbbwc.quetta, SI = D.sbbwc.sibi;
    set('#qS', Q.sub);
    kp('#kq', Q.kpis);
    set('#qCs', Q.class_sub);
    bars('#qC', Q.classifications);
    donut('#qP', Q.classifications.map((r, i) => ({ l: r.l, v: r.v, c: pal(i) })), f(Q.total), 'Quetta cases by classification', 1);
    bars('#qE', Q.eras);
    set('#qEn', Q.era_note);
    set('#gH', Q.gbv.title);
    kp('#kg', Q.gbv.kpis);
    bars('#gB', Q.gbv.categories);
    donut('#gP', Q.gbv.categories.map((r, i) => ({ l: r.l, v: r.v, c: pal(i) })), f(Q.gbv.total), 'GBV caseload by category', 1);
    set('#sS', SI.sub);
    kp('#ks', SI.kpis);
    const yrs = SI.years.map(y => y.year);
    const from = options('#sbFrom', yrs, ui.sb.from || yrs[0]), to = options('#sbTo', yrs, ui.sb.to || yrs[yrs.length - 1]);
    cols('#sbY', SI.years.filter(y => inRange(y.year, { from, to })));
    set('#sbYn', SI.years_note);
    set('#sbVs', SI.services_sub);
    bars('#sbV', SI.services);
    set('#sbVn', SI.services_note);
    set('#cH', SI.dashboard_title);
    kp('#kc', SI.dashboard_kpis);
    bars('#cB', SI.dashboard);
  },

  om(D, ui) {
    const OM = D.ombudsperson;
    set('#omSub', OM.sub);
    kp('#kom', OM.kpis);
    stack('#omS', '#omL', [{ l: 'Disposed', v: OM.disposed, c: T }, { l: 'Under trial', v: OM.pending, c: O }], OM.registered, 0.1);
    const yrs = OM.yearly.map(r => r[0]);
    const from = options('#omFrom', yrs, ui.om.from || yrs[0]), to = options('#omTo', yrs, ui.om.to || yrs[yrs.length - 1]);
    pairs('#omC', OM.yearly.filter(r => inRange(r[0], { from, to })));
    set('#omN1', OM.peak_note); set('#omN2', OM.totals_note);
  },

  wd(D, ui) {
    const W = D.wedp;
    kp('#kwd', W.kpis);
    stack('#pipe', '#pipeL', W.pipeline, W.total_applicants, 100 / 1237);
    set('#pipeN', W.pipeline_note);
    set('#rejS', W.rejections_sub);
    bars('#rej', W.rejections);
    const DS = W.districts;
    const dist = options('#wdDist', DS.map(d => d.n), ui.wd.district, 'All districts');
    const pick = DS.find(d => d.n === dist);
    const sel = $('#wdSel');
    sel.hidden = !pick;
    sel.textContent = pick ? `${pick.n}: ${f(pick.a)} applicants, ${f(pick.s)} selected (${pick.r.toFixed(1)}%), ${f(pick.t)} toolkits delivered and ${f(pick.i)} incubated.` : '';
    const MT = [['Applicants', 'a'], ['Selected', 's'], ['Selection rate', 'r'], ['Incubated', 'i']];
    seg('#sD', MT.map(m => m[0]), m => {
      const k = MT[m][1], rows = [...DS].sort((x, y) => y[k] - x[k]);
      bars('#dB', rows.map(d => ({ l: d.n, v: d[k], t: k === 'r' ? d.r.toFixed(1) + '%' : f(d[k]), s: m === 0 ? d.s : 0, c: pick && pick !== d ? G : T })), { max: k === 'r' ? 100 : max(DS.map(d => d[k])), sel: pick ? rows.indexOf(pick) : -1 });
    });
    set('#tbH', W.table_title);
    const q = $('#tbQ');
    if (q.value !== (ui.wd.q || '')) q.value = ui.wd.q || '';
    const HD = [['District', 'n'], ['Applicants', 'a'], ['Selected', 's'], ['Rate', 'r'], ['Toolkits', 't'], ['Incubated', 'i']];
    const tbl = () => {
      const { sk, sd } = ui.wd;
      const needle = (ui.wd.q || '').trim().toLowerCase();
      const rows = DS.filter(d => !needle || d.n.toLowerCase().includes(needle)).sort((x, y) => (typeof x[sk] === 'string' ? x[sk].localeCompare(y[sk]) : x[sk] - y[sk]) * sd);
      $('#tb').innerHTML = '<caption class="sr">WEDP results by district</caption><thead><tr>' + HD.map(h => `<th scope="col" tabindex=0 data-k="${h[1]}" aria-sort="${sk === h[1] ? (sd < 0 ? 'descending' : 'ascending') : 'none'}">${h[0]}${sk === h[1] ? (sd < 0 ? ' ▼' : ' ▲') : ''}</th>`).join('') + '</tr></thead><tbody>' +
        (rows.length ? rows.map(d => `<tr${pick === d ? ' class="hit"' : ''}><td>${esc(d.n)}</td><td>${f(d.a)}</td><td>${f(d.s)}</td><td><span class="pill">${d.r.toFixed(1)}%</span></td><td>${f(d.t)}</td><td>${f(d.i)}</td></tr>`).join('') : `<tr><td colspan="6">No district matches "${esc(ui.wd.q)}". Clear the search to see all districts.</td></tr>`) + '</tbody>';
    };
    $('#tb').onclick = e => { const h = e.target.closest('th'); if (!h) return; ui.wd.sd = ui.wd.sk === h.dataset.k ? -ui.wd.sd : -1; ui.wd.sk = h.dataset.k; tbl(); };
    $('#tb').onkeydown = e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); e.target.click(); } };
    q.oninput = () => { ui.wd.q = q.value; tbl(); };
    tbl();
    const n = $('#tbN');
    n.className = 'note' + (W.pending.length ? ' warn' : '');
    n.textContent = W.pending_note;
    bars('#tr', W.trades.map(t => ({ l: t[0], v: t[1], s: t[2], t: `${f(t[1])} (${P(t[2], t[1])} sel.)`, c: T })));
    bars('#sec', W.sectors);
    set('#secN', W.sectors_note);
    set('#ageS', W.age_note);
    cols('#age', W.age_groups);
    set('#tkH', W.dispatch_title);
    bars('#tk', W.dispatch);
    set('#tkN', W.actions_note);
  },

  en(D, ui) {
    const EN = D.fund;
    kp('#ken', EN.kpis);
    donut('#eB', [{ l: 'Both tranches received', v: EN.both, c: T }, { l: 'First tranche only', v: EN.first_only, c: O }], f(EN.beneficiaries), 'women', 1);
    const dist = options('#enDist', EN.districts.map(d => d.l), ui.en.district, 'All districts');
    const pi = EN.districts.findIndex(d => d.l === dist);
    bars('#eD', EN.districts.map((d, i) => ({ ...d, c: pi >= 0 && i !== pi ? G : d.c })), { sel: pi });
    const pick = EN.districts[pi];
    set('#eDn', pick ? `${pick.l}: ${f(pick.v)} women, ${P(pick.v, EN.district_total)} of beneficiaries listed by district.` : EN.district_note);
    donut('#eDP', EN.district_pie, f(EN.district_total), 'Beneficiaries by district', 1);
    set('#eAh', EN.allocation_title); set('#ePh', EN.pool_title);
    donut('#eA', EN.allocation, EN.allocated_text, 'allocated', 1);
    donut('#eP', EN.pool, EN.pool_text, 'available', 1);
    set('#rgS', EN.recovery_sub);
    bars('#rgB', EN.recovery);
    const rg = $('#rg');
    if (!rg.dataset.set) { rg.value = Math.min(12, EN.projection_months); rg.dataset.set = '1'; }
    const upd = () => { const m = +rg.value; $('#rgO').innerHTML = `<span class="big">Rs. ${(m * EN.monthly).toFixed(3)}M</span> expected over ${m} month${m > 1 ? 's' : ''}`; };
    rg.oninput = upd;
    upd();
    set('#rgN', EN.recovery_note);
  },

  hl(D, ui) {
    const H = D.helpline;
    kp('#khl', H.kpis);
    const yrs = H.years.map(y => y.year);
    const from = options('#hlFrom', yrs, ui.hl.from || yrs[0]), to = options('#hlTo', yrs, ui.hl.to || yrs[yrs.length - 1]);
    const Y = H.years.filter(y => inRange(y.year, { from, to }));
    seg('#sY', ['Cases', 'Per month', 'Per day'], m => {
      const k = ['cases', 'per_month', 'per_day'][m];
      cols('#hY', Y.map(y => ({ l: y.label, v: y[k], t: m === 2 ? y.per_day.toFixed(2) : m ? y.per_month.toFixed(1) : f(y.cases), c: y.color, s: m === 1 ? `${f(y.cases)} cases` : `${y.per_month.toFixed(1)}/mo` })));
    });
    set('#hYn', H.volume_note);
    const Cs = H.categories, HT = H.cat_total;
    const hc = $('#hC');
    let sel = +(hc.dataset.s || 0);
    if (sel >= Cs.length) sel = 0;
    const cat = i => {
      hc.dataset.s = i;
      bars('#hC', Cs.map((c, j) => ({ l: c[0], v: c[1], t: `${f(c[1])} (${P(c[1], HT)})`, c: j === i ? R : T })), { cl: 1, sel: i });
      const top3 = Cs.slice(0, 3);
      $('#hCn').innerHTML = `<b>${esc(Cs[i][0])}</b>: ${f(Cs[i][1])} cases, ${P(Cs[i][1], HT)} of all calls, ranked #${i + 1} of ${Cs.length}.${top3.length === 3 ? ` ${esc(top3[0][0])}, ${esc(top3[1][0])} and ${esc(top3[2][0])} together make up ${P(sum(top3.map(c => c[1])), HT)}.` : ''}`;
    };
    hc.onclick = e => { const r = e.target.closest('.br'); if (r) cat(+r.dataset.i); };
    hc.onkeydown = e => { if (e.key === 'Enter' || e.key === ' ') { const r = e.target.closest('.br'); if (r) { e.preventDefault(); cat(+r.dataset.i); } } };
    cat(sel);
    donut('#hP', Cs.map((r, i) => ({ l: r[0], v: r[1], c: pal(i) })), f(HT), 'Helpline cases by category', 1);
    set('#hOs', H.other_description);
    cols('#hO', Y.map(y => ({ l: y.label, v: y.other, t: f(y.other), c: y.other_color, s: y.other_share.toFixed(1) + '% of cases' })));
    set('#hOn', H.other_note);
  },

  wz(D) {
    const WZ = D.women_bazar;
    kp('#kwz', WZ.kpis);
    cols('#wzC', WZ.bazars);
    set('#wzA', WZ.about); set('#wzP', WZ.allotment);
  },

  ho(D) {
    const HO = D.hostels;
    kp('#kho', HO.kpis);
    set('#hoS', HO.sub);
    cols('#hoC', HO.sites);
    set('#hoL', HO.locations + '.'); set('#hoA', HO.allotment); set('#hoP', HO.purpose);
  },

  wb(D) {
    set('#wbS', D.wbic.sub);
    $('#wbG').innerHTML = D.wbic.districts.map(n => `<div class="hq">${esc(n)}</div>`).join('');
  }
};

/** Tab id -> the section of D it draws. */
export const TAB_DATA = { ov: 'overview', ft: 'footprint', po: 'positions', bu: 'budget', ps: 'psdp', sb: 'sbbwc', om: 'ombudsperson', wd: 'wedp', en: 'fund', hl: 'helpline', wz: 'women_bazar', ho: 'hostels', wb: 'wbic' };
