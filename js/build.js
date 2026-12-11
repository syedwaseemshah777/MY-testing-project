/*
 * Builds the portal's data object D from validated datasets (rows keyed by dataset name).
 * Every KPI card, total, percentage and sentence with a figure is calculated here, so nothing typed
 * can disagree with the tables. No DOM access: the Node tools and tests use this file too.
 *
 * build(ds, { now }) returns D. Each section is built on its own; if one fails, D[section] is
 * { error: '...' } and the other sections are unaffected.
 * checks(ds) returns cross-table warnings (for Check data, the snapshot job and the tests).
 */

export const SCHEMA_VERSION = 1;

/* ---------- formatting helpers ---------- */
export const f = n => Number(n).toLocaleString('en-US', { maximumFractionDigits: 2 });
export const P = (a, b) => (b ? (a / b * 100).toFixed(1) : '0.0') + '%';
const P0 = (a, b) => P(a, b).replace(/\.0%$/, '%'); // "100%" rather than "100.0%"
const rs = (v, d) => 'Rs. ' + Number(v).toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d }) + 'M';
const rsA = v => rs(v, Number.isInteger(v) ? 0 : 2);
const sum = (a, k) => a.reduce((s, x) => s + (k === undefined ? x : typeof k === 'function' ? k(x) : x[k]), 0);
const WORDS = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve'];
const nw = n => WORDS[n] || f(n);
const cap = s => s.charAt(0).toUpperCase() + s.slice(1);
const and = a => (a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1]);
const plural = (n, one, many) => (n === 1 ? one : many || one + 's');
export const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const MA = MONTHS.map(m => m.slice(0, 3));
const isLeap = y => (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0;
/** Days from 1 January to the end of the given number of months. */
export const daysCovered = (year, months) => [31, isLeap(year) ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31].slice(0, months).reduce((a, b) => a + b, 0);
const parseDate = s => { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(s || '')); return m ? new Date(Date.UTC(+m[1], m[2] - 1, +m[3])) : null; };
export const dShort = d => `${d.getUTCDate()} ${MA[d.getUTCMonth()]} ${d.getUTCFullYear()}`;
const dLong = d => `${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]} ${d.getUTCFullYear()}`;
const byFY = (a, b) => String(a.fiscal_year).localeCompare(String(b.fiscal_year));

/* Colours: CSS variables from css/styles.css. Palette colours are given out by position and repeat
   when there are more rows than colours. */
export const C = { T: 'var(--t)', O: 'var(--o)', R: 'var(--r)', B: 'var(--b)', G: 'var(--g)' };
export const PALETTE = [C.T, C.B, C.O, C.R, '#7a5cc4', '#c9a227', '#2a9d8f', '#8d6e63', C.G];
export const pal = i => PALETTE[i % PALETTE.length];

/** Tab id -> settings section name. */
export const TAB_SECTION = { ft: 'footprint', po: 'positions', bu: 'budget', ps: 'psdp', sb: 'sbbwc', om: 'ombudsperson', wd: 'wedp', en: 'fund', hl: 'helpline', wz: 'women_bazar', ho: 'hostels', wb: 'wbic' };

function settingsReader(rows) {
  const map = new Map((rows || []).map(r => [`${r.section}.${r.key}`, r.value]));
  const S = (k, d = '') => (map.has(k) && map.get(k) !== '' ? map.get(k) : d);
  const SN = (k, d = 0) => { const v = Number(String(S(k, '')).replace(/,/g, '')); return S(k, '') === '' || !Number.isFinite(v) ? d : v; };
  return { S, SN, map };
}
const need = (ds, name) => {
  const r = ds[name];
  if (!r) throw new Error(`No data for ${name}.`);
  if (!r.length) throw new Error(`No published rows in ${name}.`);
  return r;
};

/* ---------- sections ---------- */
function psdpYear(ds, F) {
    const schAll = need(ds, 'psdp_schemes');
    const fyS = [...new Set(schAll.map(s => s.fiscal_year))].sort();
    const sfy = fyS.includes(F.fiscal_year) ? F.fiscal_year : (fyS.filter(y => y <= F.fiscal_year).pop() || fyS[fyS.length - 1]);
    const sch = schAll.filter(s => s.fiscal_year === sfy);
    const single = sch.filter(s => s.schemes_count === 1).sort((a, b) => b.approved_cost_m - a.approved_cost_m);
    const top = single.slice(0, 5), rest = [...single.slice(5), ...sch.filter(s => s.schemes_count !== 1)];
    const total = sum(sch, 'approved_cost_m'), count = sum(sch, 'schemes_count'), topSum = sum(top, 'approved_cost_m'), restN = sum(rest, 'schemes_count');
    const rows = [...top.map(s => ({ l: s.scheme, v: s.approved_cost_m, c: C.T })), ...(rest.length ? [{ l: `Remaining ${restN} ${plural(restN, 'scheme')} combined`, v: sum(rest, 'approved_cost_m'), c: C.O }] : [])];
    const nsAll = ds.psdp_new_schemes || [];
    const nfy = [...new Set(nsAll.map(s => s.fiscal_year))].sort().pop();
    const ns = nsAll.filter(s => s.fiscal_year === nfy), nst = sum(ns, 'cost_m');
    const util = F.released_m ? F.expenditure_m / F.released_m * 100 : 0;
    return {
      fiscal_year: F.fiscal_year, total_cost_m: total, count, completed: F.schemes_completed,
      allocated: F.allocated_m, released: F.released_m, spent: F.expenditure_m, utilisation: util,
      top_title: `Top ${top.length} schemes by approved cost`,
      top_schemes: rows,
      top_note: `The top ${top.length} schemes hold ${rs(topSum, 0)}, or ${P(topSum, total)} of the ${rs(total, 0)} total.`,
      budget_vs_expenditure: [
        { l: 'Allocated budget', v: F.allocated_m, t: `${F.allocated_m.toFixed(2)} (100%)`, c: C.T },
        { l: 'Released funds', v: F.released_m, t: `${F.released_m.toFixed(2)} (${P(F.released_m, F.allocated_m)} of allocation)`, c: C.B },
        { l: 'Actual expenditure', v: F.expenditure_m, t: `${F.expenditure_m.toFixed(2)} (${P(F.expenditure_m, F.released_m)} of released)`, c: C.O }
      ],
      bve_title: `Budget to expenditure, ${F.fiscal_year}`,
      status_note: `${count} of ${count + F.schemes_completed} schemes are actively executing, and ${F.schemes_completed} ${plural(F.schemes_completed, 'scheme is', 'schemes are')} completed.`,
      new_year: nfy || '', new_total: nst,
      new_title: nfy ? `New schemes approved for ${nfy}` : 'New schemes approved',
      new_sub: ns.length ? `${rs(nst, 2)} across ${ns.length} ${plural(ns.length, 'scheme')}.` : 'No new schemes have been published yet.',
      new_schemes: ns.map((r, i) => ({ l: r.scheme, v: r.cost_m, t: `Rs. ${r.cost_m.toFixed(2)}M (${P(r.cost_m, nst)})`, c: pal(i) })),
      kpis: [
        [`Approved cost, ${count} ongoing schemes`, rs(total, 0), `Top ${top.length} hold ${P(topSum, total)}`],
        ['Allocated budget', rs(F.allocated_m, 2), `FY ${F.fiscal_year}`],
        ['Funds released', rs(F.released_m, 2), `${(F.released_m / F.allocated_m * 100).toFixed(2)}% of allocation`],
        ['Actual expenditure', rs(F.expenditure_m, 2), `${util.toFixed(2)}% of released`],
        ...(ns.length ? [[`New schemes ${nfy}`, rs(nst, 2), `${ns.length} ${plural(ns.length, 'scheme')} approved`]] : [])
      ]
    };
}

const SECTIONS = {
  helpline(ds, { S }) {
    const years = [...need(ds, 'helpline_yearly')].sort((a, b) => a.year - b.year).map(r => {
      const days = daysCovered(r.year, r.months_covered);
      return { year: r.year, label: r.months_covered < 12 ? `${r.year} (${r.months_covered}m)` : String(r.year), months: r.months_covered, days, partial: r.months_covered < 12, cases: r.cases, per_month: r.cases / r.months_covered, per_day: r.cases / days, other: r.other_cases };
    });
    const categories = [...need(ds, 'helpline_categories')].sort((a, b) => b.cases - a.cases).map(r => [r.category, r.cases]);
    const tot = sum(years, 'cases'), months = sum(years, 'months'), days = sum(years, 'days');
    const first = years[0], last = years[years.length - 1], prev = years[years.length - 2];
    years.forEach((y, i) => { y.color = i === years.length - 1 ? C.R : C.T; y.other_share = y.cases ? y.other / y.cases * 100 : 0; });
    let volume_note = '';
    if (prev) {
      const d = (last.cases / prev.cases - 1) * 100;
      volume_note = `${last.year}${last.partial ? ' year to date' : ''} is ${Math.abs(d).toFixed(0)}% ${d >= 0 ? 'above' : 'below'} the full ${prev.year} total${last.partial ? `, after only ${nw(last.months)} months` : ''}.`;
    }
    const peak = years.reduce((a, b) => (b.other_share > a.other_share ? b : a), years[0]);
    years.forEach(y => { y.other_color = y === peak ? C.R : C.T; });
    const other_note = (peak === last
      ? `The "Other" share is at its highest in ${last.year}, at ${last.other_share.toFixed(1)}%.`
      : `The "Other" share ${last.other_share < peak.other_share ? 'fell' : 'rose'} from ${peak.other_share.toFixed(1)}% in ${peak.year} to ${last.other_share.toFixed(1)}% in ${last.year}${last.other_share < peak.other_share ? ', so more calls now fall into named service categories' : ''}.`) + (S('helpline.other_trend_note') ? ' ' + S('helpline.other_trend_note') : '');
    const catTotal = sum(categories, c => c[1]);
    return {
      years, categories, cat_total: catTotal, total: tot, first, last, prev,
      partial_note: last.partial ? `${last.year} covers ${MONTHS[0]} to ${MONTHS[last.months - 1]} only.` : '',
      period: `${first.year} to ${last.partial ? MA[last.months - 1] + ' ' : ''}${last.year}`,
      kpis: [
        ['Total cases logged', f(tot), `${months} months`],
        ['Yearly average', (tot / years.length).toFixed(1), `${first.year} to ${last.year}`],
        ['Monthly average', (tot / months).toFixed(1), `${f(days)} days covered`],
        ['Daily average', (tot / days).toFixed(2), `${last.year} pace: ${last.per_day.toFixed(2)} a day`]
      ],
      volume_note, other_note, other_description: S('helpline.other_description')
    };
  },

  wedp(ds, { S, SN }) {
    const ORDER = ['applicants', 'confirmed', 'selected', 'toolkits', 'incubated'];
    const fun = [...need(ds, 'wedp_funnel')].sort((a, b) => ORDER.indexOf(a.stage_key) - ORDER.indexOf(b.stage_key));
    const F = k => (fun.find(x => x.stage_key === k) || { count: 0 }).count;
    const A = F('applicants'), Sel = F('selected'), T = F('toolkits'), I = F('incubated');
    const PO = ['selected', 'reserve', 'rejected', 'dropped'];
    const pipeline = [...need(ds, 'wedp_pipeline')].sort((a, b) => PO.indexOf(a.stage_key) - PO.indexOf(b.stage_key)).map((r, i) => ({ key: r.stage_key, l: r.stage, v: r.count, c: pal(i) }));
    const rej = need(ds, 'wedp_rejections').map(r => ({ l: r.reason, v: r.count, derived: r.derived === 'Y' }));
    const rejTotal = sum(rej, 'v');
    const named = rej.filter(r => !r.derived).sort((a, b) => b.v - a.v);
    const districts = need(ds, 'wedp_districts').map(d => ({ n: d.district, a: d.applicants, s: d.selected, t: d.toolkits, i: d.incubated, r: d.applicants ? d.selected / d.applicants * 100 : 0 }));
    const pending = districts.filter(d => d.t < d.s);
    const trades = need(ds, 'wedp_trades').map(t => [t.trade, t.applicants, t.selected]);
    const sectors = need(ds, 'wedp_sectors');
    const ages = need(ds, 'wedp_age_groups');
    const hi = Math.max(...ages.map(a => a.incubation_rate_pct)), lo = Math.min(...ages.map(a => a.incubation_rate_pct));
    const disp = need(ds, 'wedp_toolkit_dispatch');
    const best = Math.max(...disp.map(d => d.toolkits / d.days));
    const pendTotal = sum(pending, d => d.s - d.t), flags = SN('wedp.attendance_flags'), acts = [];
    if (pendTotal) acts.push(`complete ${f(pendTotal)} pending ${plural(pendTotal, 'toolkit')} in ${and(pending.map(d => d.n))}`);
    if (flags) acts.push(`reconcile ${f(flags)} attendance call ${plural(flags, 'flag')} for toolkit recipients`);
    const month = S('wedp.toolkit_dispatch_month');
    return {
      total_applicants: A, total_selected: Sel, toolkits: T, incubated: I,
      target: SN('wedp.trainee_target'), incubation_target: SN('wedp.incubation_target'),
      dropped: (pipeline.find(p => p.key === 'dropped') || { v: 0 }).v, dropouts_day1: SN('wedp.dropouts_after_day1'),
      districts_covered: S('wedp.districts_covered', '–'), trades_offered: S('wedp.trades_offered', '–'),
      funnel: fun.map(x => [x.stage, x.count]),
      kpis: [
        ['Applications', f(A), `${S('wedp.districts_covered', '–')} districts, ${S('wedp.trades_offered', '–')} trades`],
        ['Selected trainees', f(Sel), `${P(Sel, A)} of applicants`],
        ['Toolkits delivered', f(T), `${P(T, Sel)} of selected`],
        ['Incubated founders', f(I), `${P(I, A)} of applicants`]
      ],
      pipeline,
      pipeline_note: named.length > 1 ? `Of the ${f(rejTotal)} rejected, the two largest reasons were ${named[0].l.toLowerCase()} (${f(named[0].v)}) and ${named[1].l.toLowerCase()} (${f(named[1].v)}).` : '',
      rejections: rej.map(r => ({ ...r, t: `${f(r.v)} (${P(r.v, rejTotal)})`, c: r.derived ? C.G : C.O })),
      rejections_sub: `Share of the ${f(rejTotal)} rejections.`,
      districts, pending,
      table_title: `Top ${districts.length} districts: performance`,
      pending_note: pending.length ? pending.map(d => `${d.n}: ${f(d.t)} toolkits delivered, ${f(d.s - d.t)} pending.`).join(' ') : 'All selected trainees in these districts have received toolkits.',
      trades,
      sectors: sectors.map((s, i) => ({ l: s.sector, v: s.applicants, s: s.selected, t: `${f(s.applicants)} applicants (${P(s.applicants, A)})`, c: pal(i) })),
      sectors_note: sectors.map(s => `${s.short_name}${s.examples ? ` (${s.examples})` : ''}: ${f(s.selected)} selected (${P(s.selected, Sel)}) and ${f(s.seed_grants)} seed grants.`).join(' '),
      age_groups: ages.map(a => ({ l: a.age_group, v: a.applicants, t: f(a.applicants), s: a.incubation_rate_pct + '% incubation', c: a.incubation_rate_pct === hi ? C.O : a.incubation_rate_pct === lo ? C.G : C.T })),
      age_note: S('wedp.age_note'),
      dispatch_title: 'Toolkit dispatch' + (month ? ', ' + month : ''),
      dispatch: disp.map(d => ({ l: d.period, v: d.toolkits, t: `${f(d.toolkits)} in ${d.days} ${plural(d.days, 'day')}`, c: disp.length > 1 && d.toolkits / d.days === best ? C.O : C.T })),
      actions_note: acts.length ? `${and(acts)}.` : 'none.'
    };
  },

  footprint(ds, { SN }) {
    const hqs = need(ds, 'footprint_active_hqs').map(r => r.headquarter);
    const total = SN('footprint.total_divisional_hqs', hqs.length), dist = SN('footprint.total_districts');
    const n = hqs.length, rem = total - n;
    const hostels = (ds.hostels || []).map(h => h.site).filter(s => hqs.some(q => q.toLowerCase() === s.toLowerCase()));
    return {
      active_hqs: hqs, total_divisional_hqs: total, total_districts: dist,
      share: P(n, total),
      hq_note: hostels.length ? `Hostels are placed in ${and(hostels)}, ${nw(hostels.length)} of the ${nw(n)} active headquarters.` : '',
      coverage_title: `Coverage against all ${dist} districts`,
      coverage: [
        { l: 'All districts', v: dist, t: `${dist} (100%)`, c: C.G },
        { l: 'With HQ presence', v: n, t: `${n} (${P(n, dist)})`, c: C.T },
        { l: 'Remaining districts', v: dist - n, t: `${dist - n} (${P(dist - n, dist)})`, c: C.O }
      ],
      coverage_note: `The ${dist - n} remaining districts include the other ${rem} divisional headquarters.`
    };
  },

  positions(ds, { S, SN }) {
    const rows = need(ds, 'positions');
    const cats = [...rows.filter(r => r.status === 'Filled'), ...rows.filter(r => r.status === 'Vacant')].map((r, i) => ({ l: `${r.status}, ${r.pay_group}`, v: r.posts, c: pal(i), status: r.status, group: r.pay_group }));
    const tot = sum(cats, 'v'), fill = sum(cats.filter(c => c.status === 'Filled'), 'v'), vac = tot - fill;
    const reported = SN('positions.sanctioned_total', tot);
    const range = S('positions.pay_scale_range');
    return {
      sanctioned: tot, categories: cats, range, scope: S('positions.scope'),
      title: `Sanctioned posts${range ? ', ' + range : ''}`,
      kpis: [['Sanctioned posts', f(tot), range], ['Total filled', f(fill), `${P(fill, tot)} of sanctioned`], ...cats.filter(c => c.status === 'Vacant').map(c => [`Vacant, ${c.group}`, f(c.v), 'Posts'])],
      note: reported === tot
        ? `All ${f(tot)} sanctioned posts are accounted for: ${f(fill)} filled (${P(fill, tot)}) and ${f(vac)} vacant (${P(vac, tot)}).`
        : `The rows add up to ${f(tot)} posts, but the reported sanctioned total is ${f(reported)}. Filled: ${f(fill)} (${P(fill, tot)}); vacant: ${f(vac)} (${P(vac, tot)}).`
    };
  },

  budget(ds, { S, SN }) {
    const totals = [...need(ds, 'budget_totals')].sort(byFY).map(r => ({ fy: r.fiscal_year, s: r.salaried_m, n: r.non_salaried_m, t: r.salaried_m + r.non_salaried_m }));
    const L = totals[totals.length - 1], Pv = totals[totals.length - 2];
    const growth = Pv ? (L.t / Pv.t - 1) * 100 : null;
    const offAll = need(ds, 'budget_offices');
    const fys = [...new Set(offAll.map(o => o.fiscal_year))].sort();
    const offices = fy => offAll.filter(o => o.fiscal_year === fy).map(o => [o.office, o.budget_m, o.salaried_pct, o.non_salaried_pct]);
    const ofy = fys[fys.length - 1], latestOff = offices(ofy);
    const zero = latestOff.filter(o => o[3] <= 0).map(o => o[0]);
    const zpl = zero.length > 1 || /^([2-9]|\d{2,})\s/.test(zero[0] || '');
    const lc = need(ds, 'budget_law_charges');
    const lfys = [...new Set(lc.map(r => r.fiscal_year))].sort();
    const lacs = n => `Rs. ${f(n)} ${plural(n, 'lac')}`;
    const groups = {};
    lc.forEach(r => (groups[r.centres] = groups[r.centres] || []).push(r));
    const lcNote = Object.entries(groups).map(([g, rs_]) => {
      rs_.sort(byFY);
      if (rs_.every(r => !r.amount_lacs)) return `${g} ${rs_.length > 1 ? 'are' : 'is'} unfunded across ${rs_.length === 2 ? 'both' : rs_.length === 1 ? 'the' : 'all ' + rs_.length} fiscal ${plural(rs_.length, 'year')}.`;
      const a = rs_[0], b = rs_[rs_.length - 1], d = b.amount_lacs - a.amount_lacs;
      return d < 0 ? `${g} see a ${lacs(-d)} reduction in ${b.fiscal_year}.` : d > 0 ? `${g} see a ${lacs(d)} increase in ${b.fiscal_year}.` : `${g} hold steady at ${lacs(b.amount_lacs)}.`;
    }).join(' ');
    const hon = SN('budget.lawyer_honorarium_pkr');
    return {
      totals, latest: L, previous: Pv, growth, splits: totals.slice(-2), office_years: fys, office_year: ofy, offices, zero_offices: zero, zero_plural: zpl,
      kpis: [
        ...(Pv ? [[`Budget ${Pv.fy}`, rs(Pv.t, 2), `Salaried ${P(Pv.s, Pv.t)}`]] : []),
        [`Budget ${L.fy}`, rs(L.t, 2), growth === null ? '' : `${growth >= 0 ? 'Up' : 'Down'} ${Math.abs(growth).toFixed(1)}%`],
        [`Salaried, ${L.fy}`, rs(L.s, 2), `${P(L.s, L.t)} of budget`],
        [`Non-salaried, ${L.fy}`, rs(L.n, 2), `${P(L.n, L.t)} of budget`]
      ],
      offices_note: `${growth === null ? 'Salaries' : `The total budget ${growth >= 0 ? 'rises' : 'falls'} ${Math.abs(growth).toFixed(1)}% to ${rs(L.t, 2)}, while salaries`} take ${P(L.s, L.t)}.${zero.length ? ` ${and(zero)} operate${zpl ? '' : 's'} with zero non-salaried funds.` : ''}`,
      law_charges: lc.map(r => ({ l: `${r.centres}: ${r.fiscal_year}`, v: r.amount_lacs, t: r.amount_lacs ? lacs(r.amount_lacs) : 'Rs. 0 (none)', c: !r.amount_lacs ? C.G : r.fiscal_year === lfys[lfys.length - 1] ? C.T : C.B, fy: r.fiscal_year })),
      law_charges_note: lcNote, law_charges_sub: S('budget.law_charges_note'),
      honorarium: hon ? `Rs. ${f(hon)} paid per case.` : 'Not set.',
      sufficiency: S('budget.lawyer_sufficiency'), distress: S('budget.lawyer_distress')
    };
  },

  psdp(ds) {
    const fin = [...need(ds, 'psdp_finance')].sort(byFY);
    const years = fin.map(r => r.fiscal_year);
    const by_year = Object.fromEntries(years.map(fy => [fy, psdpYear(ds, fin.find(r => r.fiscal_year === fy))]));
    return { ...by_year[years[years.length - 1]], years, by_year };
  },

  sbbwc(ds, { S, SN }) {
    const qc = need(ds, 'sbbwc_quetta_classifications');
    const qt = sum(qc, 'cases');
    const sy = SN('sbbwc.quetta_start_year'), ey = SN('sbbwc.quetta_end_year'), years = ey - sy + 1 || 1, avg = qt / years;
    const rate = v => `${v.toFixed(1)} a year, ${(v / 12).toFixed(1)} a month, ${(v / 365).toFixed(2)} a day`;
    const er = [...need(ds, 'sbbwc_quetta_eras')].sort((a, b) => b.avg_per_year - a.avg_per_year);
    const surge = er[0];
    const eras = er.map((e, i) => ({ l: `${e.era} (${e.start_year} to ${e.end_year})`, v: e.avg_per_year, t: rate(e.avg_per_year), c: i === 0 ? C.R : C.B }));
    eras.splice(1, 0, { l: `All ${years} years`, v: avg, t: rate(avg), c: C.T });
    const gb = need(ds, 'sbbwc_quetta_gbv'), gt = sum(gb, 'cases'), gtop = [...gb].sort((a, b) => b.cases - a.cases)[0];
    const gp = S('sbbwc.gbv_period'), gg = S('sbbwc.gbv_growth_pct');
    const y = [...need(ds, 'sbbwc_sibi_yearly')].sort((a, b) => a.year - b.year);
    const ys = sum(y, 'cases'), rep = SN('sbbwc.sibi_reported_total', ys) || ys;
    const pk = y.reduce((a, b) => (b.cases > a.cases ? b : a), y[0]);
    const sv = need(ds, 'sbbwc_sibi_services'), sh = sv.find(s => /shelter/i.test(s.service));
    const cd = [...need(ds, 'sbbwc_sibi_case_dashboard')].sort((a, b) => b.cases - a.cases), ct = sum(cd, 'cases');
    const tc = SN('sbbwc.sibi_dashboard_categories', cd.length), withData = cd.filter(c => c.cases > 0).length;
    const dp = S('sbbwc.sibi_dashboard_period');
    return {
      quetta: {
        sub: `SBBWC and Shelter Home Quetta, ${sy} to ${ey}.`,
        kpis: [
          ['Total reported cases', f(qt), `${sy} to ${ey}`],
          ['Peak annual volume', f(SN('sbbwc.quetta_peak_cases')), `In ${S('sbbwc.quetta_peak_year')}`],
          ...(surge ? [[`Share in ${surge.start_year} to ${surge.end_year} surge`, P(surge.avg_per_year * (surge.end_year - surge.start_year + 1), qt), 'Of all cases']] : []),
          ['Yearly average', avg.toFixed(1), `${(avg / 12).toFixed(1)} a month, ${(avg / 365).toFixed(2)} a day`]
        ],
        classifications: qc.map(r => ({ l: r.classification, v: r.cases, t: `${f(r.cases)} (${P(r.cases, qt)})`, c: r.derived === 'Y' ? C.G : r.highlight === 'Y' ? C.R : C.T })),
        total: qt, class_sub: `Share of ${f(qt)} cases.`,
        eras, era_note: S('sbbwc.quetta_era_note'),
        gbv: {
          title: `GBV caseload${gp ? ', ' + gp : ''}`,
          categories: gb.map((r, i) => ({ l: r.category, v: r.cases, t: `${f(r.cases)} (${P(r.cases, gt)})`, c: pal(i) })),
          total: gt,
          kpis: [['Total reported cases', f(gt), gp], [`${cap(gtop.category.toLowerCase())} share`, P(gtop.cases, gt), `${f(gtop.cases)} cases`], ...(gg !== '' ? [['3-year intake growth', `${Number(gg) >= 0 ? '+' : ''}${gg}%`, 'As reported']] : [])]
        }
      },
      sibi: {
        sub: `SBBWC Sibi, ${y[0].year} to ${y[y.length - 1].year}.`,
        years: y.map(r => ({ l: "'" + String(r.year).slice(-2), year: r.year, v: r.cases, t: String(r.cases), c: r === pk ? C.O : r.partial === 'Y' ? C.G : C.T })),
        total_cases: rep, yearly_sum: ys,
        kpis: [
          ['Total reported cases', f(rep), `${y[0].year} to ${y[y.length - 1].year}`],
          ['Peak annual volume', f(pk.cases), `In ${pk.year}`],
          ['Annual average', (rep / y.length).toFixed(1), 'Cases a year'],
          ...(sh ? [[`${sh.service} admissions`, f(sh.cases), `${P(sh.cases, rep)} of caseload`]] : [])
        ],
        years_note: (S('sbbwc.sibi_trend_note') ? S('sbbwc.sibi_trend_note') + ' ' : '') + (ys === rep ? `The yearly figures add up to the reported total of ${f(rep)}.` : `The yearly figures shown add up to ${f(ys)}, which is ${f(Math.abs(ys - rep))} ${ys > rep ? 'more' : 'less'} than the reported total of ${f(rep)}.`),
        services_sub: `Share of ${f(rep)} cases.`,
        services: sv.map((r, i) => ({ l: r.service, v: r.cases, t: `${f(r.cases)} (${P(r.cases, rep)})`, c: [C.T, C.O, C.B][i] || pal(i) })),
        services_note: (sv.length ? `Peak years: ${sv.map(s => `${s.service} ${s.peak_cases} (${s.peak_years})`).join(', ')}. ` : '') + (sum(sv, 'cases') > rep ? 'The shares add up to more than 100%, so a case can use more than one service.' : ''),
        dashboard_title: `Case dashboard${dp ? ', ' + dp : ''}`,
        dashboard: cd.map((r, i) => ({ l: r.category, v: r.cases, t: `${f(r.cases)} (${P(r.cases, ct)})`, c: i ? C.B : C.R })),
        dashboard_kpis: [['Recorded cases', f(ct), `${cap(cd[0].category.toLowerCase())} leads at ${P(cd[0].cases, ct)}`], ['Categories with data', `${withData} of ${tc}`, `${tc - withData} ${plural(tc - withData, 'category', 'categories')} blank`]]
      }
    };
  },

  ombudsperson(ds, { S, SN }) {
    const y = [...need(ds, 'ombudsperson_yearly')].sort((a, b) => a.year - b.year);
    const reg = sum(y, 'registered'), dis = sum(y, 'disposed'), pend = reg - dis, pen = SN('ombudsperson.penalties_imposed');
    const pk = y.reduce((a, b) => (b.registered > a.registered ? b : a), y[0]);
    const full = y.filter(r => r.registered && r.disposed >= r.registered).length;
    const rr = SN('ombudsperson.reported_registered', reg), rd = SN('ombudsperson.reported_disposed', dis);
    return {
      yearly: y.map(r => [String(r.year), r.registered, r.disposed]),
      registered: reg, disposed: dis, pending: pend,
      sub: `Provincial Ombudsperson Balochistan: workplace harassment cases, ${y[0].year} to ${y[y.length - 1].year}.`,
      kpis: [
        ['Registered cases', f(reg), `${cap(nw(y.length))}-year cumulative intake`],
        ['Disposal rate', P(dis, reg), `${f(dis)} cases resolved`],
        ['Under trial', f(pend), `${P(pend, reg)} active caseload`],
        ['Penalties imposed', f(pen), `${P(pen, dis)} of disposed cases`]
      ],
      peak_note: `Peak volume was ${f(pk.registered)} cases in ${pk.year}, and 100% disposal was reached in ${nw(full)} of the ${nw(y.length)} years.${S('ombudsperson.penalties_note') ? ' ' + S('ombudsperson.penalties_note') : ''}`,
      totals_note: rr === reg && rd === dis
        ? `The yearly figures add up to the cumulative totals: ${f(reg)} registered, ${f(dis)} disposed and ${f(pend)} pending.`
        : `The yearly figures add up to ${f(reg)} registered and ${f(dis)} disposed, but the reported totals are ${f(rr)} and ${f(rd)}.`
    };
  },

  fund(ds, { S, SN }, now) {
    const d = [...need(ds, 'fund_districts')].sort((a, b) => b.women - a.women);
    const isOther = r => /^other/i.test(r.district);
    const dt = sum(d, 'women');
    const bt = SN('fund.women_both_tranches'), fo = SN('fund.women_first_tranche_only'), ben = bt + fo;
    const al = SN('fund.allocated_m'), dsb = SN('fund.disbursed_m'), co = al - dsb, nb = SN('fund.next_year_new_budget_m'), pool = nb + co;
    const per = SN('fund.monthly_instalment_pkr'), mon = bt * per / 1e6, pm = SN('fund.reported_projection_months', 6) || 6;
    const cy = S('fund.current_year'), ny = S('fund.next_year');
    const due = parseDate(S('fund.first_instalment_date'));
    const today = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
    const days = due ? Math.round((due - today) / 864e5) : null;
    const named = d.filter(r => !isOther(r)), oth = d.filter(isOther), rest = named.slice(2);
    const m0 = due ? due.getUTCMonth() : 0, span = k => `${MA[m0]} to ${MA[(m0 + k - 1) % 12]}`;
    return {
      districts: d.map((r, i) => ({ l: r.district, v: r.women, t: `${f(r.women)} (${P(r.women, dt)})`, c: i === 0 ? C.T : isOther(r) ? C.O : C.B })),
      district_total: dt, beneficiaries: ben, both: bt, first_only: fo, disbursed: dsb, current_year: cy, monthly: mon, due, projection_months: pm,
      kpis: [
        [`FY ${cy} allocated`, rsA(al), `${rsA(dsb)} disbursed (${P(dsb, al)})`],
        [`New budget, ${ny}`, rsA(nb), `Plus ${rsA(co)} carryover`],
        [`Available pool, ${ny}`, rsA(pool), `${rsA(nb)} new + ${rsA(co)} carryover`],
        ['Beneficiaries so far', `${f(ben)} women`, `${f(bt)} with both tranches`],
        ['First instalment due', due ? dShort(due) : 'Not set', days === null ? '' : days > 0 ? `In ${days} ${plural(days, 'day')}` : days === 0 ? 'Due today' : 'Date has passed']
      ],
      district_note: named[0] ? `${named[0].district} has the most beneficiaries, with ${f(named[0].women)} (${P(named[0].women, dt)}).${oth.length ? ' "Other" covers all remaining districts.' : ''}` : '',
      district_pie: [
        ...named.slice(0, 2).map((r, i) => ({ l: r.district, v: r.women, c: [C.T, C.B][i] })),
        ...(oth.length ? [{ l: 'Other districts', v: sum(oth, 'women'), c: C.O }] : []),
        ...(rest.length ? [{ l: `${rest.length} listed ${plural(rest.length, 'district')}`, v: sum(rest, 'women'), c: C.G }] : [])
      ],
      allocation_title: `${cy} allocation, ${rsA(al)}`,
      allocation: [{ l: 'Disbursed', v: dsb, c: C.T, t: rsA(dsb) }, { l: 'Closing balance', v: co, c: C.O, t: rsA(co) }], allocated_text: rsA(al),
      pool_title: `${ny} available pool, ${rsA(pool)}`,
      pool: [{ l: 'New budget', v: nb, c: C.T, t: rsA(nb) }, { l: 'Carryover', v: co, c: C.O, t: rsA(co) }], pool_text: rsA(pool),
      recovery_sub: `${f(bt)} women repay Rs. ${f(per)} a month. Move the slider to see the expected total.`,
      recovery: [...new Set([1, 3, pm])].sort((a, b) => a - b).map(k => ({ l: k === 1 ? `Month 1${due ? ` (${dShort(due)})` : ''}` : `${k} months${due ? ` (${span(k)})` : ''}`, v: k * mon, t: `Rs. ${(k * mon).toFixed(3)}M`, c: C.B })),
      recovery_note: `${f(fo)} women are awaiting their second tranche and are not yet in the recoverable group. Projections beyond ${pm} months multiply the reported monthly figure.`,
      due_long: due ? dLong(due) : '', overdue: days !== null && days < 0
    };
  },

  women_bazar(ds, { S }) {
    const b = need(ds, 'women_bazars');
    const tot = sum(b, 'shops'), same = b.every(x => x.shops === b[0].shops);
    return {
      bazars: b.map(x => ({ l: x.bazar, v: x.shops, t: f(x.shops), s: 'shops', c: C.T })), total: tot, same, per: b[0].shops,
      kpis: [['Total dedicated shops', f(tot), `Across ${b.length} ${plural(b.length, 'bazar')}`], same ? ['Shops per bazar', f(b[0].shops), 'Same at each bazar'] : ['Average shops per bazar', (tot / b.length).toFixed(1), `${b.length} bazars`]],
      about: S('women_bazar.about'), allotment: S('women_bazar.allotment')
    };
  },

  hostels(ds, { S }) {
    const h = need(ds, 'hostels'), n = h.length, R = sum(h, 'rooms'), Su = sum(h, 'suites');
    const same = h.every(x => x.rooms === h[0].rooms && x.suites === h[0].suites);
    return {
      sites: h.map(s => ({ l: s.site, v: s.rooms, t: `${f(s.rooms)} rooms`, s: `${f(s.suites)} suites`, c: C.T })),
      kpis: [
        [same ? 'Rooms per hostel' : 'Average rooms per hostel', same ? f(h[0].rooms) : (R / n).toFixed(1), same ? 'Same at every site' : `${n} sites`],
        [same ? 'Suites per hostel' : 'Average suites per hostel', same ? f(h[0].suites) : (Su / n).toFixed(1), same ? 'Same at every site' : `${n} sites`],
        ['Total rooms', f(R), `${n} ${plural(n, 'site')}`], ['Total suites', f(Su), `${n} ${plural(n, 'site')}`]
      ],
      sub: same ? `Each of the ${n} hostels has the same capacity.` : 'Rooms and suites at each hostel.',
      locations: and(h.map(s => s.site)), allotment: S('hostels.allotment'), purpose: S('hostels.purpose')
    };
  },

  wbic(ds) {
    const w = need(ds, 'wbic_centres').map(r => r.district);
    return { districts: w, sub: `Physical infrastructure established across ${nw(w.length)} ${plural(w.length, 'district')}.` };
  }
};

function overview(D) {
  const kpis = [], notes = [];
  const ok = x => x && !x.error;
  const H = D.helpline, W = D.wedp, FT = D.footprint, PS = D.psdp, PO = D.positions, EN = D.fund, BU = D.budget, OM = D.ombudsperson, WZ = D.women_bazar;
  if (ok(H)) kpis.push(['Helpline cases logged', f(H.total), H.period], [`Helpline pace in ${H.last.year}`, `${H.last.per_month.toFixed(1)} / month`, `${H.last.per_day.toFixed(2)} cases a day`]);
  if (ok(W)) kpis.push(
    ['WEDP applications', f(W.total_applicants), `${W.districts_covered} districts, ${W.trades_offered} trades`],
    ['Trainees selected', f(W.total_selected), W.target ? `${P0(W.total_selected, W.target)} of target` : ''],
    ['Toolkits delivered', f(W.toolkits), `${P(W.toolkits, W.total_selected)} fulfilment`],
    ['Founders incubated', f(W.incubated), W.incubation_target ? `${P0(W.incubated, W.incubation_target)} of seed-grant target` : '']);
  if (ok(FT)) kpis.push(['Divisional HQ presence', `${FT.active_hqs.length} of ${FT.total_divisional_hqs}`, `${FT.share} covered`]);
  if (ok(PS)) kpis.push(['PSDP approved cost', rs(PS.total_cost_m, 0), `${PS.count} ongoing schemes`]);
  if (ok(PO)) { const fill = sum(PO.categories.filter(c => c.status === 'Filled'), 'v'); kpis.push(['Posts filled', `${f(fill)} of ${f(PO.sanctioned)}`, `${P(fill, PO.sanctioned)} of sanctioned`]); }
  if (ok(EN)) kpis.push(['Endowment beneficiaries', `${f(EN.beneficiaries)} women`, `${rsA(EN.disbursed)} disbursed in ${EN.current_year}`]);
  if (ok(BU)) kpis.push([`Budget ${BU.latest.fy}`, rs(BU.latest.t, 2), BU.previous ? `${BU.growth >= 0 ? 'Up' : 'Down'} ${Math.abs(BU.growth).toFixed(1)}% on ${BU.previous.fy}` : '']);
  if (ok(OM)) kpis.push(['Ombudsperson disposal rate', P(OM.disposed, OM.registered), `${f(OM.disposed)} of ${f(OM.registered)} cases`]);
  if (ok(WZ)) kpis.push(['Women bazar shops', f(WZ.total), `${WZ.bazars.length} ${plural(WZ.bazars.length, 'bazar')}${WZ.same ? `, ${WZ.per} shops each` : ''}`]);

  if (ok(H) && H.prev) {
    const r = H.last.per_month / H.prev.per_month;
    notes.push([r >= 1.5 ? 'Helpline demand is rising fast.' : r >= 1 ? 'Helpline demand is rising.' : 'Helpline demand is easing.', `${H.last.year} is running at ${H.last.per_month.toFixed(1)} cases a month, about ${r.toFixed(1)} times the ${H.prev.year} pace of ${H.prev.per_month.toFixed(1)}.`]);
  }
  if (ok(W)) {
    const hit = W.total_selected >= W.target && W.incubated >= W.incubation_target;
    notes.push([hit ? 'WEDP hit its targets.' : 'WEDP progress against targets.', `${f(W.total_selected)} trainees selected${hit ? '' : ` of ${f(W.target)}`} and ${f(W.incubated)} founders incubated${hit ? '' : ` of ${f(W.incubation_target)}`}. Toolkit delivery stands at ${P(W.toolkits, W.total_selected)}${W.pending.length ? `, with ${and(W.pending.map((d, i) => `${d.s - d.t}${i ? '' : ' still pending'} in ${d.n}`))}` : ''}.`]);
    if (W.dropped) notes.push([W.dropouts_day1 / W.dropped >= 0.5 ? 'Early drop-off is the main risk.' : 'Drop-outs.', `${f(W.dropouts_day1)} of the ${f(W.dropped)} trainees who dropped out left after Day 1.`]);
  }
  if (ok(PS) && PS.released) notes.push([`PSDP spending ${PS.utilisation < 90 ? 'trails' : 'keeps pace with'} releases.`, `${rs(PS.spent, 2)} has been spent of ${rs(PS.released, 2)} released for ${PS.fiscal_year}, a utilisation rate of ${PS.utilisation.toFixed(2)}%.`]);
  if (ok(EN) && EN.due) notes.push([`Endowment recovery ${EN.overdue ? 'is under way' : 'starts soon'}.`, `The first instalments from ${f(EN.both)} women ${EN.overdue ? 'fell' : 'are'} due on ${EN.due_long}, expected at Rs. ${EN.monthly.toFixed(3)}M a month.`]);
  if (ok(BU)) {
    const sh = BU.latest.s / BU.latest.t * 100;
    notes.push([sh > 50 ? 'Salaries dominate the budget.' : 'Budget mix.', `They take ${sh.toFixed(1)}% of the ${rs(BU.latest.t, 2)} for ${BU.latest.fy}${BU.zero_offices.length ? `, and ${and(BU.zero_offices)} ${BU.zero_plural ? 'have' : 'has'} no non-salaried funds` : ''}.`]);
  }
  return {
    kpis, notes,
    years: ok(H) ? H.years.map(y => ({ l: y.label, v: y.cases, t: f(y.cases), c: y.color })) : [],
    years_sub: ok(H) ? H.partial_note : '',
    funnel: ok(W) ? W.funnel : [],
    funnel_sub: ok(W) && W.funnel.length ? `From ${f(W.funnel[0][1])} applicants to ${f(W.funnel[W.funnel.length - 1][1])} ${W.funnel[W.funnel.length - 1][0].toLowerCase()}.` : ''
  };
}

/**
 * Build the portal data object.
 * @param {Record<string, object[]>} ds validated rows by dataset name
 * @param {{ now?: Date }} [opt]
 */
export function build(ds, opt = {}) {
  const now = opt.now || new Date();
  const s = settingsReader(ds.settings);
  const D = { schema_version: SCHEMA_VERSION };
  for (const [name, fn] of Object.entries(SECTIONS)) {
    try { D[name] = fn(ds, s, now); } catch (e) { D[name] = { error: e.message }; }
  }
  try { D.overview = overview(D); } catch (e) { D.overview = { error: e.message }; }
  const upd = {};
  for (const [tab, sec] of Object.entries(TAB_SECTION)) { const d = parseDate(s.S(`${sec}.last_updated`)); upd[tab] = d ? dShort(d) : ''; }
  const all = Object.values(TAB_SECTION).map(sec => parseDate(s.S(`${sec}.last_updated`))).filter(Boolean).sort((a, b) => b - a);
  upd.ov = all[0] ? dShort(all[0]) : '';
  D.last_updated = upd;
  return D;
}

/* ---------- cross-table checks: never change data, only report ---------- */
const near = (a, b, tol = 0.051) => Math.abs(a - b) <= tol;
/** Returns [{ level: 'error' | 'warning' | 'notice', dataset, message }]. */
export function checks(ds) {
  const out = [], add = (level, dataset, message) => out.push({ level, dataset, message });
  const s = settingsReader(ds.settings);
  const g = n => ds[n] || [];
  try {
    const tot = sum(g('positions'), 'posts'), rep = s.SN('positions.sanctioned_total', NaN);
    if (g('positions').length && Number.isFinite(rep) && tot !== rep) add('warning', 'positions', `The four post categories add up to ${tot}, but the sanctioned total in settings is ${rep}.`);
    const y = g('ombudsperson_yearly'), rr = s.SN('ombudsperson.reported_registered', NaN), rd = s.SN('ombudsperson.reported_disposed', NaN);
    if (y.length && Number.isFinite(rr) && sum(y, 'registered') !== rr) add('warning', 'ombudsperson_yearly', `Yearly registered cases add up to ${sum(y, 'registered')}, but the reported cumulative total is ${rr}.`);
    if (y.length && Number.isFinite(rd) && sum(y, 'disposed') !== rd) add('warning', 'ombudsperson_yearly', `Yearly disposed cases add up to ${sum(y, 'disposed')}, but the reported cumulative total is ${rd}.`);
    y.forEach((r, i) => { if (r.disposed > r.registered) add('warning', 'ombudsperson_yearly', `Row ${i + 2} (${r.year}): disposed (${r.disposed}) is more than registered (${r.registered}).`); });
    g('budget_offices').forEach((o, i) => { if (!near(o.salaried_pct + o.non_salaried_pct, 100)) add('error', 'budget_offices', `Row ${i + 2} (${o.office}, ${o.fiscal_year}): salaried and non-salaried percentages add up to ${+(o.salaried_pct + o.non_salaried_pct).toFixed(2)}, not 100.`); });
    for (const t of g('budget_totals')) {
      const off = g('budget_offices').filter(o => o.fiscal_year === t.fiscal_year);
      const os = sum(off, 'budget_m'), ts = t.salaried_m + t.non_salaried_m;
      if (off.length && Math.abs(os - ts) / ts > 0.01) add('warning', 'budget_offices', `Office budgets for ${t.fiscal_year} add up to Rs. ${os.toFixed(2)}M, but the budget total is Rs. ${ts.toFixed(2)}M.`);
    }
    g('wedp_districts').forEach((d, i) => {
      if (d.selected > d.applicants) add('error', 'wedp_districts', `Row ${i + 2} (${d.district}): selected (${d.selected}) is more than applicants (${d.applicants}).`);
      if (d.toolkits > d.selected) add('error', 'wedp_districts', `Row ${i + 2} (${d.district}): toolkits (${d.toolkits}) are more than selected (${d.selected}).`);
      if (d.incubated > d.selected) add('warning', 'wedp_districts', `Row ${i + 2} (${d.district}): incubated (${d.incubated}) is more than selected (${d.selected}).`);
    });
    g('wedp_trades').forEach((t, i) => { if (t.selected > t.applicants) add('error', 'wedp_trades', `Row ${i + 2} (${t.trade}): selected is more than applicants.`); });
    const fn = Object.fromEntries(g('wedp_funnel').map(r => [r.stage_key, r.count]));
    const pl = Object.fromEntries(g('wedp_pipeline').map(r => [r.stage_key, r.count]));
    if (fn.toolkits > fn.selected) add('error', 'wedp_funnel', `Toolkits provided (${fn.toolkits}) are more than selected trainees (${fn.selected}).`);
    if (g('wedp_pipeline').length && fn.applicants !== undefined && sum(g('wedp_pipeline'), 'count') !== fn.applicants) add('warning', 'wedp_pipeline', `Pipeline stages add up to ${sum(g('wedp_pipeline'), 'count')}, but total applicants is ${fn.applicants}.`);
    if (pl.selected !== undefined && fn.selected !== undefined && pl.selected !== fn.selected) add('warning', 'wedp_pipeline', `Selected in the pipeline (${pl.selected}) differs from selected in the funnel (${fn.selected}).`);
    if (pl.rejected !== undefined && g('wedp_rejections').length && sum(g('wedp_rejections'), 'count') !== pl.rejected) add('warning', 'wedp_rejections', `Rejection reasons add up to ${sum(g('wedp_rejections'), 'count')}, but rejected in the pipeline is ${pl.rejected}.`);
    const sy = g('sbbwc_sibi_yearly'), sr = s.SN('sbbwc.sibi_reported_total', NaN);
    if (sy.length && Number.isFinite(sr) && sum(sy, 'cases') !== sr) add('warning', 'sbbwc_sibi_yearly', `Sibi yearly cases add up to ${f(sum(sy, 'cases'))}, but the reported total is ${f(sr)}. The portal shows both; please confirm with the data owner.`);
    const hy = g('helpline_yearly'), hc = g('helpline_categories');
    if (hy.length && hc.length && sum(hy, 'cases') !== sum(hc, 'cases')) add('warning', 'helpline_categories', `Helpline categories add up to ${f(sum(hc, 'cases'))}, but yearly cases add up to ${f(sum(hy, 'cases'))}.`);
    const oc = hc.find(c => /^other$/i.test(c.category));
    if (oc && hy.length && sum(hy, 'other_cases') !== oc.cases) add('warning', 'helpline_yearly', `Yearly "Other" cases add up to ${sum(hy, 'other_cases')}, but the "Other" category shows ${oc.cases}.`);
    hy.forEach((r, i) => { if (r.other_cases > r.cases) add('error', 'helpline_yearly', `Row ${i + 2} (${r.year}): other cases are more than total cases.`); });
    const fd = g('fund_districts'), ben = s.SN('fund.women_both_tranches') + s.SN('fund.women_first_tranche_only');
    if (fd.length && sum(fd, 'women') !== ben) add('warning', 'fund_districts', `Beneficiaries by district add up to ${sum(fd, 'women')}, but the tranche figures in settings add up to ${ben}.`);
    if (s.SN('fund.disbursed_m') > s.SN('fund.allocated_m')) add('error', 'settings', 'Fund disbursed is more than allocated.');
    g('psdp_finance').forEach((r, i) => {
      if (r.released_m > r.allocated_m) add('warning', 'psdp_finance', `Row ${i + 2} (${r.fiscal_year}): released is more than allocated.`);
      if (r.expenditure_m > r.released_m) add('warning', 'psdp_finance', `Row ${i + 2} (${r.fiscal_year}): expenditure is more than released.`);
    });
    const hqs = g('footprint_active_hqs').length, th = s.SN('footprint.total_divisional_hqs', NaN), td = s.SN('footprint.total_districts', NaN);
    if (Number.isFinite(th) && hqs > th) add('error', 'footprint_active_hqs', `There are ${hqs} active headquarters but only ${th} in total.`);
    if (Number.isFinite(th) && Number.isFinite(td) && th > td) add('warning', 'settings', 'Total divisional headquarters is more than total districts.');
    g('sbbwc_quetta_eras').forEach((e, i) => { if (e.end_year < e.start_year) add('error', 'sbbwc_quetta_eras', `Row ${i + 2} (${e.era}): end year is before start year.`); });
  } catch (e) { add('error', 'all', 'A check could not run: ' + e.message); }

  /* Known source issues, carried as notices until a data owner confirms them. */
  add('notice', 'sbbwc_quetta_eras', 'The Quetta surge-era average appears as 322 and as 283.9 in different source slides. The portal uses the value in the Sheet (currently 283.9).');
  add('notice', 'budget_law_charges', 'Law charges (Rs. 3 lacs and Rs. 2 lacs): unclear whether the amount is per centre or combined for the three centres.');
  add('notice', 'footprint_active_hqs', 'Confirm the list of active divisional headquarters and the totals of divisional headquarters and districts.');
  add('notice', 'wedp_age_groups', 'Age-group incubation rates have an unclear denominator in the source and are shown as reported.');
  g('wedp_rejections').filter(r => r.derived === 'Y').forEach(r => add('notice', 'wedp_rejections', `"${r.reason}" (${r.count}) is a balancing figure, not a reported number.`));
  g('sbbwc_quetta_classifications').filter(r => r.derived === 'Y').forEach(r => add('notice', 'sbbwc_quetta_classifications', `"${r.classification}" (${r.cases}) is a balancing figure, not a reported number.`));
  return out;
}
