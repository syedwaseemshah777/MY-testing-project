import { test } from 'node:test';
import assert from 'node:assert/strict';
import { build, checks, daysCovered, pal, PALETTE } from '../../js/build.js';
import { loadCSVDir } from '../../tools/lib.mjs';

const NOW = new Date(Date.UTC(2026, 11, 11));
const seed = () => structuredClone(loadCSVDir('sheet-templates').rows);
const D = build(seed(), { now: NOW });

/* The figures the static portal showed (data/portal-data.json in the hand-off package). */
const ORIGINAL = {
  overview: [['Helpline cases logged', '3,430', '2021 to Sep 2026'], ['Helpline pace in 2026', '88.0 / month', '2.90 cases a day'], ['WEDP applications', '1,237', '34 districts, 18 trades'], ['Trainees selected', '500', '100% of target'], ['Toolkits delivered', '489', '97.8% fulfilment'], ['Founders incubated', '100', '100% of seed-grant target'], ['Divisional HQ presence', '6 of 11', '54.5% covered'], ['PSDP approved cost', 'Rs. 1,835M', '14 ongoing schemes'], ['Posts filled', '226 of 260', '86.9% of sanctioned'], ['Endowment beneficiaries', '247 women', 'Rs. 280M disbursed in 2025-26'], ['Budget 2026-27', 'Rs. 525.56M', 'Up 22.8% on 2025-26'], ['Ombudsperson disposal rate', '97.2%', '176 of 181 cases'], ['Women bazar shops', '42', '3 bazars, 14 shops each']],
  positions: [['Sanctioned posts', '260', 'BS 1 to 19'], ['Total filled', '226', '86.9% of sanctioned'], ['Vacant, BS 1 to 15', '9', 'Posts'], ['Vacant, BS 16 and above', '25', 'Posts']],
  budget: [['Budget 2025-26', 'Rs. 427.85M', 'Salaried 83.7%'], ['Budget 2026-27', 'Rs. 525.56M', 'Up 22.8%'], ['Salaried, 2026-27', 'Rs. 437.39M', '83.2% of budget'], ['Non-salaried, 2026-27', 'Rs. 88.17M', '16.8% of budget']],
  /* One deliberate difference: the slide said 72.13%, but 242.00 / 335.54 is 72.12%. */
  psdp: [['Approved cost, 14 ongoing schemes', 'Rs. 1,835M', 'Top 5 hold 64.6%'], ['Allocated budget', 'Rs. 378.95M', 'FY 2025-26'], ['Funds released', 'Rs. 335.54M', '88.54% of allocation'], ['Actual expenditure', 'Rs. 242.00M', '72.12% of released'], ['New schemes 2026-27', 'Rs. 119.89M', '3 schemes approved']],
  quetta: [['Total reported cases', '3,229', '2005 to 2021'], ['Peak annual volume', '376', 'In 2010'], ['Share in 2006 to 2012 surge', '61.5%', 'Of all cases'], ['Yearly average', '189.9', '15.8 a month, 0.52 a day']],
  gbv: [['Total reported cases', '1,248', '2023 to 2025'], ['Domestic violence share', '46.5%', '580 cases'], ['3-year intake growth', '+18.4%', 'As reported']],
  sibi: [['Total reported cases', '1,410', '2007 to 2024'], ['Peak annual volume', '127', 'In 2013'], ['Annual average', '78.3', 'Cases a year'], ['Shelter admissions', '87', '6.2% of caseload']],
  dashboard: [['Recorded cases', '64', 'Domestic violence leads at 46.9%'], ['Categories with data', '6 of 13', '7 categories blank']],
  ombudsperson: [['Registered cases', '181', 'Eight-year cumulative intake'], ['Disposal rate', '97.2%', '176 cases resolved'], ['Under trial', '5', '2.8% active caseload'], ['Penalties imposed', '12', '6.8% of disposed cases']],
  wedp: [['Applications', '1,237', '34 districts, 18 trades'], ['Selected trainees', '500', '40.4% of applicants'], ['Toolkits delivered', '489', '97.8% of selected'], ['Incubated founders', '100', '8.1% of applicants']],
  fund: [['FY 2025-26 allocated', 'Rs. 300M', 'Rs. 280M disbursed (93.3%)'], ['New budget, 2026-27', 'Rs. 100M', 'Plus Rs. 20M carryover'], ['Available pool, 2026-27', 'Rs. 120M', 'Rs. 100M new + Rs. 20M carryover'], ['Beneficiaries so far', '247 women', '187 with both tranches'], ['First instalment due', '12 Dec 2026', 'In 1 day']],
  helpline: [['Total cases logged', '3,430', '69 months'], ['Yearly average', '571.7', '2021 to 2026'], ['Monthly average', '49.7', '2,099 days covered'], ['Daily average', '1.63', '2026 pace: 2.90 a day']],
  women_bazar: [['Total dedicated shops', '42', 'Across 3 bazars'], ['Shops per bazar', '14', 'Same at each bazar']],
  hostels: [['Rooms per hostel', '48', 'Same at every site'], ['Suites per hostel', '6', 'Same at every site'], ['Total rooms', '192', '4 sites'], ['Total suites', '24', '4 sites']]
};

test('Every KPI card matches the original portal (computed, not typed)', () => {
  assert.deepEqual(D.overview.kpis, ORIGINAL.overview);
  for (const k of ['positions', 'budget', 'psdp', 'ombudsperson', 'wedp', 'fund', 'helpline', 'women_bazar', 'hostels']) assert.deepEqual(D[k].kpis, ORIGINAL[k], k);
  assert.deepEqual(D.sbbwc.quetta.kpis, ORIGINAL.quetta);
  assert.deepEqual(D.sbbwc.quetta.gbv.kpis, ORIGINAL.gbv);
  assert.deepEqual(D.sbbwc.sibi.kpis, ORIGINAL.sibi);
  assert.deepEqual(D.sbbwc.sibi.dashboard_kpis, ORIGINAL.dashboard);
});

test('Sentences with figures are generated from the tables', () => {
  assert.equal(D.overview.notes[0].join(' '), 'Helpline demand is rising fast. 2026 is running at 88.0 cases a month, about 2.2 times the 2025 pace of 39.5.');
  assert.equal(D.overview.notes[1][1], '500 trainees selected and 100 founders incubated. Toolkit delivery stands at 97.8%, with 11 still pending in Awaran.');
  assert.equal(D.helpline.volume_note, '2026 year to date is 67% above the full 2025 total, after only nine months.');
  assert.equal(D.psdp.top_note, 'The top 5 schemes hold Rs. 1,185M, or 64.6% of the Rs. 1,835M total.');
  assert.equal(D.positions.note, 'All 260 sanctioned posts are accounted for: 226 filled (86.9%) and 34 vacant (13.1%).');
  assert.equal(D.ombudsperson.peak_note, 'Peak volume was 39 cases in 2022, and 100% disposal was reached in five of the eight years. Penalties peaked at 6 in 2020.');
  assert.equal(D.sbbwc.sibi.years_note, 'Cases surged between 2010 and 2014, then settled at 63 to 81 a year. The yearly figures shown add up to 1,415, which is 5 more than the reported total of 1,410.');
  assert.equal(D.budget.law_charges_note, 'Quetta, Sibi, Khuzdar see a Rs. 1 lac reduction in 2026-27. Turbat, Naseerabad, Loralai are unfunded across both fiscal years.');
  assert.equal(D.fund.district_note, 'Awaran has the most beneficiaries, with 97 (39.3%). "Other" covers all remaining districts.');
});

test('No NaN, undefined or Infinity anywhere in the built data', () => {
  const text = JSON.stringify(D, (k, v) => (typeof v === 'function' ? undefined : typeof v === 'number' && !Number.isFinite(v) ? 'BAD' : v));
  assert.doesNotMatch(text, /NaN|undefined|Infinity|"BAD"/);
});

test('Days covered follow the calendar (leap years included)', () => {
  assert.equal(daysCovered(2026, 9), 273);
  assert.equal(daysCovered(2024, 12), 366);
  assert.equal(daysCovered(2025, 12), 365);
});

test('A new year row appears with no code change', () => {
  const ds = seed();
  ds.helpline_yearly.find(r => r.year === 2026).months_covered = 12;
  ds.helpline_yearly.push({ year: 2027, months_covered: 3, cases: 300, other_cases: 40 });
  const D2 = build(ds, { now: NOW });
  assert.equal(D2.helpline.years.at(-1).label, '2027 (3m)');
  assert.equal(D2.overview.kpis[0][2], '2021 to Mar 2027');
  assert.equal(D2.helpline.partial_note, '2027 covers January to March only.');
});

test('A new district and a new office appear with no code change', () => {
  const ds = seed();
  ds.wedp_districts.push({ district: 'Zhob', applicants: 30, selected: 10, toolkits: 10, incubated: 1 });
  ds.budget_offices.push({ fiscal_year: '2026-27', office: 'New Office', budget_m: 5, salaried_pct: 60, non_salaried_pct: 40 });
  const D2 = build(ds, { now: NOW });
  assert.ok(D2.wedp.districts.some(d => d.n === 'Zhob'));
  assert.equal(D2.wedp.table_title, 'Top 9 districts: performance');
  assert.ok(D2.budget.offices('2026-27').some(o => o[0] === 'New Office'));
});

test('Colours come from the palette by position and repeat when rows outnumber colours', () => {
  assert.equal(pal(0), PALETTE[0]);
  assert.equal(pal(PALETTE.length), PALETTE[0]);
  assert.equal(pal(PALETTE.length + 2), PALETTE[2]);
});

test('One broken section does not affect the others', () => {
  const ds = seed();
  delete ds.helpline_yearly;
  const D2 = build(ds, { now: NOW });
  assert.match(D2.helpline.error, /helpline_yearly/);
  assert.equal(D2.wedp.error, undefined);
  assert.equal(D2.overview.kpis[0][0], 'WEDP applications');
});

test('Checks report the known Sibi mismatch as a warning and never change the data', () => {
  const ds = seed(), before = JSON.stringify(ds);
  const c = checks(ds);
  assert.ok(c.some(x => x.level === 'warning' && /1,415.*1,410/.test(x.message)));
  assert.equal(c.filter(x => x.level === 'error').length, 0);
  assert.equal(JSON.stringify(ds), before);
});

test('Checks catch sums that do not agree and impossible values', () => {
  const ds = seed();
  ds.positions[0].posts += 1;
  ds.budget_offices[0].salaried_pct = 70;
  ds.wedp_districts[0].toolkits = 999;
  ds.ombudsperson_yearly[0].registered += 2;
  const msgs = checks(ds).map(x => `${x.level}: ${x.message}`).join('\n');
  assert.match(msgs, /warning: The four post categories add up to 261, but the sanctioned total in settings is 260/);
  assert.match(msgs, /error: Row 2 \(Admin Secretariat, 2026-27\): salaried and non-salaried percentages add up to 90.5/);
  assert.match(msgs, /error: Row 2 \(Quetta\): toolkits \(999\) are more than selected/);
  assert.match(msgs, /warning: Yearly registered cases add up to 183, but the reported cumulative total is 181/);
});
