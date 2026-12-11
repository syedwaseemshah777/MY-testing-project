import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, cpSync, writeFileSync, readFileSync, rmSync } from 'node:fs';
import { join, relative } from 'node:path';
import { tmpdir } from 'node:os';
import { ROOT } from '../../tools/lib.mjs';

const run = (dir, out) => execFileSync(process.execPath, [join(ROOT, 'tools/build_snapshot.mjs'), '--from-dir', relative(ROOT, dir), '--out', relative(ROOT, out)], { cwd: ROOT, encoding: 'utf8' });

test('Snapshot builder keeps the last good copy when a table is broken, and reports it', () => {
  const tmp = mkdtempSync(join(ROOT, 'tests', '.tmp-'));
  try {
    const dir = join(tmp, 'csv'), out = join(tmp, 'snapshot.json');
    cpSync(join(ROOT, 'sheet-templates'), dir, { recursive: true });
    run(dir, out);
    const good = JSON.parse(readFileSync(out, 'utf8'));
    assert.equal(Object.keys(good.datasets).length, 30);

    writeFileSync(join(dir, 'helpline_yearly.csv'), 'year,months_covered,cases,other_cases\n2026,9,not a number,130\n');
    const log = run(dir, out);
    assert.match(log, /helpline_yearly: 1 problem/);
    const after = JSON.parse(readFileSync(out, 'utf8'));
    assert.deepEqual(after.datasets.helpline_yearly, good.datasets.helpline_yearly);

    writeFileSync(join(dir, 'women_bazars.csv'), 'bazar,shops\nGwadar,14\nKhuzdar,14\nKharan,15\n');
    run(dir, out);
    const changed = JSON.parse(readFileSync(out, 'utf8'));
    assert.equal(changed.datasets.women_bazars.rows[2].shops, 15);
    assert.notEqual(changed.datasets.women_bazars.updated_at, good.datasets.women_bazars.updated_at);
    assert.equal(changed.datasets.hostels.updated_at, good.datasets.hostels.updated_at);

    const stamp = readFileSync(out, 'utf8');
    const log2 = run(dir, out);
    assert.match(log2, /Snapshot unchanged/);
    assert.equal(readFileSync(out, 'utf8'), stamp);
  } finally { rmSync(tmp, { recursive: true, force: true }); }
});

test('The committed snapshot holds only schema columns (no personal data)', () => {
  const snap = JSON.parse(readFileSync(join(ROOT, 'data/snapshot.json'), 'utf8'));
  const text = JSON.stringify(snap);
  assert.doesNotMatch(text, /[\w.+-]+@[\w-]+\.[\w.]+/, 'no email addresses');
  for (const d of Object.values(snap.datasets)) for (const r of d.rows) {
    for (const k of ['updated_by', 'updated_on', 'approved', 'note']) assert.equal(k in r, false, k);
  }
  assert.equal(snap.schema_version, 1);
});
