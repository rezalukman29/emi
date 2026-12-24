const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const ts = require('typescript');

function load(file, imports = {}) {
  const code = ts.transpileModule(fs.readFileSync(path.join(__dirname, '../src', file), 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  }).outputText;
  const exports = {};
  vm.runInNewContext(code, { exports, require(name) {
    assert.ok(name in imports, `Unexpected import: ${name}`);
    return imports[name];
  } });
  return exports;
}
const adapter = load('lib/checklistSettingsApi.ts');
const plain = value => JSON.parse(JSON.stringify(value));
function settings() {
  return {
    photos_enabled: false, max_photos_per_task: 5, allow_gallery_upload: false,
    notes_enabled: false, require_note_for_exception: false, not_applicable_enabled: false,
    issues_enabled: false, sign_off_enabled: false, sign_off_signer: 'both', require_signature: false,
    lock_after_sign_off: false, notify_admins_enabled: false, notify_admins_when: 'required',
    due_dates_enabled: false, assignees_enabled: false, allow_extra_tasks: false, delete_permission: 'nobody',
  };
}

test('all false flags survive GET mapping and a full flat PUT, including hidden child choices', () => {
  const dto = settings();
  const model = adapter.checklistSettingsFromApi(dto);
  assert.equal(model.photos.allowGallery, false); // Camera only checkbox is !allowGallery.
  assert.equal(model.signOff.signer, 'both');
  assert.equal(model.notifyAdmins.when, 'required');
  assert.equal(model.deleteTasks, 'nobody');
  assert.deepEqual(plain(adapter.checklistSettingsToApi(model)), dto);
  assert.equal(Object.keys(adapter.checklistSettingsToApi(model)).length, 17);
});

test('all signer, notification and delete choices round-trip without changing their wire enums', () => {
  for (const sign_off_signer of ['supervisor', 'client', 'both']) {
    for (const notify_admins_when of ['all', 'required']) {
      for (const delete_permission of ['everyone', 'admin', 'nobody']) {
        const dto = { ...settings(), sign_off_signer, notify_admins_when, delete_permission };
        assert.deepEqual(plain(adapter.checklistSettingsToApi(adapter.checklistSettingsFromApi(dto))), dto);
      }
    }
  }
});

test('malformed settings are rejected rather than enabling features through local defaults', () => {
  for (const invalid of [undefined, {}, { ...settings(), photos_enabled: 'false' },
    { ...settings(), allow_extra_tasks: null }, { ...settings(), sign_off_signer: 'ADMIN' },
    { ...settings(), notify_admins_when: 'every' }, { ...settings(), delete_permission: 'all' },
    ...[0, 21, 1.5, '5'].map(max_photos_per_task => ({ ...settings(), max_photos_per_task }))]) {
    assert.throws(() => adapter.checklistSettingsFromApi(invalid), /invalidResponse/);
  }
});

function hooks(ax, userId = 160) {
  const imports = {
    'react-query': { useQuery: (key, fn, options) => ({ key, fn, options }) },
    '../../service/axios': { __esModule: true, default: ax },
    '../../lib/tenantUser': { currentUserId: () => userId },
    '../../lib/checklistSettingsApi': adapter,
  };
  const get = load('hooks/api/useGetChecklistSettings.ts', imports);
  return { get, imports };
}

test('GET unwraps the documented envelope without needing admin recipients or saved metadata', async () => {
  const response = { success: true, message: 'checklist settings', data: { settings: settings(), updated_at: null, updated_by: null } };
  const { get } = hooks({ get: async url => {
    assert.equal(url, '/v1/event-checklist-settings');
    return { data: response };
  } });
  assert.equal(await get.getChecklistSettings(), response);
  assert.deepEqual(plain(get.default().key), ['useGetChecklistSettings', 160]);
  assert.equal(hooks({}, null).get.default().options.enabled, false);
  assert.equal(get.default({ options: { enabled: false } }).options.enabled, false);
  assert.notDeepEqual(plain(get.default().key), plain(hooks({}, 171).get.default().key));
});

test('PUT caches the canonical response and refetches the same user-scoped settings query', async () => {
  const response = { success: true, message: 'updated', data: { settings: { ...settings(), photos_enabled: true } } };
  const calls = [];
  const { get, imports } = hooks({ put: async (url, body) => {
    assert.equal(url, '/v1/event-checklist-settings');
    assert.deepEqual(body, settings());
    return { data: response };
  } });
  imports['react-query'] = {
    useMutation: (fn, options) => ({ fn, options }),
    useQueryClient: () => ({
      setQueryData: (key, value) => calls.push(['set', plain(key), value]),
      invalidateQueries: async (key, options) => calls.push(['refetch', plain(key), plain(options)]),
    }),
  };
  imports['./useGetChecklistSettings'] = get;
  const put = load('hooks/api/useUpdateChecklistSettings.ts', imports).default();
  const result = await put.fn(settings());
  await put.options.onSuccess(result);
  assert.equal(calls[0][2], response);
  assert.deepEqual(calls[1], ['refetch', ['useGetChecklistSettings', 160], { exact: true }]);
});

test('HTTP and application-level failures reject without treating them as saved settings', async () => {
  const failure = { success: false, message: 'Forbidden' };
  const { get, imports } = hooks({
    get: async () => ({ data: failure }),
    put: async () => ({ data: failure }),
  });
  await assert.rejects(get.getChecklistSettings(), /Forbidden/);
  imports['./useGetChecklistSettings'] = get;
  const put = load('hooks/api/useUpdateChecklistSettings.ts', imports);
  await assert.rejects(put.updateChecklistSettings(settings()), /Forbidden/);
  const error = new Error('validation failed');
  const network = hooks({ get: async () => { throw error; } });
  await assert.rejects(network.get.getChecklistSettings(), e => e === error);
});
