const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const ts = require('typescript');
const j = (x) => JSON.parse(JSON.stringify(x));
const src = fs.readFileSync(path.join(__dirname, '../src/lib/rfid.ts'), 'utf8');
const out = ts.transpileModule(src, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText;
const R = {}; const store = {};
vm.runInNewContext(out, { exports: R, require: () => ({ useSyncExternalStore: () => null }), window: { addEventListener() {} }, localStorage: { getItem: (k) => store[k] ?? null, setItem: (k, v) => { store[k] = v; } }, Date, Math, JSON, Number, String, Object, Array, Map, Set });

test('EPC: normalise and validate per tag type', () => {
  assert.equal(R.normEpc('e200-0017 2211:0144'), 'E20000172211 0144'.replace(' ', ''));
  assert.equal(R.isValidEpc('E2000017221101441890B1C8', 'uhf'), true);   // 96-bit
  assert.equal(R.isValidEpc('E2000017221101441890B1C8E2000017', 'uhf'), true); // 128-bit
  assert.equal(R.isValidEpc('E2000017', 'uhf'), false);
  assert.equal(R.isValidEpc('04A224B2', 'nfc'), true);
  assert.equal(R.isValidEpc('XYZ', 'uhf'), false);
});
test('EPC generation is 24 hex, unique per row and unit, keeps the prefix', () => {
  const a = R.makeEpc('E2', 3036, 1), b = R.makeEpc('E2', 3036, 2), c = R.makeEpc('E2', 3037, 1);
  assert.equal(a.length, 24); assert.ok(a.startsWith('E200000BDC')); assert.notEqual(a, b); assert.notEqual(a, c);
  assert.equal(R.isValidEpc(a, 'uhf'), true);
});
test('reader export parsing: plain list and CSV with RSSI / time', () => {
  assert.deepEqual(j(R.parseReads('e2aa\n\n e2bb ').map((r) => r.epc)), ['E2AA', 'E2BB']);
  const rows = R.parseReads('EPC;RSSI;Time\nE2AA;-50;2026-12-04T08:00:00Z\nE2AA;-80;2026-12-04T08:00:01Z');
  assert.equal(rows.length, 2); assert.equal(rows[0].rssi, -50); assert.ok(rows[1].at > rows[0].at);
});
test('dedupe: weak reads dropped, repeats inside the window counted once, later repeat kept', () => {
  const t0 = Date.parse('2026-12-04T08:00:00Z');
  const reads = [{ epc: 'A', rssi: -50, at: t0 }, { epc: 'A', rssi: -50, at: t0 + 2000 }, { epc: 'A', rssi: -50, at: t0 + 9000 }, { epc: 'B', rssi: -90, at: t0 }, { epc: 'C', rssi: null, at: null }, { epc: 'C', rssi: null, at: null }];
  const d = R.dedupeReads(reads, -70, 5);
  assert.deepEqual(j(d.kept.map((r) => r.epc)), ['A', 'A', 'C']); assert.equal(d.weak, 1); assert.equal(d.repeats, 2);
});
test('resolve: counts distinct units per stock row; unknown and invalid listed', () => {
  const e1 = R.makeEpc('E2', 10, 1), e2 = R.makeEpc('E2', 10, 2), e3 = R.makeEpc('E2', 11, 1);
  const tags = [e1, e2].map((epc) => ({ epc, bgId: 10, itemName: 'Chair', warehouse: 'A' })).concat([{ epc: e3, bgId: 11, itemName: 'Arch', warehouse: 'A' }]);
  const r = R.resolveReads([e1, e1, e2, e3, R.makeEpc('E2', 99, 1), 'XYZ'].map((epc) => ({ epc, rssi: null, at: null })), tags, 'uhf');
  assert.deepEqual(j(r.rows.map((x) => [x.itemName, x.count])), [['Arch', 1], ['Chair', 2]]);
  assert.equal(r.unknown.length, 1); assert.deepEqual(j(r.invalid), ['XYZ']);
});
test('coverage per mode', () => {
  assert.deepEqual(j(R.coverage(10, 4, 'unit')), { pct: 40, missing: 6 });
  assert.deepEqual(j(R.coverage(10, 12, 'unit')), { pct: 100, missing: 0 });
  assert.deepEqual(j(R.coverage(10, 1, 'line')), { pct: 100, missing: 0 });
  assert.deepEqual(j(R.coverage(0, 0, 'unit')), { pct: 0, missing: 0 });
});
test('addTags: new / same row / taken by another row', () => {
  const t = (epc, bgId) => ({ epc, bgId, itemName: 'x', warehouse: 'w', unitNo: 1, createdAt: '', note: '' });
  assert.equal(R.addTags([t('E1', 1), t('E2', 1)]).added, 2);
  const r = R.addTags([t('E1', 1), t('E2', 2), t('E3', 2)]);
  assert.deepEqual(j({ a: r.added, s: r.same, k: r.taken }), { a: 1, s: 1, k: 1 });
});
