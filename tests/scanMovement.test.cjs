// QA 2026-12-24: complex inventory + event scenarios (scan direction, box scans, cart cap, long events).
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const ts = require('typescript');
const j = (x) => JSON.parse(JSON.stringify(x));
function load(file, stubs = {}) {
  const src = fs.readFileSync(path.join(__dirname, '../src/lib', file), 'utf8');
  const out = ts.transpileModule(src, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, esModuleInterop: true } }).outputText;
  const exp = {};
  vm.runInNewContext(out, { exports: exp, Date, Math, Number, String, JSON, Object, Array, Map, Set, Promise, console, window: { addEventListener() {} }, localStorage: { getItem: () => null, setItem() {} }, require: (m) => stubs[m] ?? { default: {} } });
  return exp;
}
const move = load('scanMovement.ts');
const day = (n) => { const d = new Date(); d.setDate(d.getDate() + n); return d.toLocaleDateString('en-CA'); };
const at = (d) => ({ Time: `${d}T08:00:00Z`, Valid: true });
const none = { Time: '0001-01-01T00:00:00Z', Valid: false };
const line = (o) => ({ id: 1, barang_gudang_id: 11, gudang_id: 1, nama_barang: 'Kursi', qty: 10, scan_in: 0, scan_out: 0, scan_in_date: none, scan_out_date: none, ...o });
function api(events, lines, { failLines = 0 } = {}) {
  let left = failLines;
  const ax = { get: async (url, { params }) => {
    if (url.includes('event-filter')) return { data: { data: { data: events.filter((e) => e.lifecycle_status === params.status), total_pages: 1 } } };
    if (left > 0) { left -= 1; throw new Error('500'); }
    return { data: { data: lines[params.event_id] ?? [] } };
  } };
  const pages = load('fetchAllPages.ts', { '../service/axios': { __esModule: true, default: ax } });
  const stubs = { '../service/axios': { __esModule: true, default: ax }, './fetchAllPages': pages, './scanMovement': move };
  return { hist: load('itemHistory.ts', stubs), hub: load('warehouseHub.ts', stubs) };
}
const ended = { id: 5, name: 'Ended', event_start: day(-4), event_end: day(-3), date_event: day(-5), lifecycle_status: 'on-going', total_items: 1, scan_type: 'INDIVIDUAL' };

test('scan_in = left the warehouse, scan_out = back; GROUP = the whole line; moved = settled', () => {
  assert.deepEqual(j(move.lineMovement({ qty: 10, scan_in: 10, scan_out: 4 }, 'INDIVIDUAL')), { out: 10, back: 4 });
  assert.deepEqual(j(move.lineMovement({ qty: 10, scan_in: 1, scan_out: 0 }, 'GROUP')), { out: 10, back: 0 });
  assert.deepEqual(j(move.lineMovement({ qty: 10, scan_in: 1, scan_out: 1 }, 'group')), { out: 10, back: 10 });
  assert.deepEqual(j(move.lineMovement({ qty: 5, scan_in: 5, scan_out: 0, is_transfer_to_other_event: 1 })), { out: 5, back: 5 });
  assert.deepEqual(j(move.lineMovement({ qty: null, scan_in: -2, scan_out: 'x' })), { out: 0, back: 0 });
});
test('hub: units still at an ended event are overdue; returned or moved lines are not', async () => {
  const late = await api([ended], { 5: [line({ scan_in: 10, scan_out: 7 })] }).hub.fetchSchedule(14);
  assert.deepEqual(j(late.map((m) => m.type)), ['overdue']);
  assert.equal((await api([ended], { 5: [line({ scan_in: 10, scan_out: 10 })] }).hub.fetchSchedule(14)).length, 0);
  assert.equal((await api([ended], { 5: [line({ scan_in: 10, is_transfer_to_other_event: 1 })] }).hub.fetchSchedule(14)).length, 0);
});
test('hub: one failed request is retried; a real failure is an error, not "nothing late"', async () => {
  assert.equal((await api([ended], { 5: [line({ scan_in: 10 })] }, { failLines: 1 }).hub.fetchSchedule(14)).length, 1);
  await assert.rejects(api([ended], { 5: [line({ scan_in: 10 })] }, { failLines: 2 }).hub.fetchSchedule(14));
});
test('item history: late, several areas, one of two lines moved, failure is not cached as "never used"', async () => {
  const { hist } = api([ended], { 5: [line({ qty: 6, scan_in: 6, scan_in_date: at(day(-5)) }), line({ id: 2, qty: 4, scan_in: 4, is_transfer_to_other_event: 1 })] });
  const [use] = (await hist.buildEventIndex())[11];
  assert.equal(use.transferredOut, false); assert.equal(use.qty, 10);
  assert.equal(hist.usageState(use, day(0)), 'late'); assert.equal(hist.stillOut(use), 6);
  assert.equal(use.scanOutAt.slice(0, 10), day(-5), 'date it left = scan_in_date');
  await assert.rejects(api([ended], {}, { failLines: 2 }).hist.buildEventIndex());
});
test('timeline: return due is late while units are still at the event', () => {
  const tl = load('eventTimeline.ts', { './scanMovement': move, react: {} });
  const ms = (o) => tl.warehouseMilestones(ended, [line(o)], day(0));
  assert.equal(ms({ scan_in: 10, scan_out: 2, scan_in_date: at(day(-5)), scan_out_date: at(day(-3)) }).find((m) => m.kind === 'returnDue').late, true);
  const done = ms({ scan_in: 10, scan_out: 10, scan_in_date: at(day(-5)), scan_out_date: at(day(-3)) });
  assert.equal(done.find((m) => m.kind === 'allOut').date, day(-5)); assert.equal(done.find((m) => m.kind === 'allBack').date, day(-3));
});
test('box scan only sends lines that still need it', () => {
  assert.deepEqual(j(move.pendingScans([{ id: 1, n: 1, q: 1 }, { id: 2, n: 1, q: 3 }], (l) => l.n >= l.q)), [{ id: 2, n: 1, q: 3 }]);
});
test('cart cap is shared by every line of the same stock row', () => {
  const cart = [{ cartId: 'a', barangGudangId: 11, qty: 5, stockCap: 10 }, { cartId: 'b', barangGudangId: 11, qty: 4, stockCap: 10 }, { cartId: 'c', barangGudangId: 12, qty: 9, stockCap: 9 }];
  assert.equal(move.cartLineCap(cart, 'a'), 6); assert.equal(move.cartLineCap(cart, 'b'), 5); assert.equal(move.cartLineCap(cart, 'c'), 9);
  assert.equal(move.cartLineCap([{ cartId: 'x', qty: 1 }], 'x'), undefined);
});
test('months between two dates include the middle and cross the year', () => {
  assert.deepEqual(j(move.monthsBetween('2026-11-28', '2027-02-02')), ['2026-11', '2026-12', '2027-01', '2027-02']);
  assert.deepEqual(j(move.monthsBetween('2026-11-28', '')), ['2026-11']); assert.deepEqual(j(move.monthsBetween('', '')), []);
  assert.equal(move.monthsBetween('2026-01-01', '2099-01-01').length, 24);
});
test('no React hook runs after an early return on the stock count page', () => {
  const src = fs.readFileSync(path.join(__dirname, '../src/pages/StockOpnamePage.tsx'), 'utf8');
  const firstReturn = src.search(/\n {2}if \([^\n]*\) \{\n {4}return \(/);
  assert.ok(firstReturn > 0); assert.doesNotMatch(src.slice(firstReturn), /\buse[A-Z]\w*\(/);
});
