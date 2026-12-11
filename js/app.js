/*
 * Women Development Department Data Portal - Government of Balochistan
 *
 * This file draws every chart on the page from one data object (data/portal-data.json).
 * To feed the portal with live data, change DATA_URL below to an endpoint that returns the
 * same JSON structure (see docs/DATA_DICTIONARY.md). Nothing else needs to change.
 *
 * File layout:
 *   1. Settings and small helpers
 *   2. Chart helpers (kp, bars, cols, donut, pairs, seg)
 *   3. render(D): one block per tab, in the same order as the tabs on the page
 */
'use strict';

/* ---------- 1. Settings and small helpers ---------- */
const DATA_URL = 'data/portal-data.json';

const $ = s => document.querySelector(s);
const f = n => n.toLocaleString('en-US');
const P = (a, b) => (a / b * 100).toFixed(1) + '%';
const sum = a => a.reduce((x, y) => x + y, 0);
const max = a => Math.max(...a);
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

/* Colours are CSS variables defined in css/styles.css (they switch for dark mode). */
const T = 'var(--t)', O = 'var(--o)', R = 'var(--r)', B = 'var(--b)', G = 'var(--g)';
const PIE = [T, B, O, R, '#7a5cc4', '#c9a227', '#2a9d8f', '#8d6e63', G];

/* ---------- 2. Chart helpers ---------- */
/* KPI cards. Each item is [label, value, note]. */
function kp(id, a) {
  $(id).innerHTML = a.map(k => `<div class="c k"><span>${esc(k[0])}</span><b>${esc(k[1])}</b><small>${esc(k[2])}</small></div>`).join('');
}
/* Horizontal bars. Row: {l: label, v: value, t: text at right, c: colour, s: optional second (selected) value}. */
function bars(id, rows, o = {}) {
  const m = o.max || max(rows.map(r => r.v));
  $(id).innerHTML = rows.map((r, i) => `<div class="br${o.cl ? ' cl' : ''}" data-i="${i}" ${o.cl ? 'tabindex=0' : ''}><span class="bl">${esc(r.l)}</span><span class="bt"><i style="width:${r.v / m * 100}%;background:${r.c || T}"></i>${r.s ? `<i class="s" style="width:${r.s / m * 100}%"></i>` : ''}</span><span class="bv">${esc(r.t || f(r.v))}</span></div>`).join('');
}
/* Vertical columns. Row: {l: label, v: value, t: text above, c: colour, s: small text below}. */
function cols(id, rows) {
  const m = max(rows.map(r => r.v));
  $(id).innerHTML = rows.map(r => `<div class="co"><b>${esc(r.t)}</b><div class="cb"><i style="height:${r.v / m * 100}%;background:${r.c}"></i></div><em>${esc(r.l)}</em><small>${esc(r.s || '')}</small></div>`).join('');
}
/* Pairs of columns (registered / disposed). Row: [label, first, second]. */
function pairs(id, rows) {
  const m = max(rows.map(r => r[1]));
  $(id).innerHTML = rows.map(r => `<div class="co"><b style="font-size:12px">${r[1]}<br>${r[2]}</b><div class="cb" style="gap:3px"><i style="height:${r[1] / m * 100}%;background:${T}"></i><i style="height:${r[2] / m * 100}%;background:${G}"></i></div><em>${esc(r[0])}</em></div>`).join('');
}
/* Donut or pie. Segment: {l: label, v: value, c: colour, t: optional text}. pie=true removes the centre label. */
function donut(id, sg, ct, cs, pie) {
  const t = sum(sg.map(s => s.v));
  let a = 0;
  const g = sg.map(s => `${s.c} ${a / t * 360}deg ${(a += s.v) / t * 360}deg`).join(',');
  $(id).innerHTML = `<div class="dn${pie ? ' pie' : ''}" role="img" aria-label="${esc(cs)}" style="background:conic-gradient(${g})"><div><b>${esc(ct)}</b><small>${esc(cs)}</small></div></div><div class="lg v">${sg.map(s => `<span><i style="background:${s.c}"></i>${esc(s.l)}: <b>${esc(s.t || f(s.v))}</b> (${P(s.v, t)})</span>`).join('')}</div>`;
}
/* Small pill buttons that switch a chart. cb(index) is called on every click and once at the start. */
function seg(id, opts, cb) {
  const e = $(id);
  e.className = 'seg';
  e.innerHTML = opts.map((o, i) => `<button class="${i ? '' : 'on'}">${esc(o)}</button>`).join('');
  e.onclick = ev => {
    const b = ev.target.closest('button');
    if (!b) return;
    [...e.children].forEach(x => x.classList.remove('on'));
    b.classList.add('on');
    cb([...e.children].indexOf(b));
  };
  cb(0);
}

/* Tab switching */
document.querySelector('.tabs').onclick = e => {
  const b = e.target.closest('button');
  if (!b) return;
  document.querySelectorAll('.tabs button').forEach(x => x.classList.toggle('on', x === b));
  document.querySelectorAll('.pane').forEach(p => p.classList.toggle('on', p.id === b.dataset.p));
};

/* Load the data, then draw the page */
fetch(DATA_URL, { cache: 'no-store' })
  .then(r => { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
  .then(render)
  .catch(err => {
    const box = $('#err');
    box.hidden = false;
    box.innerHTML = '<b>The data could not be loaded.</b> (' + esc(err.message) + ') If you opened index.html directly from your computer, run a local web server in this folder instead (see README.md), or open the deployed site.';
  });

/* ---------- 3. Page content ---------- */
function render(D) {
  const H = D.helpline, W = D.wedp, FT = D.footprint, PS = D.psdp, HO = D.hostels, PO = D.positions;
  const EN = D.fund, BU = D.budget, SB = D.sbbwc, OM = D.ombudsperson, WZ = D.women_bazar;

  /* ===== Overview ===== */
  const YC = [G, T, T, B, B, R]; /* one colour per year column; the latest year is highlighted */
  kp('#kov', D.overview.kpis);
  cols('#ovY', H.years.map((y, i) => ({ l: y.label, v: y.cases, t: f(y.cases), c: YC[i] })));
  const FN = D.overview.funnel;
  bars('#ovF', FN.map((x, i) => ({ l: x[0], v: x[1], t: `${f(x[1])} (${P(x[1], FN[0][1])})`, c: i < 3 ? T : O })), { max: FN[0][1] });

  /* ===== Divisional footprint ===== */
  const nA = FT.active_hqs.length, nT = FT.total_divisional_hqs, TD = FT.total_districts;
  donut('#fD', [{ l: 'Active HQs', v: nA, c: T }, { l: 'Remaining HQs', v: nT - nA, c: O }], P(nA, nT), `of ${nT} HQs`);
  $('#fH').innerHTML = FT.active_hqs.map(n => `<div class="hq">${esc(n)}</div>`).join('');
  bars('#fB', [
    { l: 'All districts', v: TD, t: `${TD} (100%)`, c: G },
    { l: 'With HQ presence', v: nA, t: `${nA} (${P(nA, TD)})`, c: T },
    { l: 'Remaining districts', v: TD - nA, t: `${TD - nA} (${P(TD - nA, TD)})`, c: O }
  ], { max: TD });
  $('#fT').textContent = `Coverage against all ${TD} districts`;
  $('#fN').textContent = `The ${TD - nA} remaining districts include the other ${nT - nA} divisional headquarters.`;

  /* ===== Number of positions ===== */
  const POC = [T, B, O, R];
  const POS = PO.categories.map((p, i) => ({ l: p[0], v: p[1], c: POC[i] }));
  kp('#kpo', PO.kpis);
  $('#poS').innerHTML = POS.map(p => `<div style="width:${p.v / PO.sanctioned * 100}%;background:${p.c}" title="${esc(p.l)}: ${p.v}">${p.v > 30 ? p.v : ''}</div>`).join('');
  $('#poL').innerHTML = POS.map(p => `<span><i style="background:${p.c}"></i>${esc(p.l)} ${p.v} (${P(p.v, PO.sanctioned)})</span>`).join('');
  donut('#poP', POS.map(p => ({ l: p.l, v: p.v, c: p.c })), String(PO.sanctioned), 'Sanctioned posts', 1);
  bars('#poB', POS, { max: max(POS.map(p => p.v)) });

  /* ===== Budget ===== */
  kp('#kbu', BU.kpis);
  const S1 = BU.split_2025_26, S2 = BU.split_2026_27;
  const split = (id, s, label) => donut(id, [
    { l: 'Salaried', v: s.salaried, c: T, t: `Rs. ${s.salaried}M` },
    { l: 'Non-salaried', v: s.non_salaried, c: O, t: `Rs. ${s.non_salaried}M` }
  ], `Rs. ${(s.salaried + s.non_salaried).toFixed(2)}M`, label, 1);
  split('#buA', S1, '2025-26');
  split('#buB', S2, '2026-27');
  seg('#sBu', ['By budget size', 'By non-salaried share'], m => {
    const r = [...BU.offices].sort((a, b) => m ? b[3] - a[3] || b[1] - a[1] : b[1] - a[1]);
    $('#buO').innerHTML = r.map(o => `<div class="br"><span class="bl">${esc(o[0])} (Rs. ${o[1]}M)</span><span class="bt"><i style="width:${o[2]}%;background:${T}"></i><i style="left:${o[2]}%;width:${o[3]}%;background:${O}"></i></span><span class="bv">${o[2]} / ${o[3]}</span></div>`).join('');
  });
  const LCC = [B, T, G, G];
  bars('#lcB', BU.law_charges.map((r, i) => ({ l: r[0], v: r[1], t: r[1] > 0 ? `Rs. ${r[1]} ${BU.law_charges_unit}` : 'Rs. 0 (none)', c: LCC[i] })), { max: max(BU.law_charges.map(r => r[1])) });

  /* ===== PSDP ===== */
  kp('#kps', PS.kpis);
  const SCH = PS.top_schemes;
  seg('#sP', ['Rs. million', 'Share of cost'], m => bars('#pB', SCH.map((p, i) => ({ l: p[0], v: p[1], t: m ? P(p[1], PS.total_cost_m) : 'Rs. ' + p[1] + 'M', c: i === SCH.length - 1 ? O : T })), { max: max(SCH.map(p => p[1])) }));
  const BE = PS.budget_vs_expenditure, BEC = [T, B, O];
  const BET = ['100%', P(BE[1][1], BE[0][1]) + ' of allocation', P(BE[2][1], BE[1][1]) + ' of released'];
  bars('#pE', BE.map((r, i) => ({ l: r[0], v: r[1], t: r[1].toFixed(2) + ' (' + BET[i] + ')', c: BEC[i] })), { max: BE[0][1] });
  const NS = PS.new_schemes, NST = sum(NS.map(r => r[1])), NSC = [T, B, O];
  bars('#pN', NS.map((r, i) => ({ l: r[0], v: r[1], t: 'Rs. ' + r[1].toFixed(2) + 'M (' + P(r[1], NST) + ')', c: NSC[i] })), { max: max(NS.map(r => r[1])) });

  /* ===== SBBWC statistics ===== */
  seg('#sSb', ['Quetta centre', 'Sibi centre'], m => ['q', 's'].forEach((k, i) => $('#sb' + k).classList.toggle('on', i === m)));
  /* Quetta centre */
  const Q = SB.quetta, QC = Q.classifications, QT = sum(QC.map(r => r[1]));
  kp('#kq', Q.kpis);
  bars('#qC', QC.map((r, i) => ({ l: r[0], v: r[1], t: `${r[1]} (${P(r[1], QT)})`, c: i === QC.length - 1 ? G : (r[0] === 'Domestic Violence' || r[0] === 'Unlawful Marriages') ? R : T })), { max: max(QC.map(r => r[1])) });
  donut('#qP', QC.map((r, i) => ({ l: r[0], v: r[1], c: PIE[i] })), f(QT), 'Quetta cases by classification', 1);
  const EC = [R, T, B];
  bars('#qE', Q.eras.map((e, i) => ({ l: e.label, v: e.per_year, t: `${e.per_year.toFixed(1)} a year, ${e.per_month.toFixed(1)} a month, ${e.per_day.toFixed(2)} a day`, c: EC[i] })), { max: max(Q.eras.map(e => e.per_year)) });
  const GB = Q.gbv, GT = sum(GB.categories.map(r => r[1])), GC = [T, B, O, G];
  kp('#kg', GB.kpis);
  bars('#gB', GB.categories.map((r, i) => ({ l: r[0], v: r[1], t: `${r[1]} (${P(r[1], GT)})`, c: GC[i] })), { max: max(GB.categories.map(r => r[1])) });
  donut('#gP', GB.categories.map((r, i) => ({ l: r[0], v: r[1], c: PIE[i] })), f(GT), 'GBV caseload by category', 1);
  /* Sibi centre */
  const SI = SB.sibi, pk = SI.yearly_cases.indexOf(max(SI.yearly_cases));
  kp('#ks', SI.kpis);
  cols('#sbY', SI.yearly_cases.map((v, i) => ({ l: "'" + String((SI.start_year + i) % 100).padStart(2, '0'), v, t: v, c: i === pk ? O : i === SI.yearly_cases.length - 1 ? G : T })));
  const SVC = [T, O, B];
  bars('#sbV', SI.services.map((r, i) => ({ l: r[0], v: r[1], t: `${r[1]} (${P(r[1], SI.total_cases)})`, c: SVC[i] })), { max: max(SI.services.map(r => r[1])) });
  const CD = SI.case_dashboard, CT = sum(CD.categories.map(r => r[1]));
  kp('#kc', CD.kpis);
  bars('#cB', CD.categories.map((r, i) => ({ l: r[0], v: r[1], t: `${r[1]} (${P(r[1], CT)})`, c: i ? B : R })), { max: max(CD.categories.map(r => r[1])) });

  /* ===== Ombudsperson ===== */
  kp('#kom', OM.kpis);
  const reg = sum(OM.yearly.map(r => r[1])), dis = sum(OM.yearly.map(r => r[2])), pct = dis / reg * 100;
  $('#omS').innerHTML = `<div style="width:${pct.toFixed(1)}%;background:${T}">${dis}</div><div style="width:${(100 - pct).toFixed(1)}%;background:${O}"></div>`;
  $('#omL').innerHTML = `<span><i style="background:${T}"></i>Disposed ${dis} (${P(dis, reg)})</span><span><i style="background:${O}"></i>Under trial ${reg - dis} (${P(reg - dis, reg)})</span>`;
  pairs('#omC', OM.yearly);

  /* ===== WEDP ===== */
  kp('#kwd', W.kpis);
  const PLC = [T, B, O, R];
  $('#pipe').innerHTML = W.pipeline.map((p, i) => `<div style="width:${p[1] / W.total_applicants * 100}%;background:${PLC[i]}" title="${esc(p[0])}: ${p[1]}">${p[1] > 100 ? p[1] : ''}</div>`).join('');
  $('#pipeL').innerHTML = W.pipeline.map((p, i) => `<span><i style="background:${PLC[i]}"></i>${esc(p[0])} ${p[1]} (${P(p[1], W.total_applicants)})</span>`).join('');
  const RJ = W.rejections, RT = sum(RJ.map(r => r[1]));
  bars('#rej', RJ.map((r, i) => ({ l: r[0], v: r[1], t: `${r[1]} (${P(r[1], RT)})`, c: i === RJ.length - 1 ? G : O })));
  const DS = W.districts.map(d => ({ n: d.name, a: d.applicants, s: d.selected, t: d.toolkits, i: d.incubated, r: d.selected / d.applicants * 100 }));
  const MT = [['Applicants', 'a'], ['Selected', 's'], ['Selection rate', 'r'], ['Incubated', 'i']];
  seg('#sD', MT.map(m => m[0]), m => {
    const k = MT[m][1], rows = [...DS].sort((x, y) => y[k] - x[k]);
    bars('#dB', rows.map(d => ({ l: d.n, v: d[k], t: k === 'r' ? d.r.toFixed(1) + '%' : f(d[k]), s: m === 0 ? d.s : 0, c: T })), { max: k === 'r' ? 100 : max(DS.map(d => d[k])) });
  });
  let sk = 'a', sd = -1;
  function tbl() {
    const rows = [...DS].sort((x, y) => (typeof x[sk] === 'string' ? x[sk].localeCompare(y[sk]) : x[sk] - y[sk]) * sd);
    const HD = [['District', 'n'], ['Applicants', 'a'], ['Selected', 's'], ['Rate', 'r'], ['Toolkits', 't'], ['Incubated', 'i']];
    $('#tb').innerHTML = '<tr>' + HD.map(h => `<th tabindex=0 data-k="${h[1]}">${h[0]}${sk === h[1] ? (sd < 0 ? ' ▼' : ' ▲') : ''}</th>`).join('') + '</tr>' +
      rows.map(d => `<tr><td>${esc(d.n)}</td><td>${d.a}</td><td>${d.s}</td><td><span class="pill">${d.r.toFixed(1)}%</span></td><td>${d.t}</td><td>${d.i}</td></tr>`).join('');
  }
  $('#tb').onclick = e => { const h = e.target.closest('th'); if (!h) return; sd = sk === h.dataset.k ? -sd : -1; sk = h.dataset.k; tbl(); };
  $('#tb').onkeydown = e => { if (e.key === 'Enter') e.target.click(); };
  tbl();
  bars('#tr', W.trades.map(t => ({ l: t[0], v: t[1], s: t[2], t: `${t[1]} (${P(t[2], t[1])} sel.)`, c: T })), { max: max(W.trades.map(t => t[1])) });
  const SC = W.sectors;
  bars('#sec', SC.map((s, i) => ({ l: s.label, v: s.applicants, t: `${s.applicants} applicants (${P(s.applicants, W.total_applicants)})`, c: i ? B : T, s: s.selected })), { max: max(SC.map(s => s.applicants)) });
  $('#sec').insertAdjacentHTML('beforeend', '<div class="note">' + SC.map(s => `${esc(s.short_name)} (${esc(s.examples)}): ${s.selected} selected (${P(s.selected, W.total_selected)}) and ${s.seed_grants} seed grants.`).join(' ') + '</div>');
  const AC = [G, T, O, T];
  cols('#age', W.age_groups.map((a, i) => ({ l: a[0], v: a[1], t: a[1], s: a[2] + '% incubation', c: AC[i] })));
  bars('#tk', W.toolkit_dispatch.map((x, i) => ({ l: x[0], v: x[1], t: x[2], c: i ? O : T })), { max: max(W.toolkit_dispatch.map(x => x[1])) });

  /* ===== Women Economic Empowerment Fund ===== */
  const due = Date.parse(EN.first_instalment_date + 'T00:00:00Z');
  const cd = Math.ceil((due - Date.now()) / 864e5);
  const dueText = new Date(due).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
  kp('#ken', [...EN.kpis, ['First instalment due', dueText, cd > 0 ? `In ${cd} day${cd > 1 ? 's' : ''}` : cd === 0 ? 'Due today' : 'Date has passed']]);
  donut('#eB', [{ l: 'Both tranches received', v: EN.tranches.both, c: T }, { l: 'First tranche only', v: EN.tranches.first_only, c: O }], String(EN.tranches.both + EN.tranches.first_only), 'women', 1);
  const DT = EN.districts, DTT = sum(DT.map(r => r[1]));
  bars('#eD', DT.map((r, i) => ({ l: r[0], v: r[1], t: `${r[1]} (${P(r[1], DTT)})`, c: i === 0 ? T : r[0] === 'Other (all)' ? O : B })), { max: max(DT.map(r => r[1])) });
  const top2 = DT.slice(0, 2), oth = DT.find(r => r[0] === 'Other (all)'), rest = DT.filter(r => !top2.includes(r) && r !== oth);
  donut('#eDP', [
    { l: top2[0][0], v: top2[0][1], c: T }, { l: top2[1][0], v: top2[1][1], c: B },
    { l: 'Other districts', v: oth[1], c: O }, { l: `${rest.length} listed districts`, v: sum(rest.map(r => r[1])), c: G }
  ], String(DTT), 'Beneficiaries by district', 1);
  const AL = EN.allocation, PL = EN.pool;
  donut('#eA', [{ l: 'Disbursed', v: AL.disbursed, c: T, t: `Rs. ${AL.disbursed}M` }, { l: 'Closing balance', v: AL.closing_balance, c: O, t: `Rs. ${AL.closing_balance}M` }], `Rs. ${AL.allocated}M`, 'allocated', 1);
  donut('#eP', [{ l: 'New budget', v: PL.new_budget, c: T, t: `Rs. ${PL.new_budget}M` }, { l: 'Carryover', v: PL.carryover, c: O, t: `Rs. ${PL.carryover}M` }], `Rs. ${PL.new_budget + PL.carryover}M`, 'available', 1);
  const rate = EN.recovery.women_repaying * EN.recovery.instalment_pkr / 1e6; /* Rs. million recovered each month */
  bars('#rgB', [['Month 1 (12 Dec 2026)', 1], ['3 months (Dec to Feb)', 3], ['6 months (Dec to May)', 6]].map(r => ({ l: r[0], v: r[1] * rate, t: 'Rs. ' + (r[1] * rate).toFixed(3) + 'M', c: B })), { max: 6 * rate });
  const upd = () => { const m = +$('#rg').value; $('#rgO').innerHTML = `<span class="big">Rs. ${(m * rate).toFixed(3)}M</span> expected over ${m} month${m > 1 ? 's' : ''}`; };
  $('#rg').oninput = upd;
  upd();

  /* ===== Helpline 1089 ===== */
  const C = H.categories, HT = sum(C.map(c => c[1]));
  kp('#khl', H.kpis);
  seg('#sY', ['Cases', 'Per month', 'Per day'], m => {
    const k = ['cases', 'per_month', 'per_day'][m];
    cols('#hY', H.years.map((y, i) => ({ l: y.label, v: y[k], t: m === 2 ? y[k].toFixed(2) : m ? y[k].toFixed(1) : f(y[k]), c: YC[i], s: m === 0 ? `${y.per_month}/mo` : m === 1 ? `${y.cases} cases` : `${y.per_month}/mo` })));
  });
  function cat(i) {
    bars('#hC', C.map((c, j) => ({ l: c[0], v: c[1], t: `${f(c[1])} (${P(c[1], HT)})`, c: j === i ? R : T })), { cl: 1 });
    document.querySelectorAll('#hC .br').forEach((e, j) => e.classList.toggle('sel', j === i));
    $('#hCn').innerHTML = `<b>${esc(C[i][0])}</b>: ${f(C[i][1])} cases, ${P(C[i][1], HT)} of all calls, ranked #${i + 1} of ${C.length}. ${esc(C[0][0])}, ${esc(C[1][0])} and ${esc(C[2][0])} together make up ${P(C[0][1] + C[1][1] + C[2][1], HT)}.`;
  }
  $('#hC').onclick = e => { const r = e.target.closest('.br'); if (r) cat(+r.dataset.i); };
  $('#hC').onkeydown = e => { if (e.key === 'Enter') { const r = e.target.closest('.br'); if (r) cat(+r.dataset.i); } };
  cat(0);
  donut('#hP', C.map((r, i) => ({ l: r[0], v: r[1], c: PIE[i] })), f(HT), 'Helpline cases by category', 1);
  const shares = H.other_cases.map((v, i) => v / H.years[i].cases), peakShare = shares.indexOf(max(shares));
  cols('#hO', H.other_cases.map((v, i) => ({ l: H.years[i].label, v, t: v, c: i === peakShare ? R : i === 0 ? G : T, s: P(v, H.years[i].cases) + ' of cases' })));

  /* ===== Women Bazar ===== */
  kp('#kwz', WZ.kpis);
  cols('#wzC', WZ.bazars.map(n => ({ l: n, v: WZ.shops_per_bazar, t: String(WZ.shops_per_bazar), s: 'shops', c: T })));

  /* ===== Hostels ===== */
  kp('#kho', HO.kpis);
  cols('#hoC', HO.sites.map(s => ({ l: s, v: HO.rooms_per_site, t: `${HO.rooms_per_site} rooms`, s: `${HO.suites_per_site} suites`, c: T })));

  /* ===== WBIC ===== */
  $('#wbG').innerHTML = D.wbic.districts.map(n => `<div class="hq">${esc(n)}</div>`).join('');
}
