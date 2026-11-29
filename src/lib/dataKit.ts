// Data kit (owner 2026-11-27: "every module needs export, import, sort, filter, search"). Shared helpers so all list
// pages behave the same: CSV / Excel export of what the user sees, CSV import with preview + validation, client sort,
// text search. No new API: imports call each module's existing "create" endpoint row by row.

export interface DataColumn<T> { key: string; label: string; value: (row: T) => unknown; width?: number }

const cell = (v: unknown) => {
  if (v === null || v === undefined) return '';
  if (v instanceof Date) return v.toISOString().slice(0, 10);
  if (typeof v === 'object') return JSON.stringify(v);
  return String(v);
};
const csvEscape = (s: string) => (/[",\n\r;]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s);

export function toCsv<T>(rows: T[], columns: DataColumn<T>[]) {
  const head = columns.map((c) => csvEscape(c.label)).join(',');
  const body = rows.map((r) => columns.map((c) => csvEscape(cell(c.value(r)))).join(','));
  return [head, ...body].join('\r\n');
}

function download(content: BlobPart, name: string, type: string) {
  const blob = new Blob([content], { type });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 1500);
}
const stamp = () => new Date().toLocaleDateString('en-CA');
const safe = (s: string) => s.replace(/[^\w-]+/g, '-').replace(/-+/g, '-').replace(/^-|-$/g, '').toLowerCase() || 'export';

/** CSV with a UTF-8 BOM so Excel shows Indonesian characters correctly. */
export function exportCsv<T>(rows: T[], columns: DataColumn<T>[], name: string) {
  download(`\uFEFF${toCsv(rows, columns)}`, `${safe(name)}-${stamp()}.csv`, 'text/csv;charset=utf-8');
}
/** Excel file (an HTML table Excel opens natively; keeps text like leading zeros in codes). */
export function exportExcel<T>(rows: T[], columns: DataColumn<T>[], name: string) {
  const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const html = `<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:x="urn:schemas-microsoft-com:office:excel"><head><meta charset="utf-8"></head><body><table border="1"><thead><tr>${columns.map((c) => `<th>${esc(c.label)}</th>`).join('')}</tr></thead><tbody>${rows.map((r) => `<tr>${columns.map((c) => `<td style="mso-number-format:'\\@'">${esc(cell(c.value(r)))}</td>`).join('')}</tr>`).join('')}</tbody></table></body></html>`;
  download(html, `${safe(name)}-${stamp()}.xls`, 'application/vnd.ms-excel');
}
export function downloadTemplate(headers: string[], example: string[][], name: string) {
  download(`\uFEFF${[headers.map(csvEscape).join(','), ...example.map((r) => r.map(csvEscape).join(','))].join('\r\n')}`, `${safe(name)}-template.csv`, 'text/csv;charset=utf-8');
}

/** Parses CSV / TSV / semicolon files (Excel "Save as CSV" in Indonesian locales uses ';'). Quotes supported. */
export function parseCsv(text: string): string[][] {
  const src = text.replace(/^\uFEFF/, '');
  const firstLine = src.split(/\r?\n/, 1)[0] ?? '';
  const sep = (firstLine.match(/\t/g)?.length ?? 0) > 0 ? '\t' : (firstLine.match(/;/g)?.length ?? 0) > (firstLine.match(/,/g)?.length ?? 0) ? ';' : ',';
  const rows: string[][] = []; let row: string[] = []; let cur = ''; let q = false;
  for (let i = 0; i < src.length; i += 1) {
    const ch = src[i];
    if (q) {
      if (ch === '"' && src[i + 1] === '"') { cur += '"'; i += 1; } else if (ch === '"') q = false; else cur += ch;
    } else if (ch === '"') q = true;
    else if (ch === sep) { row.push(cur); cur = ''; }
    else if (ch === '\n' || ch === '\r') { if (ch === '\r' && src[i + 1] === '\n') i += 1; row.push(cur); rows.push(row); row = []; cur = ''; }
    else cur += ch;
  }
  if (cur !== '' || row.length) { row.push(cur); rows.push(row); }
  return rows.filter((r) => r.some((c) => c.trim() !== ''));
}
export const normHeader = (h: string) => h.trim().toLowerCase().replace(/[^a-z0-9]+/g, '');

// ── sort + search on loaded rows ──
export type SortDir = 'asc' | 'desc';
export function sortRows<T>(rows: T[], get: ((r: T) => unknown) | undefined, dir: SortDir): T[] {
  if (!get) return rows;
  const val = (r: T) => { const v = get(r); if (v === null || v === undefined || v === '') return null; const n = typeof v === 'number' ? v : Number(v); return Number.isFinite(n) && String(v).trim() !== '' && !/^0\d/.test(String(v)) ? n : String(v).toLowerCase(); };
  return [...rows].sort((a, b) => {
    const x = val(a); const y = val(b);
    if (x === null && y === null) return 0; if (x === null) return 1; if (y === null) return -1; // empty last
    const c = typeof x === 'number' && typeof y === 'number' ? x - y : String(x).localeCompare(String(y), undefined, { numeric: true });
    return dir === 'asc' ? c : -c;
  });
}
export function matchesSearch<T>(row: T, needle: string, columns: DataColumn<T>[]) {
  const n = needle.trim().toLowerCase(); if (!n) return true;
  return columns.some((c) => cell(c.value(row)).toLowerCase().includes(n));
}

// ── automatic columns / details from a row object (so every module gets export + detail the same way) ──
const HIDE = /^(password|token|user_token|deleted_at|photo_base64|images?_base64)$/i;
const NICE: Record<string, string> = {
  nama: 'Name', name: 'Name', nama_barang: 'Item', kode: 'Code', code: 'Code', kode_barang: 'Code', lokasi: 'Location', pic: 'PIC',
  stok: 'Stock', stok_gudang: 'Stock in warehouse', stok_barang: 'Total stock', stok_minimum: 'Minimum stock', qty: 'Qty',
  gudang_name: 'Warehouse', nama_kategori: 'Category', nama_satuan: 'Unit', satuan: 'Unit', kategori: 'Category',
  description: 'Description', keterangan: 'Note', notes: 'Notes', created_at: 'Created', updated_at: 'Updated',
  is_out_source: 'Outsource', total_items: 'Item types', item_count: 'Items', email: 'E-mail', fullname: 'Full name',
  user_type: 'Role', phone: 'Phone', address: 'Address', status: 'Status', sub_area_name: 'Sub area', area_name: 'Area',
  event_start: 'Start', event_end: 'End', date_event: 'Load-in', rack: 'Rack', level: 'Level', asile: 'Aisle',
};
export const humanize = (k: string) => NICE[k] ?? k.replace(/_/g, ' ').replace(/\b(id)\b/i, 'ID').replace(/^\w/, (c) => c.toUpperCase());
const isPrim = (v: unknown) => v === null || ['string', 'number', 'boolean'].includes(typeof v);
/** Columns from the union of primitive keys of the rows (first 50), ids last, with readable labels. */
export function autoColumns<T extends Record<string, any>>(rows: T[], labels: Record<string, string> = {}, only?: string[]): DataColumn<T>[] {
  const keys: string[] = [];
  for (const r of rows.slice(0, 50)) for (const [k, v] of Object.entries(r ?? {})) if (!keys.includes(k) && !HIDE.test(k) && (isPrim(v) || (v && typeof v === 'object' && !Array.isArray(v) && ('nama' in v || 'name' in v)))) keys.push(k);
  const list = (only ?? keys).filter((k) => keys.includes(k) || only);
  const ordered = [...list.filter((k) => !/(^id$|_id$)/.test(k)), ...list.filter((k) => /(^id$|_id$)/.test(k))];
  return ordered.map((k) => ({ key: k, label: labels[k] ?? humanize(k), value: (r: T) => { const v = r?.[k]; return v && typeof v === 'object' ? (v.nama ?? v.name ?? '') : v; } }));
}
export function formatValue(v: unknown): string {
  if (v === null || v === undefined || v === '') return '';
  if (typeof v === 'boolean') return v ? '✓' : '—';
  if (typeof v === 'string' && /^\d{4}-\d{2}-\d{2}([ T]\d{2}:\d{2})?/.test(v) && !v.startsWith('0001')) {
    const d = new Date(v.length === 10 ? `${v}T12:00:00` : v.replace(' ', 'T'));
    if (!Number.isNaN(d.getTime())) return d.toLocaleString(undefined, v.length > 10 ? { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' } : { day: 'numeric', month: 'short', year: 'numeric' });
  }
  if (typeof v === 'object') { const o = v as Record<string, unknown>; if ('Valid' in o) return o.Valid ? formatValue(o.Time ?? o.Int64 ?? o.String) : ''; return String(o.nama ?? o.name ?? JSON.stringify(v).slice(0, 120)); }
  return typeof v === 'number' ? v.toLocaleString() : String(v);
}
