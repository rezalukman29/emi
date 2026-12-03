import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useQuery } from 'react-query';
import { toast } from 'react-toastify';
import ax from '../service/axios';
import useGetWarehouse from '../hooks/api/useGetWarehouse';
import Drawer from '../components/Drawer';
import { exportCsv } from '../lib/dataKit';
import {
  DEFAULT_SETTINGS, addTags, coverage, dedupeReads, isValidEpc, makeEpc, newReaderId, normEpc, parseReads, removeReader, removeTags,
  resolveReads, saveSettings, upsertReader, useRfid, type RfidReader, type RfidSettings, type RfidTag,
} from '../lib/rfid';
import '../rfid.css';

// Admin → RFID (owner 2026-12-04). Preview in this browser: real readers and tag writes need the backend (F-22).
type Tab = 'overview' | 'tags' | 'readers' | 'test' | 'settings';
interface StockRow { barang_gudang_id: number; nama_barang: string; gudang_name: string; gudang_id: number; stok_gudang: number; stock_used?: number; kode_gudang?: string }

export default function RfidPage() {
  const { t } = useTranslation();
  const rf = useRfid();
  const [tab, setTab] = useState<Tab>('overview');
  const tabs: Tab[] = ['overview', 'tags', 'readers', 'test', 'settings'];
  const tagCount = (bg: number) => rf.tags.filter((x) => x.bgId === bg).length;

  return (
    <div className="rf-page">
      <header className="rf-head">
        <div>
          <h1 className="page-title">{t('rfid.title')}</h1>
          <p>{t('rfid.subtitle')}</p>
        </div>
        <span className={`rf-status ${rf.settings.enabled ? 'on' : ''}`}>{rf.settings.enabled ? t('rfid.statusOn') : t('rfid.statusOff')}</span>
        <span className="rf-preview" title={t('rfid.previewHint')}>{t('rfid.preview')}</span>
      </header>
      <nav className="rf-tabs" role="tablist">
        {tabs.map((k) => <button key={k} type="button" role="tab" aria-selected={tab === k} className={tab === k ? 'on' : ''} onClick={() => setTab(k)}>{t(`rfid.tabs.${k}`)}{k === 'tags' && rf.tags.length > 0 && <b>{rf.tags.length}</b>}{k === 'readers' && rf.readers.length > 0 && <b>{rf.readers.length}</b>}</button>)}
      </nav>
      {tab === 'overview' && <Overview go={setTab} />}
      {tab === 'tags' && <Tags tagCount={tagCount} />}
      {tab === 'readers' && <Readers />}
      {tab === 'test' && <TestRead />}
      {tab === 'settings' && <Settings />}
    </div>
  );
}

function Overview({ go }: { go: (t: Tab) => void }) {
  const { t } = useTranslation(); const rf = useRfid();
  const steps: Array<{ k: string; done: boolean; tab: Tab }> = [
    { k: 'settings', done: rf.settings.enabled, tab: 'settings' },
    { k: 'readers', done: rf.readers.length > 0, tab: 'readers' },
    { k: 'tags', done: rf.tags.length > 0, tab: 'tags' },
    { k: 'test', done: false, tab: 'test' },
  ];
  return (
    <div className="rf-overview">
      <div className="rf-cards">
        <div className="card rf-card"><span>{t('rfid.cards.tags')}</span><b>{rf.tags.length.toLocaleString()}</b><small>{t('rfid.cards.rows', { count: new Set(rf.tags.map((x) => x.bgId)).size })}</small></div>
        <div className="card rf-card"><span>{t('rfid.cards.readers')}</span><b>{rf.readers.filter((r) => r.active).length}</b><small>{t('rfid.cards.gates', { count: rf.readers.filter((r) => r.kind === 'gate').length })}</small></div>
        <div className="card rf-card"><span>{t('rfid.cards.mode')}</span><b>{t(`rfid.mode.${rf.settings.mode}`)}</b><small>{t(`rfid.standard.${rf.settings.standard}`)}</small></div>
      </div>
      <div className="card rf-how">
        <h2>{t('rfid.how.title')}</h2>
        <ol className="rf-flow">
          {['tag', 'gate', 'match', 'update'].map((k, i) => <li key={k}><span>{i + 1}</span><b>{t(`rfid.how.${k}`)}</b><small>{t(`rfid.how.${k}Body`)}</small></li>)}
        </ol>
      </div>
      <div className="card rf-setup">
        <h2>{t('rfid.setup.title')}</h2>
        <ul>{steps.map((s) => <li key={s.k} className={s.done ? 'done' : ''}><i aria-hidden="true">{s.done ? '✓' : ''}</i><span><b>{t(`rfid.setup.${s.k}`)}</b><small>{t(`rfid.setup.${s.k}Body`)}</small></span><button type="button" className="btn btn-ghost" onClick={() => go(s.tab)}>{t('rfid.setup.open')}</button></li>)}</ul>
      </div>
      <p className="rf-api-note">{t('rfid.apiNote')}</p>
    </div>
  );
}

function Tags({ tagCount }: { tagCount: (bg: number) => number }) {
  const { t } = useTranslation(); const rf = useRfid();
  const [q, setQ] = useState(''); const [query, setQuery] = useState('');
  const [onlyMissing, setOnlyMissing] = useState(false);
  const [row, setRow] = useState<StockRow | null>(null);
  const { data, isFetching } = useQuery(['rfidStock', query], async () => {
    const r = await ax.get('/v1/barang-gudang/detail', { params: { page: 1, limit: 50, ...(query && { search: query }) } });
    return (r.data?.data?.data ?? []) as StockRow[];
  }, { keepPreviousData: true, staleTime: 60_000 });
  const rows = (data ?? []).filter((r) => !onlyMissing || coverage(Number(r.stok_gudang) + Number(r.stock_used ?? 0), tagCount(r.barang_gudang_id), rf.settings.mode).missing > 0);
  const exportTags = () => exportCsv(rf.tags, [
    { key: 'epc', label: 'EPC', value: (x: RfidTag) => x.epc }, { key: 'item', label: 'Item', value: (x: RfidTag) => x.itemName },
    { key: 'wh', label: 'Warehouse', value: (x: RfidTag) => x.warehouse }, { key: 'unit', label: 'Unit no', value: (x: RfidTag) => x.unitNo ?? '' },
    { key: 'bg', label: 'Stock row id', value: (x: RfidTag) => x.bgId },
  ], 'rfid-tags');
  return (
    <div className="rf-tags">
      <form className="rf-bar" onSubmit={(e) => { e.preventDefault(); setQuery(q.trim()); }}>
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={t('rfid.tags.search')} aria-label={t('rfid.tags.search')} />
        <button type="submit" className="btn btn-primary">{t('rfid.tags.find')}</button>
        <label className="rf-inline"><input type="checkbox" checked={onlyMissing} onChange={(e) => setOnlyMissing(e.target.checked)} />{t('rfid.tags.onlyMissing')}</label>
        <span className="rf-spacer" />
        <button type="button" className="btn btn-ghost" disabled={!rf.tags.length} onClick={exportTags}>{t('rfid.tags.export')}</button>
      </form>
      <div className="card rf-table-wrap">
        <table className="rf-table">
          <thead><tr><th>{t('rfid.tags.item')}</th><th>{t('rfid.tags.warehouse')}</th><th>{t('rfid.tags.stock')}</th><th>{t('rfid.tags.tagged')}</th><th /></tr></thead>
          <tbody>
            {isFetching && !rows.length && <tr><td colSpan={5} className="rf-empty">{t('rfid.loading')}</td></tr>}
            {!isFetching && !rows.length && <tr><td colSpan={5} className="rf-empty">{t('rfid.tags.none')}</td></tr>}
            {rows.map((r) => { const owned = Number(r.stok_gudang) + Number(r.stock_used ?? 0); const n = tagCount(r.barang_gudang_id); const cv = coverage(owned, n, rf.settings.mode); return (
              <tr key={r.barang_gudang_id}>
                <td><b>{r.nama_barang}</b></td><td>{r.gudang_name}</td><td>{owned}</td>
                <td><div className="rf-cov"><i style={{ width: `${cv.pct}%` }} className={cv.pct === 100 ? 'ok' : cv.pct > 0 ? 'mid' : ''} /></div><small>{rf.settings.mode === 'unit' ? t('rfid.tags.ofUnits', { n, total: owned }) : n ? t('rfid.tags.lineTagged') : t('rfid.tags.lineNot')}</small></td>
                <td><button type="button" className="btn btn-ghost" onClick={() => setRow(r)}>{t('rfid.tags.manage')}</button></td>
              </tr>); })}
          </tbody>
        </table>
      </div>
      {row && <TagDrawer row={row} onClose={() => setRow(null)} />}
    </div>
  );
}

function TagDrawer({ row, onClose }: { row: StockRow; onClose: () => void }) {
  const { t } = useTranslation(); const rf = useRfid();
  const owned = Number(row.stok_gudang) + Number(row.stock_used ?? 0);
  const mine = rf.tags.filter((x) => x.bgId === row.barang_gudang_id).sort((a, b) => (a.unitNo ?? 0) - (b.unitNo ?? 0));
  const [paste, setPaste] = useState('');
  const base = { bgId: row.barang_gudang_id, itemName: row.nama_barang, warehouse: row.gudang_name, createdAt: new Date().toISOString(), note: '' };
  const generate = () => {
    const want = rf.settings.mode === 'line' ? 1 : Math.max(0, owned - mine.length);
    if (!want) { toast.info(t('rfid.drawer.allTagged')); return; }
    const used = new Set(mine.map((m) => m.unitNo ?? 0)); const list: RfidTag[] = [];
    for (let u = 1; list.length < want; u += 1) if (!used.has(u)) list.push({ ...base, epc: makeEpc(rf.settings.epcPrefix, row.barang_gudang_id, u), unitNo: u });
    const r = addTags(list); r.ok ? toast.success(t('rfid.drawer.generated', { count: r.added })) : toast.error(t('rfid.saveFailed'));
  };
  const register = () => {
    const epcs = [...new Set(paste.split(/[\s,;]+/).map(normEpc).filter(Boolean))];
    const bad = epcs.filter((e) => !isValidEpc(e, rf.settings.standard));
    const good = epcs.filter((e) => isValidEpc(e, rf.settings.standard));
    let u = Math.max(0, ...mine.map((m) => m.unitNo ?? 0));
    const r = addTags(good.map((epc) => ({ ...base, epc, unitNo: rf.settings.mode === 'unit' ? (u += 1) : null })));
    toast[r.taken || bad.length ? 'warn' : 'success'](t('rfid.drawer.registered', { added: r.added, same: r.same, taken: r.taken, bad: bad.length }));
    if (r.added) setPaste('');
  };
  return (
    <Drawer open title={row.nama_barang} subtitle={`${row.gudang_name} · ${t('rfid.tags.stock')} ${owned}`} onClose={onClose}
      footer={<><button type="button" className="btn btn-ghost rf-danger" disabled={!mine.length} onClick={() => { if (window.confirm(t('rfid.drawer.removeAllConfirm', { count: mine.length }))) removeTags(mine.map((m) => m.epc)); }}>{t('rfid.drawer.removeAll')}</button><button type="button" className="btn-cancel-modal" onClick={onClose}>{t('rfid.close')}</button></>}>
      <div className="rf-drawer">
        <section>
          <h3>{t('rfid.drawer.generate')}</h3>
          <p className="rf-hint">{rf.settings.mode === 'unit' ? t('rfid.drawer.generateUnit', { count: Math.max(0, owned - mine.length) }) : t('rfid.drawer.generateLine')}</p>
          <button type="button" className="btn btn-primary" onClick={generate}>{t('rfid.drawer.generateBtn')}</button>
        </section>
        <section>
          <h3>{t('rfid.drawer.register')}</h3>
          <p className="rf-hint">{t('rfid.drawer.registerHint')}</p>
          <textarea rows={4} value={paste} onChange={(e) => setPaste(e.target.value)} placeholder="E2000017221101441890B1C8" />
          <button type="button" className="btn btn-ghost" disabled={!paste.trim()} onClick={register}>{t('rfid.drawer.registerBtn')}</button>
        </section>
        <section>
          <h3>{t('rfid.drawer.list', { count: mine.length })}</h3>
          {mine.length === 0 ? <p className="rf-hint">{t('rfid.drawer.noTags')}</p> : (
            <ul className="rf-epcs">{mine.map((m) => <li key={m.epc}><code>{m.epc}</code>{m.unitNo !== null && <small>#{m.unitNo}</small>}<button type="button" aria-label={t('rfid.drawer.remove')} onClick={() => removeTags([m.epc])}>×</button></li>)}</ul>
          )}
        </section>
      </div>
    </Drawer>
  );
}

function Readers() {
  const { t } = useTranslation(); const rf = useRfid();
  const wh = useGetWarehouse({});
  const warehouses = ((wh.data?.data as { data?: Array<{ id: number; nama: string }> })?.data ?? (wh.data?.data as Array<{ id: number; nama: string }>) ?? []) as Array<{ id: number; nama: string }>;
  const [edit, setEdit] = useState<RfidReader | null>(null);
  const blank = (): RfidReader => ({ id: newReaderId(), name: '', kind: 'gate', warehouseId: warehouses[0]?.id ?? null, direction: 'both', address: '', antennas: 4, note: '', active: true });
  const save = () => { if (!edit || !edit.name.trim()) { toast.error(t('rfid.readers.nameReq')); return; } upsertReader({ ...edit, name: edit.name.trim() }) ? toast.success(t('rfid.saved')) : toast.error(t('rfid.saveFailed')); setEdit(null); };
  return (
    <div className="rf-readers">
      <div className="rf-bar"><p className="rf-hint">{t('rfid.readers.hint')}</p><span className="rf-spacer" /><button type="button" className="btn btn-primary" onClick={() => setEdit(blank())}>+ {t('rfid.readers.add')}</button></div>
      {rf.readers.length === 0 ? <div className="card rf-empty-card"><b>{t('rfid.readers.emptyTitle')}</b><p>{t('rfid.readers.emptyBody')}</p></div> : (
        <div className="rf-reader-grid">
          {rf.readers.map((r) => (
            <button key={r.id} type="button" className={`card rf-reader${r.active ? '' : ' off'}`} onClick={() => setEdit(r)}>
              <span className={`rf-kind k-${r.kind}`}>{t(`rfid.kind.${r.kind}`)}</span>
              <b>{r.name}</b>
              <small>{warehouses.find((w) => w.id === r.warehouseId)?.nama ?? '—'} · {t(`rfid.dir.${r.direction}`)}{r.kind !== 'handheld' ? ` · ${t('rfid.readers.antennas', { count: r.antennas })}` : ''}</small>
              <small className="rf-conn">{t('rfid.readers.notConnected')}</small>
            </button>
          ))}
        </div>
      )}
      <Drawer open={Boolean(edit)} title={edit && rf.readers.some((r) => r.id === edit.id) ? t('rfid.readers.edit') : t('rfid.readers.add')} onClose={() => setEdit(null)}
        footer={<>{edit && rf.readers.some((r) => r.id === edit.id) ? <button type="button" className="btn btn-ghost rf-danger" onClick={() => { removeReader(edit.id); setEdit(null); }}>{t('rfid.remove')}</button> : <span />}<span className="rf-foot"><button type="button" className="btn-cancel-modal" onClick={() => setEdit(null)}>{t('rfid.cancel')}</button><button type="button" className="btn-save-modal" onClick={save}>{t('rfid.save')}</button></span></>}>
        {edit && (
          <div className="rf-form">
            <label>{t('rfid.readers.name')} *<input value={edit.name} onChange={(e) => setEdit({ ...edit, name: e.target.value })} placeholder={t('rfid.readers.namePh')} /></label>
            <fieldset className="rf-seg"><legend>{t('rfid.readers.kind')}</legend>{(['gate', 'handheld', 'desk'] as const).map((k) => <button key={k} type="button" className={edit.kind === k ? 'on' : ''} onClick={() => setEdit({ ...edit, kind: k })}>{t(`rfid.kind.${k}`)}</button>)}</fieldset>
            <small className="rf-hint">{t(`rfid.kindHint.${edit.kind}`)}</small>
            <label>{t('rfid.readers.warehouse')}<select value={edit.warehouseId ?? ''} onChange={(e) => setEdit({ ...edit, warehouseId: e.target.value ? Number(e.target.value) : null })}><option value="">—</option>{warehouses.map((w) => <option key={w.id} value={w.id}>{w.nama}</option>)}</select></label>
            <fieldset className="rf-seg"><legend>{t('rfid.readers.direction')}</legend>{(['in', 'out', 'both'] as const).map((k) => <button key={k} type="button" className={edit.direction === k ? 'on' : ''} onClick={() => setEdit({ ...edit, direction: k })}>{t(`rfid.dir.${k}`)}</button>)}</fieldset>
            <div className="rf-row">
              <label>{t('rfid.readers.address')}<input value={edit.address} onChange={(e) => setEdit({ ...edit, address: e.target.value })} placeholder="192.168.1.50 / SN-12345" /></label>
              {edit.kind !== 'handheld' && <label>{t('rfid.readers.antennaCount')}<input type="number" min={1} max={16} value={edit.antennas} onChange={(e) => setEdit({ ...edit, antennas: Math.min(16, Math.max(1, Number(e.target.value) || 1)) })} /></label>}
            </div>
            <label>{t('rfid.readers.note')}<input value={edit.note} onChange={(e) => setEdit({ ...edit, note: e.target.value })} /></label>
            <label className="rf-inline"><input type="checkbox" checked={edit.active} onChange={(e) => setEdit({ ...edit, active: e.target.checked })} />{t('rfid.readers.active')}</label>
          </div>
        )}
      </Drawer>
    </div>
  );
}

function TestRead() {
  const { t } = useTranslation(); const rf = useRfid();
  const [text, setText] = useState('');
  const result = useMemo(() => {
    if (!text.trim()) return null;
    const raw = parseReads(text); const d = dedupeReads(raw, rf.settings.minRssi, rf.settings.dedupeSeconds);
    return { raw: raw.length, ...d, ...resolveReads(d.kept, rf.tags, rf.settings.standard) };
  }, [text, rf]);
  return (
    <div className="rf-test">
      <div className="card rf-test-in">
        <h2>{t('rfid.test.title')}</h2>
        <p className="rf-hint">{t('rfid.test.hint')}</p>
        <textarea rows={7} value={text} onChange={(e) => setText(e.target.value)} placeholder={'EPC,RSSI,Time\nE2000017221101441890B1C8,-52,2026-12-04 08:01:02'} />
        <div className="rf-bar">
          <label className="btn btn-ghost rf-file">{t('rfid.test.upload')}<input type="file" accept=".csv,.txt" onChange={(e) => { const f = e.target.files?.[0]; if (f) void f.text().then(setText); e.target.value = ''; }} /></label>
          {rf.tags.length > 0 && <button type="button" className="btn btn-ghost" onClick={() => setText(rf.tags.slice(0, 6).map((x) => x.epc).concat(rf.tags.slice(0, 2).map((x) => x.epc), ['E2FFFFFFFFFFFFFFFFFFFFFF', 'XYZ']).join('\n'))}>{t('rfid.test.sample')}</button>}
          <button type="button" className="btn btn-ghost" disabled={!text} onClick={() => setText('')}>{t('rfid.test.clear')}</button>
        </div>
      </div>
      {result && (
        <div className="card rf-test-out">
          <div className="rf-stats">
            <span><b>{result.raw}</b>{t('rfid.test.reads')}</span><span><b>{result.repeats}</b>{t('rfid.test.repeats')}</span><span><b>{result.weak}</b>{t('rfid.test.weak')}</span>
            <span className="ok"><b>{result.rows.reduce((a, r) => a + r.count, 0)}</b>{t('rfid.test.matched')}</span><span className={result.unknown.length ? 'warn' : ''}><b>{result.unknown.length}</b>{t('rfid.test.unknown')}</span><span className={result.invalid.length ? 'bad' : ''}><b>{result.invalid.length}</b>{t('rfid.test.invalid')}</span>
          </div>
          {result.rows.length > 0 && <table className="rf-table"><thead><tr><th>{t('rfid.tags.item')}</th><th>{t('rfid.tags.warehouse')}</th><th>{t('rfid.test.seen')}</th></tr></thead><tbody>{result.rows.map((r) => <tr key={r.bgId}><td><b>{r.itemName}</b></td><td>{r.warehouse}</td><td>{r.count}</td></tr>)}</tbody></table>}
          {result.unknown.length > 0 && <details><summary>{t('rfid.test.unknownList', { count: result.unknown.length })}</summary><ul className="rf-epcs">{result.unknown.map((e) => <li key={e}><code>{e}</code></li>)}</ul></details>}
          {result.invalid.length > 0 && <details><summary>{t('rfid.test.invalidList', { count: result.invalid.length })}</summary><ul className="rf-epcs">{result.invalid.map((e) => <li key={e}><code>{e}</code></li>)}</ul></details>}
          <p className="rf-hint">{t('rfid.test.noWrite')}</p>
        </div>
      )}
    </div>
  );
}

function Settings() {
  const { t } = useTranslation(); const rf = useRfid();
  const [s, setS] = useState<RfidSettings>(rf.settings);
  const dirty = JSON.stringify(s) !== JSON.stringify(rf.settings);
  const prefixOk = /^[0-9A-Fa-f]{1,8}$/.test(s.epcPrefix);
  return (
    <div className="card rf-settings">
      <label className="rf-switch"><input type="checkbox" checked={s.enabled} onChange={(e) => setS({ ...s, enabled: e.target.checked })} /><span><b>{t('rfid.set.enabled')}</b><small>{t('rfid.set.enabledHint')}</small></span></label>
      <fieldset className="rf-seg"><legend>{t('rfid.set.standard')}</legend>{(['uhf', 'nfc'] as const).map((k) => <button key={k} type="button" className={s.standard === k ? 'on' : ''} onClick={() => setS({ ...s, standard: k })}>{t(`rfid.standard.${k}`)}</button>)}</fieldset>
      <small className="rf-hint">{t(`rfid.standardHint.${s.standard}`)}</small>
      <fieldset className="rf-seg"><legend>{t('rfid.set.mode')}</legend>{(['unit', 'line'] as const).map((k) => <button key={k} type="button" className={s.mode === k ? 'on' : ''} onClick={() => setS({ ...s, mode: k })}>{t(`rfid.mode.${k}`)}</button>)}</fieldset>
      <small className="rf-hint">{t(`rfid.modeHint.${s.mode}`)}</small>
      <div className="rf-row">
        <label>{t('rfid.set.prefix')}<input value={s.epcPrefix} maxLength={8} onChange={(e) => setS({ ...s, epcPrefix: e.target.value.toUpperCase() })} aria-invalid={!prefixOk} />{!prefixOk && <small className="rf-err">{t('rfid.set.prefixBad')}</small>}<small className="rf-hint">{t('rfid.set.example')} <code>{prefixOk ? makeEpc(s.epcPrefix, 3036, 1) : '—'}</code></small></label>
        <label>{t('rfid.set.dedupe')}<input type="number" min={0} max={600} value={s.dedupeSeconds} onChange={(e) => setS({ ...s, dedupeSeconds: Math.max(0, Math.min(600, Number(e.target.value) || 0)) })} /><small className="rf-hint">{t('rfid.set.dedupeHint')}</small></label>
        <label>{t('rfid.set.rssi')}<input type="number" min={-100} max={0} value={s.minRssi} onChange={(e) => setS({ ...s, minRssi: Math.max(-100, Math.min(0, Number(e.target.value) || -70)) })} /><small className="rf-hint">{t('rfid.set.rssiHint')}</small></label>
      </div>
      <label className="rf-switch"><input type="checkbox" checked={s.readCountsAsScan} onChange={(e) => setS({ ...s, readCountsAsScan: e.target.checked })} /><span><b>{t('rfid.set.asScan')}</b><small>{t('rfid.set.asScanHint')}</small></span></label>
      <div className="rf-bar"><button type="button" className="btn btn-ghost" onClick={() => setS(DEFAULT_SETTINGS)}>{t('rfid.set.reset')}</button><span className="rf-spacer" /><button type="button" className="btn btn-primary" disabled={!dirty || !prefixOk} onClick={() => (saveSettings(s) ? toast.success(t('rfid.saved')) : toast.error(t('rfid.saveFailed')))}>{t('rfid.save')}</button></div>
    </div>
  );
}
