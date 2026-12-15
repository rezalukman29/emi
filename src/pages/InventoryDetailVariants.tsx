import { useState, type ReactNode } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import useGetBarangDetail from '../hooks/api/useGetBarangDetail';
import { getPhotoUrl } from '../utils/function';
import { ItemHistoryTimeline } from '../components/warehouse/ItemHistoryDrawer';
import '../itemHistory.css';
import '../inventoryVariants.css';

// Inventory detail — 5 layout proposals (owner 2026-12-15: "buatkan 5 variasi detail page, saya test dulu").
// Preview only: /inventory-detail?id=…&v=1..5. Same real data (GET /v1/barang/{id}) in all five; only the layout differs.
// The chosen one replaces InventoryDetailPage; the rest are deleted.

type Wh = { id: number; gudang_id?: number; stok?: number; available?: number; rack?: string; asile?: string; level?: string; lantai?: string; lorong?: string; stok_minimum?: number; gudang?: { nama?: string; lokasi?: string; is_out_source?: number } };
type Item = { id: number; nama?: string; code?: string; detail?: string; photo?: string; created_at?: string; updated_at?: string; kategori_barang?: { name?: string }; satuan?: { name?: string };
  panjang?: string; lebar?: string; tinggi?: string; berat?: string; harga_rata_rata?: string; cara_pemakaian?: string; hal_perlu_diperhatikan?: string;
  barang_gudang?: Wh[]; stock_summary?: { total_stock?: number; available?: number; reserved?: number; on_event?: number }; stok?: number };

export const VARIANTS = [1, 2, 3, 4, 5] as const;

export default function InventoryDetailVariants({ v }: { v: number }) {
  const { t, i18n } = useTranslation();
  const [params, setParams] = useSearchParams();
  const navigate = useNavigate();
  const id = Number(params.get('id'));
  const q = useGetBarangDetail({ id, options: { enabled: id > 0 } });
  const item = (q.data?.data ?? null) as unknown as Item | null;
  const [imgBad, setImgBad] = useState(false);
  const [tab, setTab] = useState<'overview' | 'stock' | 'history' | 'specs'>('overview');
  const locale = i18n.language === 'id' ? 'id-ID' : 'en-GB';

  const bar = (
    <div className="iv-bar">
      <span className="iv-bar-label">{t('invV.preview')}</span>
      {VARIANTS.map((n) => <button key={n} type="button" className={n === v ? 'on' : ''} onClick={() => { params.set('v', String(n)); setParams(params, { replace: true }); }}>{n} · {t(`invV.name.${n}`)}</button>)}
      <button type="button" className="ghost" onClick={() => { params.delete('v'); setParams(params, { replace: true }); }}>{t('invV.current')}</button>
    </div>
  );
  if (q.isLoading) return <div className="iv">{bar}<div className="iv-skel" /></div>;
  if (!item) return <div className="iv">{bar}<p className="iv-empty">{t('wording.itemNotFound')}</p></div>;

  const name = (item.nama ?? '—').trim();
  const unit = item.satuan?.name || 'pcs';
  const photo = item.photo ? getPhotoUrl(item.photo) : '';
  const whs = (item.barang_gudang ?? []).filter((w) => w.gudang);
  const total = item.stock_summary?.total_stock ?? item.stok ?? whs.reduce((a, w) => a + (w.stok ?? 0), 0);
  const available = item.stock_summary?.available ?? total;
  const reserved = item.stock_summary?.reserved ?? 0;
  const onEvent = item.stock_summary?.on_event ?? 0;
  const status = total === 0 ? 'out' : available <= Math.max(1, Math.round(total * 0.1)) ? 'low' : 'ok';
  const bgIds = whs.map((w) => w.id);
  const date = (s?: string) => (s && !s.startsWith('0001') ? new Date(s.replace(' ', 'T')).toLocaleDateString(locale, { day: 'numeric', month: 'short', year: 'numeric' }) : '—');
  const money = (s?: string) => (Number(s) > 0 ? `Rp${Math.round(Number(s)).toLocaleString('id-ID')}` : '');
  const dims = [item.panjang, item.lebar, item.tinggi].every((x) => x) ? `${item.panjang} × ${item.lebar} × ${item.tinggi} cm` : '';
  const loc = (w: Wh) => [w.lantai && `${t('invV.floor')} ${w.lantai}`, (w.lorong || w.asile) && `${t('invV.aisle')} ${w.lorong || w.asile}`, w.rack && `${t('invV.rack')} ${w.rack}`, w.level && `${t('invV.level')} ${w.level}`].filter(Boolean).join(' · ');
  const specs: Array<[string, string]> = ([[t('invV.spec.dims'), dims], [t('invV.spec.weight'), item.berat ? `${item.berat} kg` : ''], [t('invV.spec.price'), money(item.harga_rata_rata)], [t('invV.spec.unit'), unit], [t('invV.spec.added'), date(item.created_at)], [t('invV.spec.updated'), date(item.updated_at)]] as Array<[string, string]>).filter(([, x]) => x && x !== '—');

  // ── shared pieces ──
  const Photo = ({ size = 'lg' }: { size?: 'sm' | 'md' | 'lg' }) => <div className={`iv-photo ${size}`}>{photo && !imgBad ? <img src={photo} alt="" onError={() => setImgBad(true)} /> : <span>{name.split(/\s+/).slice(0, 2).map((w) => w[0]).join('').toUpperCase()}</span>}</div>;
  const Chips = () => <div className="iv-chips">{item.kategori_barang?.name && <span className="iv-chip info">{item.kategori_barang.name}</span>}<span className="iv-chip">{unit}</span><span className={`iv-chip ${status}`}>{t(`invV.status.${status}`)}</span></div>;
  const Actions = () => <div className="iv-actions"><button type="button" className="btn btn-ghost" onClick={() => navigate('/inventory')}>{t('wording.back')}</button><Link className="btn btn-ghost" to={`/qr-code?item=${item.id}`}>{t('invV.printQr')}</Link><Link className="btn btn-primary" to="/warehouse-inventory">{t('invV.manageStock')}</Link></div>;
  const Stat = ({ label, value, tone, hint }: { label: string; value: ReactNode; tone?: string; hint?: string }) => <div className={`iv-stat ${tone ?? ''}`}><span>{label}</span><b>{value}</b>{hint && <small>{hint}</small>}</div>;
  const Stats = () => <div className="iv-stats"><Stat label={t('invV.total')} value={total} /><Stat label={t('invV.available')} value={available} tone={status === 'ok' ? 'ok' : status === 'low' ? 'warn' : 'bad'} /><Stat label={t('invV.reserved')} value={reserved} /><Stat label={t('invV.onEvent')} value={onEvent} tone={onEvent ? 'info' : ''} /></div>;
  const Split = () => { const all = Math.max(1, total); return (
    <div className="iv-split"><div className="iv-split-bar"><i className="a" style={{ width: `${(available / all) * 100}%` }} /><i className="r" style={{ width: `${(reserved / all) * 100}%` }} /><i className="e" style={{ width: `${(onEvent / all) * 100}%` }} /></div>
      <div className="iv-legend"><span><i className="a" />{t('invV.available')} {available}</span><span><i className="r" />{t('invV.reserved')} {reserved}</span><span><i className="e" />{t('invV.onEvent')} {onEvent}</span></div></div>); };
  const WhTable = () => whs.length === 0 ? <p className="iv-empty">{t('invV.noWarehouse')}</p> : (
    <table className="iv-table"><thead><tr><th>{t('invV.warehouse')}</th><th>{t('invV.location')}</th><th className="num">{t('invV.stock')}</th><th className="num">{t('invV.available')}</th></tr></thead>
      <tbody>{whs.map((w) => <tr key={w.id}><td><b>{w.gudang?.nama}</b><small>{w.gudang?.lokasi}</small></td><td>{loc(w) || <span className="iv-muted">{t('invV.noLocation')}</span>}</td><td className="num">{w.stok ?? 0}</td><td className="num">{w.available ?? w.stok ?? 0}</td></tr>)}</tbody></table>);
  const WhBars = () => { const max = Math.max(1, ...whs.map((w) => w.stok ?? 0)); return whs.length === 0 ? <p className="iv-empty">{t('invV.noWarehouse')}</p> : <ul className="iv-whbars">{whs.map((w) => <li key={w.id}><span>{w.gudang?.nama}<small>{w.gudang?.lokasi}</small></span><i><em style={{ width: `${((w.stok ?? 0) / max) * 100}%` }} /></i><b>{w.stok ?? 0}</b></li>)}</ul>; };
  const Desc = () => (item.detail || item.cara_pemakaian || item.hal_perlu_diperhatikan) ? <div className="iv-desc">{item.detail && <p>{item.detail}</p>}{item.cara_pemakaian && <><h5>{t('invV.howToUse')}</h5><p>{item.cara_pemakaian}</p></>}{item.hal_perlu_diperhatikan && <><h5>{t('invV.care')}</h5><p>{item.hal_perlu_diperhatikan}</p></>}</div> : <p className="iv-muted">{t('invV.noDesc')}</p>;
  const Specs = () => <dl className="iv-specs">{specs.map(([k, x]) => <div key={k}><dt>{k}</dt><dd>{x}</dd></div>)}</dl>;
  const History = ({ compact }: { compact?: number }) => bgIds.length ? <div className="ih"><ItemHistoryTimeline bgIds={bgIds} name={name} unit={unit} compact={compact} onShowAll={() => setTab('history')} /></div> : <p className="iv-empty">{t('invV.noHistory')}</p>;
  const Card = ({ title, children, className = '' }: { title?: string; children: ReactNode; className?: string }) => <section className={`card iv-card ${className}`}>{title && <h3>{title}</h3>}{children}</section>;

  let body: ReactNode;
  if (v === 1) body = ( // product page
    <div className="iv-v1">
      <div className="iv-v1-media"><Photo size="lg" /></div>
      <div className="iv-v1-info">
        <span className="iv-code">{item.code}</span><h1>{name}</h1><Chips />
        <Stats /><Split />
        <Card title={t('invV.description')}><Desc /></Card>
        <Card title={t('invV.whereStored')}><WhTable /></Card>
        <Actions />
      </div>
      <Card title={t('invV.history')} className="iv-full"><History /></Card>
    </div>);
  else if (v === 2) body = ( // dashboard
    <div className="iv-v2">
      <header className="iv-v2-head"><Photo size="sm" /><div><h1>{name}</h1><span className="iv-code">{item.code}</span></div><Chips /><Actions /></header>
      <Stats />
      <div className="iv-v2-grid">
        <Card title={t('invV.stockByWarehouse')}><WhBars /><Split /></Card>
        <Card title={t('invV.recent')}><History compact={5} /></Card>
        <Card title={t('invV.specs')}><Specs /></Card>
        <Card title={t('invV.description')}><Desc /></Card>
      </div>
    </div>);
  else if (v === 3) body = ( // tabs
    <div className="iv-v3">
      <header className="iv-v3-head"><Photo size="md" /><div className="iv-v3-title"><span className="iv-code">{item.code}</span><h1>{name}</h1><Chips /></div>
        <div className="iv-v3-quick"><b>{available}</b><span>{t('invV.availableOf', { total })}</span></div></header>
      <Actions />
      <div className="iv-tabs" role="tablist">{(['overview', 'stock', 'history', 'specs'] as const).map((k) => <button key={k} role="tab" aria-selected={tab === k} className={tab === k ? 'on' : ''} onClick={() => setTab(k)}>{t(`invV.tab.${k}`)}</button>)}</div>
      {tab === 'overview' && <div className="iv-v3-body"><Stats /><Split /><Card title={t('invV.description')}><Desc /></Card><Card title={t('invV.recent')}><History compact={3} /></Card></div>}
      {tab === 'stock' && <Card><WhTable /></Card>}
      {tab === 'history' && <Card><History /></Card>}
      {tab === 'specs' && <Card><Specs /></Card>}
    </div>);
  else if (v === 4) body = ( // warehouse / ops focus
    <div className="iv-v4">
      <header className="iv-v4-head"><Photo size="md" /><div><h1>{name}</h1><span className="iv-code">{item.code}</span><Chips /></div><Actions /></header>
      <div className="iv-v4-answer"><div><span>{t('invV.canIBook')}</span><b className={status}>{available > 0 ? t('invV.yesUnits', { count: available, unit }) : t('invV.noneFree')}</b></div><Split /></div>
      <h3 className="iv-h">{t('invV.whereStored')}</h3>
      {whs.length === 0 ? <p className="iv-empty">{t('invV.noWarehouse')}</p> : <div className="iv-v4-locs">{whs.map((w) => (
        <div key={w.id} className="card iv-loc"><div className="iv-loc-top"><b>{w.gudang?.nama}</b><span className="iv-chip">{w.gudang?.lokasi}</span></div>
          <div className="iv-loc-num"><b>{w.stok ?? 0}</b><span>{unit}</span></div>
          <p>{loc(w) || <span className="iv-muted">{t('invV.noLocation')}</span>}</p>
          <Link to={`/warehouse-layout?wh=${w.gudang_id ?? ''}`} className="ts-link">{t('invV.openMap')}</Link></div>))}</div>}
      <div className="iv-v4-grid"><Card title={t('invV.history')}><History compact={6} /></Card><Card title={t('invV.specs')}><Specs /><Desc /></Card></div>
    </div>);
  else body = ( // profile + activity feed
    <div className="iv-v5">
      <aside className="iv-v5-side card">
        <Photo size="lg" /><span className="iv-code">{item.code}</span><h1>{name}</h1><Chips />
        <div className="iv-v5-mini"><div><b>{total}</b><span>{t('invV.total')}</span></div><div><b>{available}</b><span>{t('invV.available')}</span></div><div><b>{onEvent}</b><span>{t('invV.onEvent')}</span></div></div>
        <WhBars /><Specs /><Actions />
      </aside>
      <main className="iv-v5-feed"><Card title={t('invV.activity')}><History /></Card><Card title={t('invV.description')}><Desc /></Card></main>
    </div>);

  return <div className="iv">{bar}{body}</div>;
}
