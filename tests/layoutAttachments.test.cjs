// Layout attachments 2026-12-01: photo ids + items on blocks/pins, migration of stored layouts, unplaced lines.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const ts = require('typescript');
const j = (x) => JSON.parse(JSON.stringify(x));
function load(file, stubs = {}, store = {}) {
  const src = fs.readFileSync(path.join(__dirname, '../src/lib', file), 'utf8');
  const out = ts.transpileModule(src, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText;
  const exp = {};
  const ctx = { window: { addEventListener() {} }, localStorage: { getItem: (k) => store[k] ?? null, setItem: (k, v) => { store[k] = v; } }, Date, Math, Number, String, JSON, Object, Array, Map, Set, Promise, Uint8Array, Float32Array, Float64Array, Infinity, Error, console, exports: exp,
    require: (m) => stubs[m] ?? { useSyncExternalStore: (_s, get) => get() } };
  vm.runInNewContext(out, ctx); return exp;
}
const att = load('layoutAttachments.ts');
const img = load('layoutImages.ts');

test('normalizeAttach cleans stored data: dedupes, merges qty, drops junk, accepts bare photo ids', () => {
  assert.equal(att.normalizeAttach(null), undefined);
  assert.equal(att.normalizeAttach({ images: [], items: [] }), undefined, 'empty attachment is dropped');
  const a = att.normalizeAttach({ photos: ['img1', 'img1', 'img2'], items: [{ key: 'ev:1', name: 'Chair', qty: 2 }, { key: 'ev:1', name: 'Chair', qty: '3' }, { key: 'ev:2', qty: 0 }, { qty: 4 }] });
  assert.deepEqual(j(a), { images: [{ id: 'img1', caption: '' }, { id: 'img2', caption: '' }], items: [{ key: 'ev:1', name: 'Chair', qty: 5 }] });
  const many = att.normalizeAttach({ images: Array.from({ length: 20 }, (_, i) => ({ id: `i${i}` })) });
  assert.equal(many.images.length, att.MAX_IMAGES);
});
test('edit helpers: add / caption / remove photos, add item adds up, qty 0 removes', () => {
  let a = att.addImages(undefined, ['p1', 'p2']);
  a = att.setCaption(a, 'p2', 'Stage front');
  assert.equal(a.images[1].caption, 'Stage front');
  a = att.removeImage(a, 'p1');
  assert.deepEqual(j(a.images.map((i) => i.id)), ['p2']);
  a = att.addItem(a, { key: 'bg:9', name: 'Arch', qty: 1 });
  a = att.addItem(a, { key: 'bg:9', name: 'Arch', qty: 1 });
  assert.equal(a.items[0].qty, 2);
  a = att.setItemQty(a, 'bg:9', 0);
  assert.equal(a.items, undefined);
  assert.equal(att.removeImage(a, 'p2'), undefined, 'nothing left = no attach field');
});
test('totals, over-attached and unplaced booked lines', () => {
  const shapes = [{ attach: { items: [{ key: 'ev:1', name: 'Chair', qty: 60 }] } }, { attach: { items: [{ key: 'ev:1', name: 'Chair', qty: 50 }, { key: 'ev:2', name: 'Table', qty: 5 }] } }, {}];
  const totals = att.attachedTotals(shapes);
  assert.equal(totals.get('ev:1'), 110);
  assert.deepEqual(j(att.overAttached(shapes, new Map([['ev:1', 100], ['ev:2', 10]]))), [{ key: 'ev:1', name: 'Chair', attached: 110, available: 100 }]);
  const lines = [{ key: 'ev:1', qty: 100, area: 'Ballroom' }, { key: 'ev:2', qty: 12, area: 'Foyer' }, { key: 'ev:3', qty: 4, area: 'Garden' }, { key: 'ev:4', qty: 0, area: '' }];
  const un = att.unplacedLines(lines, totals, (l) => l.area === 'Garden');
  assert.deepEqual(j(un.map((u) => [u.line.key, u.placed, u.missing])), [['ev:2', 5, 7]], 'fully attached, area-linked and qty-0 lines are placed');
});
test('migration: old stored warehouse layouts load unchanged; attachments are normalised', () => {
  const store = { 'emi.whLayout.v1': JSON.stringify({ version: 1, layouts: { 7: { warehouseId: 7, cols: 10, rows: 10, assign: {}, updatedAt: '', shapes: [{ id: 'a', kind: 'rack', code: 'A01', name: 'A01', x: 0, y: 0, w: 2, h: 1, levels: 2, capacity: 0 }, { id: 'p', kind: 'pin', code: 'PIN-1', name: 'Pin', x: 3, y: 3, w: 1, h: 1, levels: 1, capacity: 0, attach: { photos: ['x1'], items: [{ key: 'bg:1', qty: -1 }] } }] } } }) };
  const std = load('layoutStandards.ts');
  const wl = load('warehouseLayout.ts', { './layoutStandards': std, './layoutAttachments': att }, store);
  const l = wl.useLayout(7);
  assert.equal(l.shapes[0].attach, undefined);
  assert.ok(!('attach' in l.shapes[0]));
  assert.deepEqual(j(l.shapes[1].attach), { images: [{ id: 'x1', caption: '' }] });
  assert.ok(!wl.BLOCKING.includes('pin'), 'pins never block walking routes');
});
test('event plan v2 loads with attachments normalised', () => {
  const store = { 'emi.eventLayout.v2': JSON.stringify({ version: 2, plans: { 65: { updatedAt: '', spaces: [{ id: 's', name: 'Ballroom', layout: { warehouseId: 0, cols: 10, rows: 10, assign: {}, updatedAt: '', shapes: [{ id: 't', kind: 'table', code: 'T1', name: 'T1', x: 0, y: 0, w: 1.8, h: 1.8, levels: 1, capacity: 0, seats: 10, attach: { items: [{ key: 'ev:5', name: 'Centrepiece', qty: 1 }] } }] } }] } } }) };
  const std = load('layoutStandards.ts');
  const wl = load('warehouseLayout.ts', { './layoutStandards': std, './layoutAttachments': att });
  const ev = load('eventLayout.ts', { './warehouseLayout': wl, './layoutAttachments': att }, store);
  assert.equal(ev.useEventPlan(65).spaces[0].layout.shapes[0].attach.items[0].qty, 1);
});
test('image compression target size: longest side 1280 px, never upscales', () => {
  assert.deepEqual(j(img.fitSize(4000, 3000)), { w: 1280, h: 960 });
  assert.deepEqual(j(img.fitSize(800, 1200)), { w: 800, h: 1200 });
  assert.deepEqual(j(img.fitSize(1000, 5000)), { w: 256, h: 1280 });
  assert.deepEqual(j(img.fitSize(0, 10)), { w: 0, h: 0 });
});

test('review 2026-12-02: orphan photo sweep keeps referenced and fresh photos', () => {
  const src = fs.readFileSync(path.join(__dirname, '../src/lib/layoutImages.ts'), 'utf8');
  const out = ts.transpileModule(src, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText;
  const ex = {}; vm.runInNewContext(out, { exports: ex, Date, Math, Number, String, Object, Array, Set, Map, Promise, JSON, parseInt, setTimeout });
  const now = Date.parse('2026-12-02T12:00:00Z');
  const id = (ms) => 'img' + ms.toString(36) + 'abc123';
  const old1 = id(now - 3 * 86400000), old2 = id(now - 2 * 86400000), fresh = id(now - 3600000);
  const refs = ex.collectImageIds({ warehouses: { 1: { shapes: [{ attach: { images: [{ id: old1 }] } }] } } });
  assert.equal(refs.has(old1), true);
  const gone = ex.orphanIds([old1, old2, fresh, 'weird'], refs, now);
  assert.equal(JSON.stringify(gone), JSON.stringify([old2]));
});
