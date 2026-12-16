/*
 * Browser tests. The Google Sheet is replaced by the fixture CSVs in sheet-templates/, served at
 * https://sheet.test/<dataset>.csv, so the live-data path is exercised without any network access.
 */
import { test, expect } from '@playwright/test';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

const ROOT = process.cwd();
const FIXTURES = Object.fromEntries(readdirSync(join(ROOT, 'sheet-templates')).filter(f => f.endsWith('.csv')).map(f => [f.slice(0, -4), readFileSync(join(ROOT, 'sheet-templates', f), 'utf8')]));
const TABS = ['ov', 'ft', 'po', 'bu', 'ps', 'sb', 'om', 'wd', 'en', 'hl', 'wz', 'ho', 'wb'];
const SLUG = { ov: 'overview', ft: 'footprint', po: 'positions', bu: 'budget', ps: 'psdp', sb: 'sbbwc', om: 'ombudsperson', wd: 'wedp', en: 'fund', hl: 'helpline', wz: 'women-bazar', ho: 'hostels', wb: 'wbic' };

/** Connects every dataset to the fake Sheet. `override` replaces a dataset's CSV text, or gives an HTTP status. */
async function connect(page, override = {}) {
  const cfg = { schema_version: 1, published_id: '', datasets: Object.fromEntries(Object.keys(FIXTURES).map(n => [n, { url: `https://sheet.test/${n}.csv` }])) };
  await page.route('**/config/sources.json', r => r.fulfill({ json: cfg }));
  await page.route('https://sheet.test/**', r => {
    const name = new URL(r.request().url()).pathname.slice(1).replace(/\.csv$/, '');
    const o = override[name];
    if (typeof o === 'number') return r.fulfill({ status: o, body: 'error' });
    return r.fulfill({ status: 200, contentType: 'text/csv', body: o ?? FIXTURES[name] });
  });
}
function watchErrors(page) {
  const errors = [];
  page.on('pageerror', e => errors.push(String(e)));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  return errors;
}
const live = page => expect(page.locator('#status')).toContainText('Live figures');

test('every tab draws from live data with no blanks, NaN or undefined, and no console errors', async ({ page }) => {
  const errors = watchErrors(page);
  await connect(page);
  await page.goto('/');
  await live(page);
  await expect(page.locator('#banner')).toBeHidden();
  for (const id of TABS) {
    await page.locator(`.tabs button[data-p="${id}"]`).click();
    const pane = page.locator('#' + id);
    await expect(pane).toBeVisible();
    await expect(page).toHaveURL(new RegExp('#' + SLUG[id] + '$'));
    await expect(pane.locator('.state')).toHaveCount(0);
    await expect(pane.locator('.upd')).toHaveText('Data last updated 11 Dec 2026');
    const text = await pane.innerText();
    expect(text, id).not.toMatch(/NaN|undefined|Infinity|\[object/);
    expect(text.trim().length, id).toBeGreaterThan(100);
  }
  expect(errors).toEqual([]);
});

test('key figures match the original portal', async ({ page }) => {
  await connect(page);
  await page.goto('/#overview');
  await live(page);
  const ov = page.locator('#ov');
  for (const v of ['3,430', '88.0 / month', '1,237', '6 of 11', 'Rs. 1,835M', '226 of 260', '247 women', 'Rs. 525.56M', '97.2%', '42']) await expect(ov).toContainText(v);
  await page.goto('/#psdp');
  await expect(page.locator('#ps')).toContainText('72.12% of released');
});

test('a broken table falls back to the last good copy, shows the banner and leaves other tabs alone', async ({ page }) => {
  await connect(page, { helpline_yearly: 'year,months_covered,cases,other_cases\n2025,12,474,114\n2026,9,lots,130\n', women_bazars: 500 });
  await page.goto('/#helpline');
  await live(page);
  const banner = page.locator('#banner');
  await expect(banner).toBeVisible();
  await expect(banner).toContainText('Showing data last updated 11 Dec 2026');
  await expect(banner).toContainText('Helpline 1089');
  await expect(banner).toContainText('Women Bazar');
  await expect(page.locator('#hl')).toContainText('3,430');
  await expect(page.locator('#hl .state')).toHaveCount(0);
  await page.goto('/#wedp');
  await expect(page.locator('#wd')).toContainText('1,237');
});

test('a link that returns a web page instead of CSV is treated as broken', async ({ page }) => {
  await connect(page, { hostels: '<!DOCTYPE html><html><body>Sign in</body></html>' });
  await page.goto('/#hostels');
  await live(page);
  await expect(page.locator('#banner')).toContainText('Hostels');
  await expect(page.locator('#ho')).toContainText('192');
});

test('new rows appear on their own', async ({ page }) => {
  await connect(page, {
    women_bazars: FIXTURES.women_bazars.trimEnd() + '\nNew Bazar Test,10\n',
    helpline_yearly: FIXTURES.helpline_yearly.replace('2026,9,', '2026,12,').trimEnd() + '\n2027,2,150,20\n'
  });
  await page.goto('/#women-bazar');
  await live(page);
  await expect(page.locator('#wz')).toContainText('New Bazar Test');
  await expect(page.locator('#wz')).toContainText('52');
  await page.goto('/#helpline');
  await expect(page.locator('#hl')).toContainText('2027');
  await expect(page.locator('#hlTo option', { hasText: '2027' })).toHaveCount(1);
});

test('with no live connection the saved copy is shown', async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto('/#budget');
  await expect(page.locator('#status')).toContainText('saved copy');
  await expect(page.locator('#bu')).toContainText('Rs. 525.56M');
  expect(errors).toEqual([]);
});

test('if nothing at all can be loaded, a clear message is shown instead of blank charts', async ({ page }) => {
  await page.route('**/config/sources.json', r => r.fulfill({ json: { datasets: {} } }));
  await page.route('**/data/snapshot.json', r => r.fulfill({ status: 404, body: '' }));
  await page.goto('/');
  await expect(page.locator('#banner')).toContainText('The data could not be loaded');
});

test('filters, search, sorting and reset work', async ({ page }) => {
  await connect(page);
  await page.goto('/#helpline');
  await live(page);
  const before = await page.locator('#hY').innerText();
  expect(before).toContain('2021');
  await page.locator('#hlFrom').selectOption('2024');
  await expect(page.locator('#hY')).not.toContainText('2021');
  await expect(page.locator('#hY')).toContainText('2024');
  await page.locator('#hl [data-reset]').click();
  await expect(page.locator('#hlFrom')).toHaveValue('2021');
  await expect(page.locator('#hY')).toContainText('2021');

  await page.goto('/#wedp');
  await page.locator('#tbQ').fill('awa');
  await expect(page.locator('#tb tbody tr')).toHaveCount(1);
  await expect(page.locator('#tb tbody')).toContainText('Awaran');
  await page.locator('#tbQ').fill('');
  const th = page.locator('#tb th', { hasText: 'Selected' });
  await th.click();
  await expect(th).toHaveAttribute('aria-sort', /ascending|descending/);
  await page.locator('#wdDist').selectOption('Awaran');
  await expect(page.locator('#wd')).toContainText('Awaran');
});

test('tabs work from the keyboard and from shared links', async ({ page }) => {
  await page.goto('/#budget');
  await expect(page.locator('#bu')).toBeVisible();
  await expect(page.locator('.tabs button[data-p="bu"]')).toHaveAttribute('aria-selected', 'true');
  await page.locator('.tabs button[data-p="bu"]').focus();
  await page.keyboard.press('ArrowRight');
  await expect(page.locator('#ps')).toBeVisible();
  await expect(page).toHaveURL(/#psdp$/);
  await page.keyboard.press('Home');
  await expect(page.locator('#ov')).toBeVisible();
});

test('Download CSV gives the published rows of that chart', async ({ page }) => {
  await connect(page);
  await page.goto('/#hostels');
  await live(page);
  const [dl] = await Promise.all([page.waitForEvent('download'), page.locator('#ho .dl').first().click()]);
  expect(dl.suggestedFilename()).toMatch(/^wdd-.+\.csv$/);
  const body = readFileSync(await dl.path(), 'utf8');
  expect(body).not.toMatch(/updated_by|approved|@/);
  expect(body.split('\n').length).toBeGreaterThan(2);
});

test('charts have text alternatives', async ({ page }) => {
  await page.goto('/#psdp');
  await expect(page.locator('#ps')).toContainText('Rs.');
  const imgs = page.locator('[role=img]');
  expect(await imgs.count()).toBeGreaterThan(10);
  for (const label of await imgs.evaluateAll(els => els.map(e => e.getAttribute('aria-label') || ''))) expect(label.length).toBeGreaterThan(3);
});
