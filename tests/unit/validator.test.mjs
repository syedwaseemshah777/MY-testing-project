import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseCSV, toNumber, toCSV } from '../../js/csv.js';
import { validateDataset, columnsOf } from '../../js/validate.js';
import { loadSchema, loadCSVDir } from '../../tools/lib.mjs';

const schema = loadSchema();
const v = (name, csv) => { const p = parseCSV(csv); return validateDataset(schema, name, p.rows, p.header); };

test('CSV: quoted commas, doubled quotes and line breaks inside quotes', () => {
  const { header, rows } = parseCSV('scheme,cost_m\n"Safe Homes (2 districts, Phase-I)",240\n"Say ""hi""\nthere",5\n');
  assert.deepEqual(header, ['scheme', 'cost_m']);
  assert.equal(rows[0].scheme, 'Safe Homes (2 districts, Phase-I)');
  assert.equal(rows[1].scheme, 'Say "hi"\nthere');
});

test('CSV: byte-order mark, CRLF, blank lines and spaces around headers', () => {
  const { header, rows } = parseCSV('﻿ Year ,Cases\r\n\r\n2021,134\r\n ,  \r\n2022,671\r\n');
  assert.deepEqual(header, ['year', 'cases']);
  assert.equal(rows.length, 2);
  assert.equal(rows[1].cases, '671');
});

test('CSV: semicolon-separated files are read too', () => {
  const { rows } = parseCSV('bazar;shops\nGwadar;14\n');
  assert.equal(rows[0].shops, '14');
});

test('Numbers: thousands separators, % signs and Rs. are accepted; text is not', () => {
  assert.equal(toNumber('1,237'), 1237);
  assert.equal(toNumber(' 45.5 % '), 45.5);
  assert.equal(toNumber('Rs. 300'), 300);
  assert.equal(toNumber('abc'), null);
  assert.equal(toNumber(''), null);
  assert.equal(toNumber('12abc'), null);
});

test('CSV writing quotes fields that need it', () => {
  assert.equal(toCSV([{ a: 'x, y', b: 'say "hi"' }], ['a', 'b']), 'a,b\r\n"x, y","say ""hi"""\r\n');
});

test('All seed tables pass their schema', () => {
  const { errors } = loadCSVDir('sheet-templates', schema);
  assert.deepEqual(errors, {});
});

test('Thousands separators in a number column are converted', () => {
  const r = v('helpline_yearly', 'year,months_covered,cases,other_cases\n2026,9,"1,792",130\n');
  assert.equal(r.ok, true);
  assert.equal(r.rows[0].cases, 1792);
});

test('Text typed into a number cell is an error with row and column', () => {
  const r = v('helpline_yearly', 'year,months_covered,cases,other_cases\n2025,12,474,114\n2026,9,lots,130\n');
  assert.equal(r.ok, false);
  assert.match(r.errors.join(' '), /Row 3, column "cases": "lots" is not a number/);
});

test('Blank numeric cells are errors', () => {
  const r = v('ombudsperson_yearly', 'year,registered,disposed\n2025,36,\n');
  assert.equal(r.ok, false);
  assert.match(r.errors[0], /Row 2, column "disposed" is blank/);
});

test('Duplicate years are errors', () => {
  const r = v('ombudsperson_yearly', 'year,registered,disposed\n2025,36,33\n2025,8,7\n');
  assert.equal(r.ok, false);
  assert.match(r.errors.join(' '), /repeats year "2025"/);
});

test('Negative numbers and percentages over 100 are errors', () => {
  assert.equal(v('women_bazars', 'bazar,shops\nGwadar,-1\n').ok, false);
  const r = v('budget_offices', 'fiscal_year,office,budget_m,salaried_pct,non_salaried_pct\n2026-27,Admin,10,120,0\n');
  assert.match(r.errors.join(' '), /above the highest allowed value, 100/);
});

test('Allowed values and fiscal-year format are enforced', () => {
  assert.match(v('positions', 'status,pay_group,posts\nFull,BS 1 to 15,3\n').errors[0], /Use one of: Filled, Vacant/);
  assert.match(v('budget_totals', 'fiscal_year,salaried_m,non_salaried_m\n2026,1,1\n').errors[0], /expected format/);
});

test('A missing column is reported', () => {
  const r = v('hostels', 'site,rooms\nSibi,48\n');
  assert.equal(r.ok, false);
  assert.match(r.errors[0], /Missing column: suites/);
});

test('An empty published tab is reported, not drawn', () => {
  const r = v('hostels', 'site,rooms,suites\n');
  assert.equal(r.ok, false);
  assert.match(r.errors[0], /at least 1/);
});

test('Extra columns such as updated_by are dropped, so they can never be published', () => {
  const r = v('hostels', 'site,rooms,suites,updated_by\nSibi,48,6,someone@example.org\n');
  assert.equal(r.ok, true);
  assert.deepEqual(Object.keys(r.rows[0]), columnsOf(schema, 'hostels'));
});

test('Settings: numeric and date keys are checked', () => {
  const base = parseCSV(require_('settings')).rows;
  const bad = base.map(r => (r.key === 'total_districts' ? { ...r, value: 'forty one' } : r.key === 'first_instalment_date' ? { ...r, value: '12/12/2026' } : r));
  const r = validateDataset(schema, 'settings', bad);
  assert.equal(r.ok, false);
  assert.match(r.errors.join(' '), /footprint.total_districts.*not a number/);
  assert.match(r.errors.join(' '), /fund.first_instalment_date.*YYYY-MM-DD/);
});

import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { ROOT } from '../../tools/lib.mjs';
function require_(name) { return readFileSync(join(ROOT, 'sheet-templates', name + '.csv'), 'utf8'); }
