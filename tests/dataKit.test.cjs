const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const ts = require('typescript');

const source = fs.readFileSync(path.join(__dirname, '../src/lib/dataKit.ts'), 'utf8');
const lib = {};
const j = (x) => JSON.parse(JSON.stringify(x));
vm.runInNewContext(ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText, { exports: lib, Date, Number, String, JSON, Object, Array, Map });

test('parseCsv: comma, quotes, escaped quotes, newline inside quotes, CRLF, BOM', () => {
  const g = lib.parseCsv('﻿Name,Note\r\n"Chair, gold","He said ""hi"""\r\n"Line1\nLine2",x\r\n');
  assert.deepEqual(j(g), [['Name', 'Note'], ['Chair, gold', 'He said "hi"'], ['Line1\nLine2', 'x']]);
});
test('parseCsv: Indonesian Excel semicolon and tab files', () => {
  assert.deepEqual(j(lib.parseCsv('Nama;Harga\nKursi;1.500,50')), [['Nama', 'Harga'], ['Kursi', '1.500,50']]);
  assert.deepEqual(j(lib.parseCsv('a\tb\n1\t2')), [['a', 'b'], ['1', '2']]);
});
test('parseCsv: blank lines and trailing separators', () => {
  assert.deepEqual(j(lib.parseCsv('a,b\n\n1,\n,,\n')), [['a', 'b'], ['1', '']]);
});
test('toCsv round-trips tricky values (comma, quote, newline, semicolon, unicode, null)', () => {
  const rows = [{ a: 'x, "y"', b: 'l1\nl2' }, { a: 'Ñandú ☕ 漢字', b: null }, { a: 'semi;colon', b: 0 }];
  const cols = [{ key: 'a', label: 'A', value: (r) => r.a }, { key: 'b', label: 'B', value: (r) => r.b }];
  const back = lib.parseCsv(lib.toCsv(rows, cols));
  assert.deepEqual(j(back), [['A', 'B'], ['x, "y"', 'l1\nl2'], ['Ñandú ☕ 漢字', ''], ['semi;colon', '0']]);
});
test('sortRows: numbers numeric, codes with leading zero as text, empty last both ways', () => {
  const rows = [{ v: '10' }, { v: '9' }, { v: '' }, { v: null }, { v: '2' }];
  assert.deepEqual(j(lib.sortRows(rows, (r) => r.v, 'asc').map((r) => r.v)), ['2', '9', '10', '', null]);
  assert.deepEqual(j(lib.sortRows(rows, (r) => r.v, 'desc').slice(0, 3).map((r) => r.v)), ['10', '9', '2']);
  const codes = [{ c: '010' }, { c: '002' }, { c: 'A1' }];
  assert.deepEqual(j(lib.sortRows(codes, (r) => r.c, 'asc').map((r) => r.c)), ['002', '010', 'A1']);
  assert.equal(lib.sortRows(rows, undefined, 'asc'), rows);
});
test('matchesSearch: case-insensitive, nested name, whitespace needle', () => {
  const cols = lib.autoColumns([{ nama: 'Kursi Tiffany', gudang: { nama: 'Bali' } }]);
  assert.ok(lib.matchesSearch({ nama: 'Kursi Tiffany', gudang: { nama: 'Bali' } }, 'bali', cols));
  assert.ok(lib.matchesSearch({ nama: 'x' }, '   ', cols));
  assert.ok(!lib.matchesSearch({ nama: 'x', gudang: { nama: 'Jkt' } }, 'bali', cols));
});
test('autoColumns hides secrets, puts ids last, uses labels', () => {
  const cols = lib.autoColumns([{ id: 1, password: 'p', user_token: 't', nama: 'A', gudang_id: 3, stok: 5, tags: [1, 2] }]);
  assert.deepEqual(j(cols.map((c) => c.key)), ['nama', 'stok', 'id', 'gudang_id']);
  assert.equal(cols[0].label, 'Name');
});
test('formatValue: null-wrapped Go values, booleans, zero dates', () => {
  assert.equal(lib.formatValue({ Valid: false, Time: '2026-01-01' }), '');
  assert.equal(lib.formatValue(true), '✓');
  assert.equal(lib.formatValue('0001-01-01T00:00:00Z'), '0001-01-01T00:00:00Z');
  assert.equal(lib.formatValue(''), '');
});
test('normHeader matches labels loosely', () => {
  assert.equal(lib.normHeader(' Nama Barang* '), lib.normHeader('nama_barang'));
});
test('parseCsv handles 5000 rows quickly', () => {
  const big = 'a,b\n' + Array.from({ length: 5000 }, (_, i) => `"r${i}, x",${i}`).join('\n');
  const t0 = Date.now(); const g = lib.parseCsv(big); assert.equal(g.length, 5001); assert.ok(Date.now() - t0 < 1500);
});
