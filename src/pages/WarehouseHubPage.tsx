import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useQueries, useQuery } from 'react-query';
import { useTranslation } from 'react-i18next';
import WarehouseMap from '../components/warehouse/WarehouseMap';
import { isTenantAdminUser } from '../lib/tenantUser';
import HubMonitor, { type MonitorTile } from '../components/warehouse/HubMonitor';
import MoveStockModal, { type MovePreset } from '../components/warehouse/MoveStockModal';
import {
  fetchItemWarehouses,
  fetchOpenOpname,
  fetchSchedule,
  fetchWarehouseStock,
  fetchWarehouses,
  isoToday,
  addIsoDays,
  type Movement,
  type StockRow,
  type Warehouse,
} from '../lib/warehouseHub';
import '../warehouseHub.css';
import '../warehouseLayout.css';

// Warehouse Hub "Gudang" (owner 2026-11-26): one task-first menu for warehouse work. New page only — the old
// warehouse menus stay as they are. Data: existing endpoints (see src/lib/warehouseHub.ts).

const KEY = 'emi.whHub.warehouse.v1';
const STOCK_PREVIEW = 8;
const readSaved = () => { try { return Number(localStorage.getItem(KEY)) || 0; } catch { return 0; } };

function Section({ title, sub, children, id, aside }: { title: string; sub?: string; children: React.ReactNode; id?: string; aside?: React.ReactNode }) {
  return (
    <section className="card wh-section" id={id}>
      <header><div><h2>{title}</h2>{sub && <p>{sub}</p>}</div>{aside}</header>
      {children}
    </section>
  );
}

function LoadError({ onRetry }: { onRetry: () => void }) {
  const { t } = useTranslation();
  return <div className="wh-load-error" role="alert">{t('whHub.loadError')} <button type="button" className="btn btn-ghost" onClick={onRetry}>{t('whHub.retry')}</button></div>;
}

function OtherWarehouses({ row, warehouseId, onMove }: { row: StockRow; warehouseId: number; onMove: (preset: MovePreset) => void }) {
  const { t } = useTranslation();
  const q = useQuery(['whHubOther', row.barangId], () => fetchItemWarehouses(row.name, row.barangId), { staleTime: 60_000 });
  if (q.isLoading) return <p className="wh-muted">{t('wording.loading')}</p>;
  const others = (q.data ?? []).filter((w) => w.warehouseId !== warehouseId && w.stock > 0);
  if (!others.length) return <p className="wh-muted">{t('whHub.noOther')}</p>;
  return (
    <ul className="wh-other">
      {others.map((w) => (
        <li key={w.bgId}><span>{w.warehouse}</span><b>{t('whHub.inStock', { count: w.stock })}</b>
          <button type="button" className="btn btn-ghost" onClick={() => onMove({ fromId: w.warehouseId, toId: warehouseId, barangId: row.barangId })}>{t('whHub.moveHere')}</button></li>
      ))}
    </ul>
  );
}

export default function WarehouseHubPage() {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const [selected, setSelected] = useState<number>(readSaved());
  const [range, setRange] = useState<2 | 14>(2);
  const [openMove, setOpenMove] = useState<MovePreset | null>(null);
  const [openPick, setOpenPick] = useState<string | null>(null);
  const [openOther, setOpenOther] = useState<number | null>(null);
  const [stockTab, setStockTab] = useState<'critical' | 'low'>('critical');
  const [showAllStock, setShowAllStock] = useState(false);
  const today = isoToday();
  const locale = i18n.language === 'id' ? 'id-ID' : 'en-GB';
  const fmt = (iso: string) => new Date(`${iso}T12:00:00`).toLocaleDateString(locale, { weekday: 'short', day: 'numeric', month: 'short' });

  const whQuery = useQuery(['whHubWarehouses'], fetchWarehouses, { staleTime: 60_000 });
  const warehouses = useMemo(() => whQuery.data ?? [], [whQuery.data]);
  const physical = warehouses.filter((w) => !w.virtual);
  const virtual = warehouses.filter((w) => w.virtual);
  const scope = selected ? warehouses.filter((w) => w.id === selected) : physical;

  const stockQueries = useQueries(scope.map((w) => ({ queryKey: ['whHubStock', w.id], queryFn: () => fetchWarehouseStock(w.id), staleTime: 60_000, refetchInterval: 120_000 })));
  const stockByWarehouse = new Map<number, StockRow[]>(scope.map((w, i) => [w.id, (stockQueries[i]?.data as StockRow[] | undefined) ?? []]));
  const stockLoading = stockQueries.some((q) => q.isLoading);
  const stockError = stockQueries.some((q) => q.isError);
  const flagged = scope.flatMap((w) => (stockByWarehouse.get(w.id) ?? []).filter((r) => r.level !== 'ok').map((r) => ({ ...r, warehouse: w })));
  const critical = flagged.filter((r) => r.level === 'critical');
  const low = flagged.filter((r) => r.level === 'low');

  const scheduleQuery = useQuery(['whHubSchedule', 14], () => fetchSchedule(14), { staleTime: 60_000, refetchInterval: 120_000 });
  const opnameQuery = useQuery(['whHubOpname'], fetchOpenOpname, { staleTime: 60_000 });
  const inScope = (m: Movement) => (selected ? m.warehouseId === selected : physical.some((w) => w.id === m.warehouseId));
  const movements = (scheduleQuery.data ?? []).filter(inScope);
  const overdue = movements.filter((m) => m.type === 'overdue');
  const upcoming = movements.filter((m) => m.type !== 'overdue' && m.date <= addIsoDays(today, range - 1));

  const dupNames = Object.entries(warehouses.reduce<Record<string, number>>((acc, w) => { const k = w.name.toLowerCase(); acc[k] = (acc[k] ?? 0) + 1; return acc; }, {})).filter(([, n]) => n > 1).map(([name]) => name);
  const emptyWarehouses = physical.filter((w) => w.totalItems === 0);

  function choose(id: number) {
    setSelected(id);
    try { localStorage.setItem(KEY, String(id)); } catch { /* ignore */ }
  }
  const whName = (id: number) => warehouses.find((w) => w.id === id)?.name ?? `#${id}`;
  const scrollTo = (id: string) => document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });

  const unitsOnHand = scope.reduce((sum, w) => sum + (stockByWarehouse.get(w.id) ?? []).reduce((a, r) => a + Math.max(0, r.stock), 0), 0);
  const itemTypes = scope.reduce((sum, w) => sum + (stockByWarehouse.get(w.id) ?? []).length, 0);
  const outUnits = movements.filter((m) => m.type === 'out').reduce((sum, m) => sum + m.lines.reduce((a, l) => a + l.qty, 0), 0);
  const tiles: MonitorTile[] = [
    { key: 'units', tone: 'brand', value: unitsOnHand, label: t('whHub.monitor.units'), hint: t('whHub.monitor.types', { count: itemTypes }), loading: stockLoading },
    { key: 'critical', tone: 'red', value: critical.length, label: t('whHub.cards.critical'), loading: stockLoading, onClick: () => { setStockTab('critical'); scrollTo('wh-stock'); } },
    { key: 'low', tone: 'orange', value: low.length, label: t('whHub.cards.low'), loading: stockLoading, onClick: () => { setStockTab('low'); scrollTo('wh-stock'); } },
    { key: 'out', tone: 'purple', value: outUnits, label: t('whHub.monitor.goingOut'), hint: t('whHub.monitor.next14'), loading: scheduleQuery.isLoading, onClick: () => { setRange(14); scrollTo('wh-schedule'); } },
    { key: 'overdue', tone: 'red', value: overdue.length, label: t('whHub.cards.overdue'), loading: scheduleQuery.isLoading, onClick: () => scrollTo('wh-schedule') },
    { key: 'opname', tone: 'green', value: opnameQuery.data ?? 0, label: t('whHub.cards.opname'), loading: opnameQuery.isLoading, href: '/stock-opname' },
  ];
  const updatedAt = Math.max(scheduleQuery.dataUpdatedAt || 0, ...stockQueries.map((q) => q.dataUpdatedAt || 0));
  const refreshing = scheduleQuery.isFetching || stockQueries.some((q) => q.isFetching);
  const refreshAll = () => { void scheduleQuery.refetch(); void opnameQuery.refetch(); stockQueries.forEach((q) => void q.refetch()); };

  const monitorProps = {
    scopeName: selected ? whName(selected) : t('whHub.allPhysical'), selected, physical, stockByWarehouse,
    stockLoading: stockLoading || whQuery.isLoading, movements, scheduleLoading: scheduleQuery.isLoading, tiles, updatedAt, refreshing,
    onRefresh: refreshAll, onPick: choose, onNavigate: (href: string) => navigate(href),
    onShowSchedule: () => { setRange(14); scrollTo('wh-schedule'); }, whName,
  };

  const renderMovement = (m: Movement) => {
    const qty = m.lines.reduce((sum, l) => sum + l.qty, 0);
    const open = openPick === m.key;
    return (
      <li key={m.key} className={`wh-move-row ${m.type}`}>
        <div className="wh-move-main">
          <span className={`wh-tag ${m.type}`}>{t(`whHub.type.${m.type}`)}</span>
          <span className="wh-date">{m.type === 'overdue' ? t('whHub.lateSince', { date: fmt(m.date) }) : fmt(m.date)}</span>
          <Link className="wh-event" to={`/event-detail?id=${m.eventId}`}>{m.eventName}</Link>
          {!selected && <span className="wh-muted">{whName(m.warehouseId)}</span>}
          <span className="wh-qty-sum">{t('whHub.linesQty', { lines: m.lines.length, qty })}</span>
          <button type="button" className="btn btn-ghost" aria-expanded={open} onClick={() => setOpenPick(open ? null : m.key)}>{m.type === 'out' ? t('whHub.pickList') : t('whHub.itemList')}</button>
        </div>
        {open && (
          <div className="wh-pick">
            <table>
              <thead><tr><th>{t('whHub.col.item')}</th><th>{t('whHub.col.area')}</th><th className="num">{t('whHub.col.qty')}</th><th className="num">{m.type === 'out' ? t('whHub.col.scannedOut') : t('whHub.col.scannedIn')}</th></tr></thead>
              <tbody>{m.lines.map((l, i) => <tr key={i}><td>{l.name}</td><td>{l.area || '—'}</td><td className="num">{l.qty}</td><td className="num">{m.type === 'out' ? l.scannedOut : l.scannedIn}/{l.qty}</td></tr>)}</tbody>
            </table>
            <div className="wh-pick-actions">
              <Link className="btn btn-primary" to={`/event-detail?id=${m.eventId}`}>{m.type === 'out' ? t('whHub.goScanOut') : t('whHub.goReturn')}</Link>
              <button type="button" className="btn btn-ghost" onClick={() => window.print()}>{t('whHub.print')}</button>
            </div>
          </div>
        )}
      </li>
    );
  };

  return (
    <div className="wh-hub">
      {whQuery.isError ? <LoadError onRetry={() => void whQuery.refetch()} /> : (
        <HubMonitor {...monitorProps} parts={['hero', 'tiles']}
          title={t('whHub.title')}
          subtitle={selected ? whName(selected) : t('whHub.subtitle')}
          controls={(
            <label className="wh-picker">
              <span>{t('whHub.activeWarehouse')}</span>
              <select id="wh-active" value={selected} onChange={(e) => choose(Number(e.target.value))}>
                <option value={0}>{t('whHub.allPhysical')}</option>
                <optgroup label={t('whHub.physical')}>{physical.map((w) => <option key={w.id} value={w.id}>{w.name}</option>)}</optgroup>
                {virtual.length > 0 && <optgroup label={t('whHub.virtualGroup')}>{virtual.map((w) => <option key={w.id} value={w.id}>{w.name}</option>)}</optgroup>}
              </select>
            </label>
          )}
          actions={(
            <>
              <button type="button" className="btn btn-primary" onClick={() => setOpenMove({ fromId: selected || undefined })}>{t('whHub.actions.move')}</button>
              <Link className="btn btn-ghost" to="/warehouse-inventory">{t('whHub.actions.receive')}</Link>
              <Link className="btn btn-ghost" to="/stock-opname">{t('whHub.actions.opname')}</Link>
              {isTenantAdminUser() && <Link className="btn btn-ghost" to={`/warehouse-hub/layout${selected ? `?wh=${selected}` : ''}`}>{t('whLayout.setup')}</Link>}
              <Link className="wh-text-link" to="/warehouse">{t('whHub.actions.oldMenu')} →</Link>
            </>
          )}
        />
      )}

      {selected > 0 && !stockLoading && !stockError && (stockByWarehouse.get(selected) ?? []).length === 0 && (
        <section className="card wh-empty-card" role="status">
          <div className="wh-empty-art" aria-hidden="true"><span /><span /><span /></div>
          <div>
            <h2>{t('whEmpty.hubTitle', { name: whName(selected) })}</h2>
            <p>{t('whEmpty.hubBody')}</p>
            <div className="wh-quick">
              <button type="button" className="btn btn-primary" onClick={() => setOpenMove({ toId: selected })}>{t('whEmpty.move')}</button>
              <Link className="btn btn-ghost" to="/warehouse-inventory">{t('whEmpty.receive')}</Link>
              <button type="button" className="btn btn-ghost" onClick={() => choose(0)}>{t('whEmpty.all')}</button>
            </div>
          </div>
        </section>
      )}

      <div className="wh-grid">
        <Section id="wh-schedule" title={t('whHub.scheduleTitle')} sub={t('whHub.scheduleSub')} aside={(
          <div className="wh-range ck-segment" role="group">
            {([2, 14] as const).map((r) => <button key={r} type="button" className={range === r ? 'active' : ''} aria-pressed={range === r} onClick={() => setRange(r)}>{r === 2 ? t('whHub.todayTomorrow') : t('whHub.next14')}</button>)}
          </div>
        )}>
          {scheduleQuery.isError ? <LoadError onRetry={() => void scheduleQuery.refetch()} /> : scheduleQuery.isLoading ? <p className="wh-muted">{t('whHub.loadingSchedule')}</p> : (
            <>
              {overdue.length > 0 && <ul className="wh-moves">{overdue.map(renderMovement)}</ul>}
              {upcoming.length > 0 ? <ul className="wh-moves">{upcoming.map(renderMovement)}</ul> : <p className="wh-empty">{range === 2 ? t('whHub.nothingSoon') : t('whHub.nothing14')}</p>}
            </>
          )}
        </Section>

        <Section id="wh-stock" title={t('whHub.stockTitle')} sub={selected ? whName(selected) : t('whHub.allPhysical')} aside={(
          <div className="ck-segment" role="group">
            <button type="button" className={stockTab === 'critical' ? 'active' : ''} aria-pressed={stockTab === 'critical'} onClick={() => { setStockTab('critical'); setShowAllStock(false); }}>{t('whHub.cards.critical')} <span className="ck-seg-count">{critical.length}</span></button>
            <button type="button" className={stockTab === 'low' ? 'active' : ''} aria-pressed={stockTab === 'low'} onClick={() => { setStockTab('low'); setShowAllStock(false); }}>{t('whHub.cards.low')} <span className="ck-seg-count">{low.length}</span></button>
          </div>
        )}>
          {stockError ? <LoadError onRetry={() => stockQueries.forEach((q) => void q.refetch())} /> : stockLoading ? <p className="wh-muted">{t('wording.loading')}</p> : (
            (stockTab === 'critical' ? critical : low).length === 0 ? <p className="wh-empty">{stockTab === 'critical' ? t('whHub.noCritical') : t('whHub.noLow')}</p> : (
              <>
                <ul className="wh-stock-list">
                  {(stockTab === 'critical' ? critical : low).slice(0, showAllStock ? 200 : STOCK_PREVIEW).map((r) => (
                    <li key={`${r.warehouse.id}-${r.bgId}`}>
                      <div className="wh-stock-main">
                        <div className="wh-stock-text">
                          <span className="wh-stock-name" title={r.name}>{r.name}</span>
                          {!selected && <span className="wh-muted">{r.warehouse.name}</span>}
                        </div>
                        <span className={`wh-level ${r.level}`}>{r.level === 'critical' ? t('whHub.empty') : t('whHub.stockOfMin', { stock: r.stock, min: r.min })}</span>
                        <div className="wh-stock-actions">
                          <button type="button" className="wh-mini" aria-expanded={openOther === r.bgId} onClick={() => setOpenOther(openOther === r.bgId ? null : r.bgId)}>{t('whHub.findElsewhere')}</button>
                          <Link className="wh-mini" to={`/inventory-detail?id=${r.barangId}`}>{t('whHub.openItem')}</Link>
                        </div>
                      </div>
                      {openOther === r.bgId && <OtherWarehouses row={r} warehouseId={r.warehouse.id} onMove={(p) => setOpenMove(p)} />}
                    </li>
                  ))}
                </ul>
                {(stockTab === 'critical' ? critical : low).length > STOCK_PREVIEW && (
                  <button type="button" className="wh-show-all" onClick={() => setShowAllStock((v) => !v)}>
                    {showAllStock ? t('whHub.showLess') : t('whHub.showAll', { count: (stockTab === 'critical' ? critical : low).length })}
                  </button>
                )}
              </>
            )
          )}
        </Section>
      </div>

      {!whQuery.isError && <HubMonitor {...monitorProps} parts={['panels']} />}

      {!whQuery.isError && selected > 0 && (
        <WarehouseMap
          warehouse={warehouses.find((w) => w.id === selected) ?? null}
          physical={physical}
          rows={stockByWarehouse.get(selected) ?? []}
          movements={movements}
          loading={stockLoading}
          onPick={choose}
          canEdit={isTenantAdminUser()}
        />
      )}

      <Section title={t('whHub.warehousesTitle')} sub={t('whHub.warehousesSub2', { count: physical.length })}>
        {whQuery.isLoading ? <p className="wh-muted">{t('wording.loading')}</p> : (
          <>
            <ul className="wh-wh-list">
              {physical.map((w) => (
                <li key={w.id} className={w.id === selected ? 'active' : ''}>
                  <button type="button" className="wh-wh-name" onClick={() => choose(w.id)} title={t('whHub.choose')}>
                    <b>{w.name}{dupNames.includes(w.name.toLowerCase()) && <span className="wh-badge warn">{t('whHub.dupBadge')}</span>}</b>
                    <span className="wh-muted">{[w.location, w.pic && `PIC ${w.pic}`].filter(Boolean).join(' · ') || '—'}</span>
                  </button>
                  <span className={`wh-wh-count${w.totalItems ? '' : ' zero'}`}>{t('whHub.itemTypes', { count: w.totalItems })}</span>
                  <div className="wh-wh-actions">
                    <Link className="wh-mini" to={`/warehouse-detail?id=${w.id}`}>{t('whHub.open')}</Link>
                    <button type="button" className="wh-mini" disabled={!w.totalItems} onClick={() => setOpenMove({ fromId: w.id })}>{t('whHub.moveFrom')}</button>
                  </div>
                </li>
              ))}
            </ul>
            {virtual.length > 0 && (
              <details className="wh-labels">
                <summary>{t('whHub.labelsSummary', { count: virtual.length, names: virtual.map((w) => w.name).join(', ') })}</summary>
                <ul className="wh-wh-list">
                  {virtual.map((w) => (
                    <li key={w.id} className={`virtual${w.id === selected ? ' active' : ''}`}>
                      <button type="button" className="wh-wh-name" onClick={() => choose(w.id)}><b>{w.name}<span className="wh-badge">{t('whHub.virtual')}</span></b><span className="wh-muted">{[w.location, w.pic && `PIC ${w.pic}`].filter(Boolean).join(' · ') || '—'}</span></button>
                      <span className={`wh-wh-count${w.totalItems ? '' : ' zero'}`}>{t('whHub.itemTypes', { count: w.totalItems })}</span>
                      <div className="wh-wh-actions"><Link className="wh-mini" to={`/warehouse-detail?id=${w.id}`}>{t('whHub.open')}</Link></div>
                    </li>
                  ))}
                </ul>
              </details>
            )}
          </>
        )}
      </Section>

      {(dupNames.length > 0 || emptyWarehouses.length > 0) && (
        <section className="wh-health-callout">
          <h2>{t('whHub.healthTitle')}</h2>
          <ul className="wh-health">
            {dupNames.length > 0 && <li className="warn">{t('whHub.health.dup', { names: dupNames.join(', ') })}</li>}
            {emptyWarehouses.length > 0 && <li>{t('whHub.health.empty', { count: emptyWarehouses.length, names: [...new Set(emptyWarehouses.map((w) => w.name))].slice(0, 5).join(', ') })}</li>}
          </ul>
        </section>
      )}

      {openMove && <MoveStockModal warehouses={warehouses} preset={openMove} onClose={() => setOpenMove(null)} />}
    </div>
  );
}
