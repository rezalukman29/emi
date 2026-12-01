// Layout real-world standards 2026-12-01: aisle widths, rack presets, location codes, table clearance, capacity.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const ts = require('typescript');
const store = {};
function load(file, stubs = {}) {
  const src = fs.readFileSync(path.join(__dirname, '../src/lib', file), 'utf8');
  const out = ts.transpileModule(src, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText;
  const exp = {};
  const ctx = { window: { addEventListener() {} }, localStorage: { getItem: (k) => store[k] ?? null, setItem: (k, v) => { store[k] = v; } }, Date, Math, Number, String, JSON, Object, Array, Map, Set, Promise, Uint8Array, Float32Array, Float64Array, Infinity, console, exports: exp,
    require: (m) => stubs[m] ?? { useSyncExternalStore: () => null } };
  vm.runInNewContext(out, ctx); return exp;
}
const std = load('layoutStandards.ts');
const wl = load('warehouseLayout.ts', { './layoutStandards': std, './layoutAttachments': load('layoutAttachments.ts') });
const ev = load('eventLayout.ts', { './warehouseLayout': wl, './layoutAttachments': load('layoutAttachments.ts') });
const R = (id, x, y, w, h, extra = {}) => ({ id, kind: 'rack', code: id, name: id, x, y, w, h, levels: 4, bays: 3, capacity: 0, ...extra });
const L = (shapes, extra = {}) => ({ warehouseId: 1, cols: 30, rows: 20, shapes, assign: {}, updatedAt: '', ...extra });

test('aisle between facing racks is checked against the handling equipment', () => {
  const shapes = [R('A01', 1, 1, 6, 1), R('A02', 1, 2, 6, 1), R('B01', 1, 5, 6, 1)]; // A01|A02 back-to-back, 2 m aisle to B01
  assert.equal(std.tightAisles(L(shapes)).length, 0, 'hand pallet (default) needs 1.8 m: 2 m is fine; back-to-back ignored');
  const fk = std.tightAisles(L(shapes, { equipment: 'forklift' }));
  assert.equal(fk.length, 1); assert.equal(fk[0].gap, 2); assert.equal(fk[0].min, 3.6);
  assert.equal(std.tightAisles(L(shapes, { equipment: 'manual' })).length, 0);
  assert.equal(std.equipmentOf({}), 'handPallet', 'old layouts without equipment default to hand pallet');
});
test('validate reports tightAisle and narrow aisle shapes by equipment', () => {
  const layout = L([R('A01', 1, 1, 6, 1), R('B01', 1, 3, 6, 1), { id: 'd', kind: 'dock', code: 'D', name: 'Door', x: 0, y: 19, w: 3, h: 1, levels: 1, capacity: 0 }, { id: 'a', kind: 'aisle', code: 'Aisle', name: 'Aisle', x: 1, y: 6, w: 10, h: 2, levels: 1, capacity: 0 }], { equipment: 'reach' });
  const types = wl.validate(layout).map((i) => i.type);
  assert.ok(types.includes('tightAisle')); assert.ok(types.includes('narrowAisle'));
  assert.ok(!wl.validate({ ...layout, equipment: 'manual' }).some((i) => i.type === 'tightAisle' || i.type === 'narrowAisle'));
});
test('the built-in warehouse template passes its own aisle checks', () => {
  const types = wl.validate(wl.templateLayout(1)).map((i) => i.type);
  assert.ok(!types.includes('tightAisle'), types.join(','));
  assert.ok(!types.includes('narrowAisle'));
});
test('rack presets give real sizes', () => {
  assert.deepEqual(JSON.parse(JSON.stringify(std.rackFromPreset('pallet'))), { w: 8.1, h: 1.1, bays: 3, levels: 3 });
  assert.equal(std.rackFromPreset('shelving', 4).w, 4);
});
test('location codes follow prefix-rack-bay-level and sort naturally', () => {
  assert.equal(std.locationCode('a01', 3, 2), 'A01-03-2');
  assert.equal(std.locationCode('A01', 3, 2, 'gd1'), 'GD1-A01-03-2');
  const list = std.locationList(L([R('A10', 0, 0, 3, 1, { bays: 1, levels: 1 }), R('A02', 0, 5, 3, 1, { bays: 2, levels: 2 }), { id: 'b', kind: 'bulk', code: 'BULK-1', name: 'B', x: 9, y: 9, w: 2, h: 2, levels: 1, capacity: 0 }]));
  assert.deepEqual(JSON.parse(JSON.stringify(list.map((r) => r.code))), ['A02-01-1', 'A02-01-2', 'A02-02-1', 'A02-02-2', 'A10-01-1', 'BULK-1']);
  const csv = std.locationCsv(L([R('A01', 0, 0, 1, 1, { bays: 1, levels: 1 })]), 'X');
  assert.equal(csv, 'location,rack,bay,level,type\nX-A01-01-1,A01,1,1,rack');
});
test('table clearance: round tables need 1.5 m edge to edge; chairs (1 seat) ignored', () => {
  const T = (id, x, y, d = 1.8, seats = 10) => ({ id, kind: 'table', code: id, name: id, x, y, w: d, h: d, form: 'ellipse', seats, levels: 1, capacity: 0 });
  assert.equal(std.tightTables(L([T('a', 0, 0), T('b', 3, 0)])).length, 1, '1.2 m gap');
  assert.equal(std.tightTables(L([T('a', 0, 0), T('b', 3.4, 0)])).length, 0, '1.6 m gap');
  assert.equal(std.tightTables(L([T('a', 0, 0, 0.8, 1), T('b', 1, 0, 0.8, 1)])).length, 0);
  const rect = { id: 'r', kind: 'table', code: 'r', name: 'r', x: 0, y: 3, w: 2.4, h: 0.75, seats: 8, levels: 1, capacity: 0 };
  assert.equal(std.tableGap(rect, T('a', 0, 0)), 1.2);
});
test('capacity: area per guest, exits needed, outline area', () => {
  const c = std.capacity(L([{ id: 'd', kind: 'dock', code: 'D', name: 'Guest entrance', x: 0, y: 0, w: 2, h: 1, levels: 1, capacity: 0 }, { id: 'l', kind: 'dock', code: 'L', name: 'Loading door', x: 5, y: 0, w: 2, h: 1, levels: 1, capacity: 0 }]));
  assert.equal(c.area, 600); assert.equal(c.banquet, 500); assert.equal(c.exits, 1, 'loading door is not a guest exit');
  assert.equal(std.exitsNeeded(50), 1); assert.equal(std.exitsNeeded(300), 2); assert.equal(std.exitsNeeded(800), 3);
  assert.equal(std.polygonArea([[0, 0], [4, 0], [4, 3], [0, 3]]), 12);
});
test('event templates use real table sizes and keep 1.5 m clearance', () => {
  for (const k of ['ballroom', 'roundBallroom', 'garden']) {
    const sp = ev.spaceTemplate(k, k);
    const tables = sp.layout.shapes.filter((s) => s.kind === 'table' && s.seats > 1);
    assert.ok(tables.every((s) => s.w === 1.8 || s.w === 1.5), k);
    assert.equal(std.tightTables(sp.layout).length, 0, k);
  }
  const rect = ev.tableLayout({ arrangement: 'grid', x: 0, y: 0, rows: 1, cols: 2, count: 0, radius: 0, size: 0.75, length: 2.4, gap: 1.5, seats: 8, start: 1, form: 'rect', facing: false });
  assert.equal(rect[0].w, 2.4); assert.equal(rect[0].h, 0.75);
});
test('event templates have enough guest exits and fit their seats', () => {
  for (const k of ['ballroom', 'roundBallroom', 'garden']) {
    const l = ev.spaceTemplate(k, k).layout;
    const c = std.capacity(l);
    assert.ok(c.exits >= std.exitsNeeded(c.seats), `${k}: ${c.exits} exits for ${c.seats} seats`);
    assert.ok(c.seats <= c.banquet, `${k}: ${c.seats} seats > ${c.banquet}`);
    assert.ok(!l.shapes.some((s) => wl.isOutside(l, s)), `${k}: something outside`);
  }
});
