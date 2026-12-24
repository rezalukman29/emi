const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const ts = require('typescript');
const json = (value) => JSON.parse(JSON.stringify(value));
function load(file, mocks = {}) {
  const filename = path.join(__dirname, '../src', file);
  const code = ts.transpileModule(fs.readFileSync(filename, 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText;
  const exports = {};
  vm.runInNewContext(code, { exports, require: (name) => {
    if (name in mocks) return mocks[name];
    if (name.startsWith('.')) return load(path.relative(path.join(__dirname, '../src'), path.resolve(path.dirname(filename), name)) + '.ts', mocks);
    return {};
  }, FormData, Blob, Set, Map, Object, Number, String, Error });
  return exports;
}
const api = load('lib/warehouseLayoutApi.ts');
const detail = {
  warehouse_id: 7, version: 9, has_layout: true,
  layout: { schema_version: 1, cols: 48, rows: 30, equipment: 'reach', location_prefix: 'BALI', outline: [[0, 0], [48, 0], [48, 30]],
    shapes: [{ id: 'rack1', kind: 'rack', code: 'A01', name: 'Rack A', x: 2, y: 3, w: 6, h: 1, levels: 4, bays: 6, capacity: 50, rot: 90, locked: true, round: [1, 2, 3, 4],
      attachments: { photos: [{ photo_id: 100, file_url: 'https://files.test/a.jpg', caption: 'Front view' }], items: [{ barang_gudang_id: 101, name: 'Chair', qty: 3, unit: 'pcs' }] } }],
    placements: [{ barang_gudang_id: 101, shape_id: 'rack1', bay: 3, level: 2 }], background: { photo_id: 200, file_url: 'https://files.test/floor.png', opacity: .4 }, updated_at: '2026-12-23' },
};
test('layout adapter preserves geometry, version, slot IDs, attachments and background across a server round trip', () => {
  const model = api.layoutFromApi(detail);
  assert.equal(model.assign[101], 'rack1@3.2');
  assert.equal(model.shapes[0].attach.images[0].photoId, 100);
  assert.equal(model.bg.photoId, 200);
  const body = json(api.layoutToApi(model, detail.version));
  assert.equal(body.version, 9);
  assert.equal(body.schema_version, 1);
  assert.deepEqual(body.placements, detail.layout.placements);
  assert.deepEqual(body.shapes[0].attachments.photos, detail.layout.shapes[0].attachments.photos);
  assert.deepEqual(body.shapes[0].attachments.items, [{ barang_gudang_id: 101, qty: 3 }]);
  assert.equal(body.background.photo_id, 200);
  assert.equal(body.shapes[0].rot, 90);
  assert.deepEqual(body.shapes[0].round, [1, 2, 3, 4]);
  assert.equal(body.shapes[0].roundCorners, undefined);
  assert.equal(body.location_prefix, 'BALI');
  assert.equal(body.shapes[0].attach, undefined);
  assert.equal(body.assign, undefined);
  assert.equal(api.layoutFromApi({ has_layout: false, layout: null }), null);
});
test('browser-only images and event-item references cannot be silently persisted as warehouse data', () => {
  const model = api.layoutFromApi(detail);
  model.shapes[0].attach.images = [{ id: 'img-local' }];
  assert.throws(() => api.layoutToApi(model, 9), /Upload local photos/);
  model.shapes[0].attach.images = [];
  model.shapes[0].attach.items[0].key = 'ev:101';
  assert.throws(() => api.layoutToApi(model, 9), /Invalid warehouse item/);
});
test('geometry import cannot bring stock references or photo IDs from another warehouse', () => {
  const model = api.geometryOnly(api.layoutFromApi(detail));
  assert.deepEqual(json(model.assign), {});
  assert.equal(model.bg, null);
  assert.equal(model.shapes[0].attach, undefined);
  assert.equal(model.shapes[0].code, 'A01');
  assert.deepEqual([...api.layoutPhotoIds(api.layoutFromApi(detail))], [200, 100]);
});
test('manual unassignment does not reappear through catalogue rack fallback; inherited slots retain bay + level', () => {
  const row = { barang_gudang_id: 101, barang_id: 12, name: 'Chair', stock: 4, minimum_stock: 2, placement: { shape_code: 'A01', bay: 3, level: 2 } };
  assert.equal(api.stockFromApi(row, new Set([101])).rack, undefined);
  assert.equal(api.stockFromApi(row).rack, 'A01-03-2');
  assert.equal(api.stockFromApi({ ...row, stock: 0 }).level, 'critical');
});
test('all catalogue/list pages are fetched and failed later pages reject instead of exposing partial inventory', async () => {
  const calls = [];
  const ax = { get: async (url, { params }) => { calls.push({ url, ...params }); return { data: { success: true, data: { data: [{ id: params.page }], total_pages: 3 } } }; } };
  const mocks = { '../../service/axios': { __esModule: true, default: ax } };
  const items = load('hooks/api/useGetWarehouseLayoutItems.ts', mocks);
  const list = load('hooks/api/useGetWarehouseLayouts.ts', mocks);
  assert.equal((await items.getWarehouseLayoutItems(7)).data.data.length, 3);
  assert.equal((await list.getWarehouseLayouts()).data.data.length, 3);
  assert.deepEqual(calls.map((c) => c.limit), [100, 100, 100, 100, 100, 100]);
  ax.get = async (_url, { params }) => { if (params.page === 2) throw new Error('Offline'); return { data: { success: true, data: { data: [], total_pages: 3 } } }; };
  await assert.rejects(() => items.getWarehouseLayoutItems(7), /Offline/);
});
test('PUT and DELETE send warehouse-scoped snapshots and latest revision; success:false rejects', async () => {
  const calls = [];
  const ax = { put: async (...args) => { calls.push(args); return { data: { success: true, data: detail } }; }, delete: async (...args) => { calls.push(args); return { data: { success: false, message: 'Conflict' } }; } };
  const mocks = { '../../service/axios': { __esModule: true, default: ax } };
  const put = load('hooks/api/usePutWarehouseLayout.ts', mocks);
  const del = load('hooks/api/useDeleteWarehouseLayout.ts', mocks);
  const payload = api.layoutToApi(api.layoutFromApi(detail), 9);
  await put.putWarehouseLayout({ warehouseId: 7, payload });
  assert.equal(calls[0][0], '/v1/gudang/7/layout');
  assert.equal(calls[0][1].version, 9);
  await assert.rejects(() => del.deleteWarehouseLayout({ warehouseId: 7, version: 9 }), /Conflict/);
  assert.deepEqual(json(calls[1]), ['/v1/gudang/7/layout', { data: { version: 9 } }]);
});
test('Project Finance list and CSV use server-side filters/sort and never paginate the export', async () => {
  const calls = [];
  const ax = { get: async (...args) => { calls.push(args); return { data: args[0].endsWith('export') ? new Blob(['csv'], { type: 'text/csv' }) : { success: true, data: {} } }; } };
  const mocks = { '../../service/axios': { __esModule: true, default: ax } };
  const list = load('hooks/api/useGetProjectFinance.ts', mocks);
  const exp = load('hooks/api/useGetProjectFinanceExport.ts', mocks);
  const filters = { filter: 'OVERDUE', search: 'Client', sort_by: 'margin', sort: 'ASC' };
  await list.getProjectFinance({ ...filters, page: 2, limit: 20 });
  const csv = await exp.getProjectFinanceExport(filters);
  assert.equal(calls[0][1].params.page, 2);
  assert.deepEqual(json(calls[1][1]), { params: filters, responseType: 'blob' });
  assert.equal(csv.type, 'text/csv');
});
test('photo upload sends multipart with purpose and rejects invalid type/oversized files before any request', async () => {
  let body;
  const ax = { post: async (_url, data) => { body = data; return { data: { success: true, data: { photo_id: 10 } } }; } };
  const photos = load('hooks/api/usePostWarehouseLayoutPhoto.ts', { '../../service/axios': { __esModule: true, default: ax } });
  await assert.rejects(() => photos.postWarehouseLayoutPhoto({ warehouseId: 7, file: new Blob(['x'], { type: 'image/gif' }), purpose: 'OBJECT' }), /Invalid/);
  await assert.rejects(() => photos.postWarehouseLayoutPhoto({ warehouseId: 7, file: new Blob([new Uint8Array(2 * 1024 * 1024 + 1)], { type: 'image/png' }), purpose: 'OBJECT' }), /Invalid/);
  assert.equal(body, undefined);
  await photos.postWarehouseLayoutPhoto({ warehouseId: 7, file: new Blob(['png'], { type: 'image/png' }), purpose: 'FLOOR_PLAN' });
  assert.ok(body instanceof FormData);
  assert.equal(body.get('purpose'), 'FLOOR_PLAN');
});

test('shared attachment edits preserve existing Event Layout URLs and Warehouse Layout photo IDs', () => {
  const attachments = load('lib/layoutAttachments.ts');
  const before = { images: [{ id: '90', url: 'https://files.test/event.jpg', caption: 'Event' }, { id: 'remote:91', photoId: 91, url: 'https://files.test/warehouse.jpg', caption: 'Warehouse' }] };
  const edited = attachments.setCaption(before, '90', 'Updated event caption');
  assert.equal(edited.images[0].url, before.images[0].url);
  assert.equal(edited.images[0].caption, 'Updated event caption');
  assert.equal(edited.images[1].photoId, 91);
  assert.equal(attachments.removeImage(edited, 'remote:91').images[0].url, before.images[0].url);
});

test('existing Event Finance mutations invalidate the new overview while preserving event cache invalidation', async () => {
  const invalidations = [];
  const client = { invalidateQueries: (key) => invalidations.push(json(key)) };
  const reactQuery = { useQueryClient: () => client, useMutation: (fn, options) => ({ mutateAsync: async (payload) => { const result = await fn(payload); options.onSuccess(); return result; } }) };
  const ax = Object.fromEntries(['post','put','patch','delete'].map((method) => [method, async () => ({ data: { success: true, data: {} } })]));
  const mocks = { 'react-query': reactQuery, '../../service/axios': { __esModule: true, default: ax }, './useGetEventFinance': { eventFinanceKey: (id) => ['useGetEventFinance', id] } };
  const names = ['useUpdateEventFinanceContract','useCreateEventInvoiceSchedule','useCreateEventFinanceCost','useDeleteEventFinanceCost','useCreateEventExtraCharge','useInvoiceEventExtraCharges','useUpdateInvoiceStatus','useCreateInvoicePayment'];
  for (const name of names) await load(`hooks/api/${name}.ts`, mocks).default(7).mutateAsync({ id: 3, amount: 100 });
  assert.equal(invalidations.filter((key) => key[0] === 'useGetProjectFinance').length, 8);
  assert.equal(invalidations.filter((key) => key[0] === 'useGetEventFinance' && key[1] === 7).length, 8);
});
