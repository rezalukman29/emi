const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const ts = require('typescript');
const j = (x) => JSON.parse(JSON.stringify(x));
function load(file) {
  const src = fs.readFileSync(path.join(__dirname, '../src/lib', file), 'utf8');
  const out = ts.transpileModule(src, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText;
  const exp = {}; const store = {};
  vm.runInNewContext(out, { exports: exp, require: () => ({ useSyncExternalStore: () => [] }), window: { addEventListener() {} }, localStorage: { getItem: (k) => store[k] ?? null, setItem: (k, v) => { store[k] = v; } }, Date, Math, JSON, Number, String, Object, Array, Map, Set });
  return exp;
}
const P = load('eventParties.ts');
const H = load('layoutHistory.ts');

test('parties: phone → WhatsApp link (Indonesian numbers)', () => {
  assert.equal(P.waLink('0812-3456-789'), 'https://wa.me/628123456789');
  assert.equal(P.waLink('+62 812 3456 789'), 'https://wa.me/628123456789');
  assert.equal(P.waLink('123'), '');
});
test('parties: e-mail check allows empty', () => {
  assert.equal(P.validEmail(''), true); assert.equal(P.validEmail('a@b.co'), true); assert.equal(P.validEmail('a@b'), false);
});
test('parties: grouped in role order, main contact first; key roles missing', () => {
  const mk = (name, role, main = false) => ({ id: name, eventId: 1, name, role, roleNote: '', company: '', phone: '', email: '', note: '', main, createdAt: '', updatedAt: '' });
  const g = P.groupParties([mk('Zed', 'vendor'), mk('Budi', 'client'), mk('Ani', 'vendor', true)]);
  assert.deepEqual(j(g.map((x) => [x.role, x.people.map((p) => p.name)])), [['client', ['Budi']], ['vendor', ['Ani', 'Zed']]]);
  assert.deepEqual(j(P.missingKeyRoles([mk('Budi', 'client')])), ['planner', 'venue']);
});
test('layout history: describes added / removed / moved / edited / space changes', () => {
  const sh = (id, o = {}) => ({ id, name: id, kind: 'table', x: 1, y: 1, w: 2, h: 2, ...o });
  const plan = (shapes, spaces = [{ id: 's1', name: 'Ballroom' }]) => ({ spaces: spaces.map((s, i) => ({ ...s, layout: { cols: 20, rows: 10, shapes: i === 0 ? shapes : [], assign: {} } })), updatedAt: '' });
  const a = plan([sh('T1')]);
  assert.equal(H.diffPlan(a, plan([sh('T1'), sh('T2')])).kind, 'added');
  assert.equal(H.diffPlan(a, plan([])).kind, 'removed');
  const moved = { ...a, spaces: [{ ...a.spaces[0], layout: { ...a.spaces[0].layout, shapes: [{ ...a.spaces[0].layout.shapes[0], x: 5 }] } }] };
  assert.equal(H.diffPlan(a, moved).kind, 'moved');
  const edited = { ...a, spaces: [{ ...a.spaces[0], layout: { ...a.spaces[0].layout, shapes: [{ ...a.spaces[0].layout.shapes[0], w: 3 }] } }] };
  assert.equal(H.diffPlan(a, edited).kind, 'edited');
  assert.equal(H.diffPlan(a, { ...a, spaces: [...a.spaces, { id: 's2', name: 'Foyer', layout: a.spaces[0].layout }] }).kind, 'spaceAdded');
  assert.equal(H.diffPlan(a, { ...a, spaces: [{ ...a.spaces[0], name: 'Hall' }] }).kind, 'spaceRenamed');
  const label = H.describePlanChange(a, plan([sh('T1'), sh('T2')]), (k, o) => `${k}:${o.name}`);
  assert.equal(label, 'layoutHistory.added:T2');
});
