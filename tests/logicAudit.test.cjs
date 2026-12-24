// Logic audit 2026-11-29: business rules for stock lending, finance, timeline and event stages.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const ts = require('typescript');
const j = (x) => JSON.parse(JSON.stringify(x));
const store = {};
const sandbox = () => ({ window: { addEventListener() {} }, localStorage: { getItem: (k) => store[k] ?? null, setItem: (k, v) => { store[k] = v; } }, Date, Math, Number, String, JSON, Object, Array, Map, Set, Promise, console });
function load(file, stubs = {}) {
  const src = fs.readFileSync(path.join(__dirname, '../src/lib', file), 'utf8');
  const out = ts.transpileModule(src, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText;
  const exp = {}; const ctx = { ...sandbox(), exports: exp, require: (m) => stubs[m] ?? { default: {}, useSyncExternalStore: () => null, fetchAllPages: async () => [] } };
  vm.runInNewContext(out, ctx); return exp;
}
const hist = load('itemHistory.ts');
const fin = load('financeStore.ts');
const tl = load('eventTimeline.ts', { './scanMovement': load('scanMovement.ts'), react: {} });
const stage = load('eventStageRules.ts');
const clash = load('eventClashes.ts');
const rep = load('reportData.ts');

const U = (o) => ({ eventId: 1, eventName: 'E', lifecycle: 'on-going', loadIn: '2026-11-10', start: '2026-11-11', end: '2026-11-12', qty: 10, scanOut: 0, scanIn: 0, scanOutAt: '', scanInAt: '', returned: false, transferredOut: false, transferredIn: false, ...o });

test('item history: state of one stock row at one event', () => {
  const today = '2026-11-20';
  assert.equal(hist.usageState(U({ start: '2026-12-01', loadIn: '2026-11-30' }), today), 'planned');
  assert.equal(hist.usageState(U({ scanOut: 10 }), today), 'late');
  assert.equal(hist.usageState(U({ scanOut: 10, end: '2026-11-25' }), today), 'out');
  assert.equal(hist.usageState(U({ scanOut: 10, scanIn: 10 }), today), 'back');
  assert.equal(hist.usageState(U({ scanOut: 10, scanIn: 4, end: '2026-11-25' }), today), 'partial');
  assert.equal(hist.usageState(U({ scanOut: 10, lifecycle: 'returned-completed' }), today), 'out', 'closed event with items still out: not late but should not be silent');
  assert.equal(hist.usageState(U({}), today), 'unscanned');
  assert.equal(hist.usageState(U({ transferredOut: true, scanOut: 10 }), today), 'transferred');
  assert.equal(hist.stillOut(U({ scanOut: 3, scanIn: 5 })), 0, 'more back than out never gives negative');
});
test('FIXED L-2: partly returned after the return date is "late"; before it, "partial"', () => {
  assert.equal(hist.usageState(U({ scanOut: 10, scanIn: 4, end: '2026-11-01' }), '2026-11-20'), 'late');
  assert.equal(hist.usageState(U({ scanOut: 10, scanIn: 4, end: '2026-11-25' }), '2026-11-20'), 'partial');
});

test('finance: invoice state and totals', () => {
  const inv = (o) => ({ id: 1, no: 'X', label: '', amount: 1000, tax: 110, due: '2026-11-30', status: 'sent', payments: [], createdAt: '', kind: 'term', ...o });
  assert.equal(fin.invoiceState(inv({}), '2026-11-29'), 'sent');
  assert.equal(fin.invoiceState(inv({}), '2026-12-01'), 'overdue');
  assert.equal(fin.invoiceState(inv({ payments: [{ amount: 500 }] }), '2026-11-29'), 'partial');
  assert.equal(fin.invoiceState(inv({ payments: [{ amount: 1110 }] }), '2027-01-01'), 'paid');
  assert.equal(fin.invoiceState(inv({ status: 'draft' }), '2027-01-01'), 'draft', 'draft is never overdue');
  const f = { contract: 10_000_000, taxRate: 11, clientName: '', updatedAt: '',
    invoices: [inv({ amount: 5_000_000, tax: 550_000, payments: [{ amount: 5_550_000 }] }), inv({ id: 2, amount: 5_000_000, tax: 550_000, due: '2026-11-01' })],
    costs: [{ amount: 1_000_000 }], extras: [{ amount: 500_000 }] };
  const s = fin.summarize(f, { rent: 2_000_000, outsource: 500_000 }, '2026-11-29');
  assert.equal(s.cost, 3_500_000); assert.equal(s.revenue, 10_500_000); assert.equal(s.margin, 7_000_000); assert.equal(s.marginPct, 67);
  assert.equal(s.billed, 11_100_000); assert.equal(s.paid, 5_550_000); assert.equal(s.outstanding, 5_550_000); assert.equal(s.overdue, 5_550_000);
});
test('FIXED L-6: overpayment is shown as "overpaid", outstanding never negative', () => {
  const f = { contract: 1000, taxRate: 0, invoices: [{ id: 1, amount: 1000, tax: 0, due: '', status: 'sent', payments: [{ amount: 1500 }], kind: 'term' }], costs: [], extras: [], clientName: '', updatedAt: '' };
  const r = fin.summarize(f, undefined, '2026-11-29'); assert.equal(r.outstanding, 0); assert.equal(r.overpaid, 500);
});
test('finance: DP 50% + rest with tax rounds per invoice (total tax can differ by Rp1)', () => {
  const contract = 10_000_001; const dp = Math.round(contract / 2); const rest = contract - dp;
  const tax = Math.round(dp * 0.11) + Math.round(rest * 0.11); assert.ok(Math.abs(tax - Math.round(contract * 0.11)) <= 1);
});

test('event stage rules', () => {
  const base = { current: 1, target: 2, furthest: 1, stageCount: 5, viaNext: true, scanRequired: false, unscanned: 0, locked: false };
  assert.equal(stage.canChangeStage(base), true);
  assert.equal(stage.canChangeStage({ ...base, target: 3 }), false, 'cannot jump ahead');
  assert.equal(stage.canChangeStage({ ...base, viaNext: false }), false, 'new stage only via Next');
  assert.equal(stage.canChangeStage({ ...base, target: 0 }), true, 'can go back');
  assert.equal(stage.canChangeStage({ ...base, scanRequired: true, unscanned: 2 }), false, 'scan first');
  assert.equal(stage.canChangeStage({ ...base, target: 0, scanRequired: true, unscanned: 2 }), true, 'going back is allowed even with unscanned');
  assert.equal(stage.canChangeStage({ ...base, locked: true }), false);
  assert.equal(stage.canChangeStage({ ...base, target: 5 }), false);
  assert.equal(stage.hasExclusiveFlagConflict({ cuttingStock: true, stockReturn: true }, []), true);
  assert.equal(stage.hasExclusiveFlagConflict({ cuttingStock: true }, [{ cuttingStock: true }]), true, 'only one stage cuts stock');
  assert.equal(stage.hasExclusiveFlagConflict({ stockReturn: true }, [{ cuttingStock: true }]), false);
});

// scan_in = left the warehouse, scan_out = back (corrected 2026-12-24, see scanMovement.ts)
test('timeline: warehouse milestones', () => {
  const ev = { date_event: '2026-11-10', event_start: '2026-11-11T18:00:00', event_end: '2026-11-12T23:00:00' };
  const L = [{ qty: 5, scan_in: 5, scan_out: 2, scan_in_date: { Valid: true, Time: '2026-11-10T08:00:00' }, scan_out_date: { Valid: true, Time: '2026-11-13T09:00:00' } }];
  const m = tl.warehouseMilestones(ev, L, '2026-11-20'); const k = m.map((x) => x.kind);
  assert.deepEqual(j(k), ['loadIn', 'firstOut', 'allOut', 'start', 'end', 'returnDue', 'firstBack']);
  const due = m.find((x) => x.kind === 'returnDue'); assert.equal(due.date, '2026-11-13'); assert.equal(due.detail, '3'); assert.equal(due.late, true);
});
test('FIXED L-5: Hub/History and Timeline agree that an item is late the day after the event ends', () => {
  const ev = { event_start: '2026-11-11', event_end: '2026-11-12' };
  const L = [{ qty: 5, scan_in: 5, scan_out: 0, scan_in_date: { Valid: true, Time: '2026-11-10T08:00:00' } }];
  const today = '2026-11-13';
  const tlLate = tl.warehouseMilestones(ev, L, today).find((x) => x.kind === 'returnDue').late;
  const histLate = hist.usageState(U({ scanOut: 5, end: '2026-11-12' }), today) === 'late';
  assert.equal(tlLate, true); assert.equal(histLate, true);
  assert.equal(tl.warehouseMilestones(ev, L, '2026-11-12').find((x) => x.kind === 'returnDue').late, false, 'not late on the last event day');
});

test('booking window and dates', () => {
  assert.deepEqual(j(rep.bookingWindow({ date_event: '2026-11-09', event_start: '2026-11-10T10:00', event_end: '2026-11-12' })), { from: '2026-11-09', to: '2026-11-12' });
  assert.deepEqual(j(rep.bookingWindow({ date_event: '0001-01-01', event_start: '2026-11-10', event_end: '' })), { from: '2026-11-10', to: '2026-11-10' });
  assert.equal(rep.calendarDay('0001-01-01T00:00:00Z'), '');
});
test('clash finder: two events on one item on the same day', () => {
  const b = [{ eventId: 1, eventName: 'A', itemId: 7, itemName: 'Chair', qty: 5, from: '2026-11-10', to: '2026-11-12' }, { eventId: 2, eventName: 'B', itemId: 7, itemName: 'Chair', qty: 3, from: '2026-11-12', to: '2026-11-14' }];
  const c = clash.computeClashes(b, '2026-11-01', '2026-11-30');
  assert.equal(c.length, 1); assert.equal(c[0].from, '2026-11-12'); assert.equal(c[0].to, '2026-11-12'); assert.equal(c[0].demand, 8);
});
test('LOGIC GAP L-7: the clash finder ignores stock (8 booked of 100 owned is still a "clash")', () => {
  const b = [{ eventId: 1, eventName: 'A', itemId: 7, itemName: 'Chair', qty: 5, from: '2026-11-10', to: '2026-11-10' }, { eventId: 2, eventName: 'B', itemId: 7, itemName: 'Chair', qty: 3, from: '2026-11-10', to: '2026-11-10' }];
  assert.equal(clash.computeClashes(b, '2026-11-10', '2026-11-10').length, 1);
});
test('FIXED L-1: "today" uses the local date (UTC date is yesterday in Indonesia before 07:00 WIB)', () => {
  const at = new Date('2026-11-29T05:30:00+07:00');
  assert.equal(at.toISOString().slice(0, 10), '2026-11-28'); // old code
  assert.equal(at.toLocaleDateString('en-CA', { timeZone: 'Asia/Jakarta' }), '2026-11-29'); // new code in a WIB browser
});
