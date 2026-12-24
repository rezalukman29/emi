const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const ts = require('typescript');
function load(file) {
  const source = fs.readFileSync(path.join(__dirname, '../src/lib', file), 'utf8');
  const code = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText;
  const exports = {};
  vm.runInNewContext(code, { exports, require() { throw new Error('Unexpected runtime import'); }, Set, Map, Error });
  return exports;
}
const { layoutFromApi, layoutToApi, layoutPhotoIds } = load('eventLayoutApi.ts');
const { normalizeAttach, setCaption } = load('layoutAttachments.ts');
const json = value => JSON.parse(JSON.stringify(value));
function response() {
  return { event_id: 73, version: 4, updated_at: '2026-12-07T10:00:00+07:00', spaces: [{
    id: 'ceremony', name: 'Ceremony', width: 24, depth: 18, outline: [[0, 0], [24, 0], [24, 18]],
    background: { photo_id: 201, url: 'https://example.com/venue.png', opacity: 0.4 },
    area_assignments: [{ event_item_id: 597, shape_id: 'chair-1' }],
    shapes: [{ id: 'chair-1', kind: 'table', code: 'C1', name: 'Chair 1', x: 4.5, y: 6.75, width: 0.8, depth: 0.8,
      rotation: -50, form: 'ellipse', seats: 1, locked: false, note: 'Front row',
      photos: [{ id: 202, url: 'https://example.com/front.png', caption: 'Front' }, { id: 203, url: 'https://example.com/back.png', caption: 'Back' }],
      items: [{ event_item_id: 597, qty: 1, name: 'Velvet Chair', unit: 'pcs', photo_url: 'https://example.com/chair.png', available: true }]
    }]
  }] };
}
test('backend plan maps geometry, assignment IDs, multiple photos and item details to the editor', () => {
  const plan = layoutFromApi(response());
  const space = plan.spaces[0];
  assert.equal(space.layout.cols, 24);
  assert.equal(space.layout.rows, 18);
  assert.equal(space.layout.shapes[0].rot, -50);
  assert.equal(space.layout.assign[597], 'chair-1');
  assert.equal(space.layout.shapes[0].attach.items[0].key, 'ev:597');
  assert.equal(space.layout.shapes[0].attach.items[0].unit, 'pcs');
  assert.deepEqual([...layoutPhotoIds(plan)].sort(), [201, 202, 203]);
});
test('save sends all spaces with event row IDs and photo IDs; omits server-provided display fields', () => {
  const plan = layoutFromApi(response());
  plan.spaces.push({ id: 'foyer', name: 'Foyer', layout: { warehouseId: 73, cols: 10, rows: 8, assign: {}, shapes: [], updatedAt: '' } });
  const spaces = layoutToApi(plan);
  assert.equal(spaces.length, 2);
  assert.deepEqual(json(spaces[0].shapes[0].items), [{ event_item_id: 597, qty: 1 }]);
  assert.deepEqual(json(spaces[0].shapes[0].photos), response().spaces[0].shapes[0].photos);
  assert.deepEqual(json(spaces[0].area_assignments), response().spaces[0].area_assignments);
  assert.equal(spaces[0].background.photo_id, 201);
  assert.equal(spaces[1].background, null);
});
test('attachment editing preserves remote URLs without requiring browser photo storage', () => {
  const attachment = layoutFromApi(response()).spaces[0].layout.shapes[0].attach;
  const updated = setCaption(normalizeAttach(attachment), '202', 'Updated view');
  assert.equal(updated.images[0].url, 'https://example.com/front.png');
  assert.equal(updated.images[0].caption, 'Updated view');
});
test('imported browser photos and inventory IDs cannot be submitted as event attachments', () => {
  const plan = layoutFromApi(response());
  plan.spaces[0].layout.bg = { src: 'data:image/png;base64,123', opacity: 0.4 };
  assert.throws(() => layoutToApi(plan), /remotePhotoRequired/);
  plan.spaces[0].layout.bg = null;
  plan.spaces[0].layout.shapes[0].attach.items[0].key = 'bg:597';
  assert.throws(() => layoutToApi(plan), /invalidEventItem/);
});
test('deleted shapes do not leave dangling area assignments in the replacement payload', () => {
  const plan = layoutFromApi(response());
  plan.spaces[0].layout.shapes = [];
  assert.deepEqual(json(layoutToApi(plan)[0].area_assignments), []);
});
