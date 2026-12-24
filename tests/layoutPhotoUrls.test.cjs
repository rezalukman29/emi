const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const ts = require('typescript');
function load(file) {
  const source = fs.readFileSync(path.join(__dirname, '../src', file), 'utf8');
  const code = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText;
  const exports = {};
  vm.runInNewContext(code, { exports, require: () => ({}) });
  return exports;
}
const { getPhotoUrl, STORAGE_BOOQABLE, STORAGE_DEMOCREATION, noImage } = load('utils/function.ts');
test('layout photos resolve relative paths and legacy storage using the shared getPhotoUrl logic', () => {
  assert.equal(getPhotoUrl('users/7/layout/photo.png'), `${STORAGE_BOOQABLE}users/7/layout/photo.png`);
  assert.equal(getPhotoUrl('uploads/chair.jpg'), `${STORAGE_DEMOCREATION}uploads/chair.jpg`);
  assert.equal(getPhotoUrl('http://66.42.48.163:9000/booqable/users/7/layout/photo.png'), `${STORAGE_BOOQABLE}users/7/layout/photo.png`);
  assert.equal(getPhotoUrl('https://files.example.com/photo.jpg'), 'https://files.example.com/photo.jpg');
  assert.equal(getPhotoUrl(undefined), noImage);
});
test('layout object URLs and inline image previews retain their original source', () => {
  const blob = 'blob:http://localhost:5175/1b8d4a68-1aa2-4bdb-8f24-96969a4ccd34';
  const data = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAAB';
  assert.equal(getPhotoUrl(blob), blob);
  assert.equal(getPhotoUrl(data), data);
});
test('resolving a warehouse photo for display does not rewrite the snapshot sent to BE', () => {
  const api = load('lib/warehouseLayoutApi.ts');
  const raw = 'users/7/layout/photo.png';
  const model = api.layoutFromApi({ warehouse_id: 7, has_layout: true, layout: {
    cols: 48, rows: 30, equipment: 'manual', location_prefix: '', outline: null,
    placements: [], background: { photo_id: 12, file_url: raw, opacity: .4 },
    shapes: [{ id: 'pin1', kind: 'pin', code: 'PIN-1', name: 'Photo', x: 1, y: 1, w: 1, h: 1, levels: 1, capacity: 0, attachments: { photos: [{ photo_id: 11, file_url: raw, caption: 'Photo' }], items: [] } }],
  } });
  assert.equal(getPhotoUrl(model.shapes[0].attach.images[0].url), `${STORAGE_BOOQABLE}${raw}`);
  const payload = api.layoutToApi(model, 3);
  assert.equal(payload.shapes[0].attachments.photos[0].file_url, raw);
  assert.equal(payload.background.file_url, raw);
});
