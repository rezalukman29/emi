import { useEffect, useRef, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'react-toastify';
import Modal from '../Modal';
import { downloadTemplate, exportCsv, exportExcel, normHeader, parseCsv, type DataColumn } from '../../lib/dataKit';
import '../../dataKit.css';

// Export / Import buttons shared by every list module (owner 2026-11-27).
// Export = the rows the user is looking at (after search / filter / sort), as CSV or Excel.
// Import = CSV/Excel-CSV → preview with checks per row → create rows one by one through the module's existing API
// → result with a file of the failed rows. Nothing is written until the user confirms.

export interface ImportField { key: string; label: string; required?: boolean; aliases?: string[]; example?: string }
export interface ImportSpec {
  fields: ImportField[];
  /** extra checks per row; return an error text or '' */
  validate?: (row: Record<string, string>, all: Array<Record<string, string>>) => string;
  /** create one row; throw / return false on failure */
  create: (row: Record<string, string>) => Promise<unknown>;
  onDone?: () => void;
  note?: string;
}

function ImportDialog({ spec, name, onClose }: { spec: ImportSpec; name: string; onClose: () => void }) {
  const { t } = useTranslation();
  const [rows, setRows] = useState<Array<Record<string, string>>>([]);
  const [unknown, setUnknown] = useState<string[]>([]);
  const [paste, setPaste] = useState('');
  const [phase, setPhase] = useState<'pick' | 'preview' | 'running' | 'done'>('pick');
  const [progress, setProgress] = useState(0);
  const [failed, setFailed] = useState<Array<{ row: Record<string, string>; error: string }>>([]);
  const [created, setCreated] = useState(0);
  const [skipped, setSkipped] = useState(0);
  const cancel = useRef(false);

  const load = (text: string) => {
    const grid = parseCsv(text);
    if (grid.length < 2) { toast.error(t('dataKit.import.emptyFile')); return; }
    const heads = grid[0].map(normHeader);
    const map = new Map<number, string>(); const unk: string[] = [];
    heads.forEach((h, i) => {
      const f = spec.fields.find((x) => normHeader(x.key) === h || normHeader(x.label) === h || (x.aliases ?? []).some((a) => normHeader(a) === h));
      if (f) map.set(i, f.key); else if (grid[0][i]?.trim()) unk.push(grid[0][i].trim());
    });
    const data = grid.slice(1).map((r) => { const o: Record<string, string> = {}; map.forEach((k, i) => { o[k] = (r[i] ?? '').trim(); }); return o; });
    setRows(data); setUnknown(unk); setPhase('preview');
  };
  const errors = rows.map((r) => {
    const miss = spec.fields.filter((f) => f.required && !r[f.key]).map((f) => f.label);
    if (miss.length) return t('dataKit.import.missing', { fields: miss.join(', ') });
    return spec.validate?.(r, rows) ?? '';
  });
  const okRows = rows.filter((_, i) => !errors[i]);

  const run = async () => {
    setPhase('running'); cancel.current = false; const fails: typeof failed = []; let okN = 0;
    for (let i = 0; i < okRows.length; i += 1) {
      if (cancel.current) break;
      try { const res = await spec.create(okRows[i]); if (res === false || (res as { success?: boolean })?.success === false) throw new Error((res as { message?: string })?.message || 'failed'); okN += 1; }
      catch (e) { fails.push({ row: okRows[i], error: (e as { response?: { data?: { message?: string } } })?.response?.data?.message ?? (e as Error).message ?? 'failed' }); }
      setProgress(i + 1);
    }
    setSkipped(cancel.current ? okRows.length - okN - fails.length : 0);
    rows.forEach((r, i) => { if (errors[i]) fails.push({ row: r, error: errors[i] }); });
    setCreated(okN); setFailed(fails); setPhase('done'); spec.onDone?.();
  };

  return (
    <Modal open onClose={() => { cancel.current = true; onClose(); }} title={t('dataKit.import.title', { name })} footer={<>
      {phase === 'pick' && <button type="button" className="btn btn-ghost" onClick={() => downloadTemplate(spec.fields.map((f) => f.label), [spec.fields.map((f) => f.example ?? '')], name)}>{t('dataKit.import.template')}</button>}
      {phase === 'preview' && <><button type="button" className="btn btn-ghost" onClick={() => { setRows([]); setPhase('pick'); }}>{t('dataKit.import.back')}</button>
        <button type="button" className="btn btn-primary" disabled={!okRows.length} onClick={() => void run()}>{t('dataKit.import.run', { count: okRows.length })}</button></>}
      {phase === 'running' && <button type="button" className="btn btn-ghost" onClick={() => { cancel.current = true; }}>{t('dataKit.import.stop')}</button>}
      {phase === 'done' && <>{failed.length > 0 && <button type="button" className="btn btn-ghost" onClick={() => exportCsv(failed, [...spec.fields.map((f) => ({ key: f.key, label: f.label, value: (x: { row: Record<string, string> }) => x.row[f.key] })), { key: 'error', label: t('dataKit.import.error'), value: (x: { error: string }) => x.error }], `${name}-failed`)}>{t('dataKit.import.downloadFailed')}</button>}
        <button type="button" className="btn btn-primary" onClick={onClose}>{t('dataKit.import.close')}</button></>}
    </>}>
      <div className="dk-import">
        {phase === 'pick' && (
          <>
            <p className="dk-hint">{t('dataKit.import.hint')}</p>
            <div className="dk-fields">{spec.fields.map((f) => <span key={f.key} className={f.required ? 'req' : ''}>{f.label}{f.required ? ' *' : ''}</span>)}</div>
            {spec.note && <p className="dk-note">{spec.note}</p>}
            <label className="dk-drop">
              <input type="file" accept=".csv,text/csv,.txt,text/tab-separated-values" onChange={(e) => { const f = e.target.files?.[0]; if (f) void f.text().then(load); e.target.value = ''; }} />
              <b>{t('dataKit.import.choose')}</b><span>{t('dataKit.import.chooseHint')}</span>
            </label>
            <details><summary>{t('dataKit.import.pasteTitle')}</summary>
              <textarea rows={5} value={paste} placeholder={spec.fields.map((f) => f.label).join(',')} onChange={(e) => setPaste(e.target.value)} />
              <button type="button" className="btn btn-ghost" disabled={!paste.trim()} onClick={() => load(paste)}>{t('dataKit.import.usePaste')}</button>
            </details>
          </>
        )}
        {phase === 'preview' && (
          <>
            <p className="dk-hint">{t('dataKit.import.previewSummary', { total: rows.length, ok: okRows.length, bad: rows.length - okRows.length })}</p>
            {unknown.length > 0 && <p className="dk-note">{t('dataKit.import.ignored', { cols: unknown.join(', ') })}</p>}
            <div className="dk-preview"><table><thead><tr><th>#</th>{spec.fields.map((f) => <th key={f.key}>{f.label}</th>)}<th>{t('dataKit.import.check')}</th></tr></thead>
              <tbody>{rows.slice(0, 200).map((r, i) => <tr key={i} className={errors[i] ? 'bad' : ''}><td>{i + 2}</td>{spec.fields.map((f) => <td key={f.key}>{r[f.key] || <span className="dk-empty">—</span>}</td>)}<td>{errors[i] || '✓'}</td></tr>)}</tbody></table></div>
            {rows.length > 200 && <p className="dk-hint">{t('dataKit.import.more', { count: rows.length - 200 })}</p>}
          </>
        )}
        {phase === 'running' && (
          <div className="dk-running"><b>{t('dataKit.import.running', { done: progress, total: okRows.length })}</b><div className="dk-bar"><i style={{ width: `${okRows.length ? (progress / okRows.length) * 100 : 0}%` }} /></div></div>
        )}
        {phase === 'done' && (
          <div className="dk-result">
            <div className="ok"><b>{created}</b><span>{t('dataKit.import.created')}</span></div>
            <div className={failed.length ? 'bad' : ''}><b>{failed.length}</b><span>{t('dataKit.import.notCreated')}</span></div>
            {skipped > 0 && <div className="bad"><b>{skipped}</b><span>{t('dataKit.import.notTried')}</span></div>}
            {failed.length > 0 && <ul>{failed.slice(0, 8).map((f, i) => <li key={i}><b>{spec.fields.map((x) => f.row[x.key]).filter(Boolean).slice(0, 2).join(' · ') || '—'}</b> — {f.error}</li>)}</ul>}
          </div>
        )}
      </div>
    </Modal>
  );
}

export default function DataToolbar<T>({ rows, columns, name, importSpec, extra, total, sort }: {
  rows: T[]; columns: DataColumn<T>[]; name: string; importSpec?: ImportSpec; extra?: ReactNode;
  /** for tables without clickable sortable headers: a "Sort by" picker (use with useClientSort) */
  sort?: { key: string | null; asc: boolean; onSort: (key: string) => void; onClear?: () => void };
  /** when the page only holds part of the list (server paging) */
  total?: number;
}) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const [importing, setImporting] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => { if (!ref.current?.contains(e.target as Node)) setOpen(false); };
    window.addEventListener('mousedown', close);
    return () => window.removeEventListener('mousedown', close);
  }, [open]);
  const partial = total !== undefined && total > rows.length;
  return (
    <div className="dk-bar-wrap" ref={ref}>
      {extra}
      {sort && (
        <div className="dk-sort">
          <select aria-label={t('dataKit.sort.label')} value={sort.key ?? ''} onChange={(e) => { if (e.target.value) sort.onSort(e.target.value); }}>
            <option value="">{t('dataKit.sort.label')}</option>
            {columns.map((c) => <option key={c.key} value={c.key}>{c.label}</option>)}
          </select>
          {sort.key && <button type="button" className="dk-btn dk-dir" onClick={() => sort.onSort(sort.key!)} title={t('dataKit.sort.toggle')} aria-label={t('dataKit.sort.toggle')}>{sort.asc ? '↑' : '↓'}</button>}
        </div>
      )}
      {importSpec && <button type="button" className="dk-btn" onClick={() => setImporting(true)} title={t('dataKit.import.btnTitle')}>
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 15V3 M7 8l5-5 5 5 M4 15v4a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-4" /></svg>{t('dataKit.import.btn')}</button>}
      <div className="dk-menu">
        <button type="button" className="dk-btn" aria-haspopup="menu" aria-expanded={open} onClick={() => setOpen((o) => !o)} disabled={!rows.length}>
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3v12 M7 10l5 5 5-5 M4 15v4a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-4" /></svg>{t('dataKit.export.btn')}
        </button>
        {open && (
          <div className="dk-pop" role="menu">
            <span className="dk-pop-head">{partial ? t('dataKit.export.partial', { count: rows.length, total }) : t('dataKit.export.rows', { count: rows.length })}</span>
            <button type="button" role="menuitem" onClick={() => { exportExcel(rows, columns, name); setOpen(false); }}>{t('dataKit.export.excel')}</button>
            <button type="button" role="menuitem" onClick={() => { exportCsv(rows, columns, name); setOpen(false); }}>{t('dataKit.export.csv')}</button>
          </div>
        )}
      </div>
      {importing && importSpec && <ImportDialog spec={importSpec} name={name} onClose={() => setImporting(false)} />}
    </div>
  );
}
