import { useEffect, useMemo } from 'react';
import { Link, Navigate, useLocation, useSearchParams } from 'react-router-dom';
import { useQuery } from 'react-query';
import { useTranslation } from 'react-i18next';
import LayoutThumb from '../components/warehouse/LayoutThumb';
import WarehouseMap from '../components/warehouse/WarehouseMap';
import { fetchSchedule, fetchWarehouseStock, fetchWarehouses } from '../lib/warehouseHub';
import { metrics, useAllLayouts } from '../lib/warehouseLayout';
import { isTenantAdminUser } from '../lib/tenantUser';
import '../warehouseHub.css';
import '../warehouseLayout.css';
import { sweepOrphanImages } from '../lib/layoutImages';

// Warehouse Layout (owner 2026-11-27: "layouting is better as its own menu, not tied to Warehouse Hub").
// One place for floor plans: every physical warehouse with a small picture of its plan and its status, and the
// live map of the selected one (stock heatmap, issues, pick route, item search). Editor: /warehouse-layout/edit.
// PREVIEW: layouts are stored in this browser until the API in docs/api-backlog.md §16 exists.

export default function WarehouseLayoutsPage() {
  useEffect(() => { void sweepOrphanImages(); }, []); // review 2026-12-02: free photos of deleted blocks
  const { t, i18n } = useTranslation();
  const [params, setParams] = useSearchParams();
  const layouts = useAllLayouts();
  const admin = isTenantAdminUser();
  const whQuery = useQuery(['whHubWarehouses'], fetchWarehouses, { staleTime: 60_000 });
  const physical = useMemo(() => (whQuery.data ?? []).filter((w) => !w.virtual), [whQuery.data]);
  // warehouses with a plan first, then the biggest
  const sorted = useMemo(() => [...physical].sort((a, b) => Number(Boolean(layouts[b.id])) - Number(Boolean(layouts[a.id])) || b.totalItems - a.totalItems), [physical, layouts]);
  const selectedId = Number(params.get('wh')) || sorted[0]?.id || 0;
  const selected = physical.find((w) => w.id === selectedId) ?? null;
  const stock = useQuery(['whHubStock', selectedId], () => fetchWarehouseStock(selectedId), { enabled: selectedId > 0, staleTime: 60_000 });
  const schedule = useQuery(['whHubSchedule', 14], () => fetchSchedule(14), { staleTime: 60_000 });
  const locale = i18n.language === 'id' ? 'id-ID' : 'en-GB';
  const withPlan = physical.filter((w) => layouts[w.id]).length;

  return (
    <div className="wlx-page">
      <header className="wlx-head">
        <div>
          <h1 className="page-title" style={{ margin: 0 }}>{t('wlx.title')}</h1>
          <p className="wh-sub">{t('wlx.subtitle')}</p>
        </div>
        <div className="wlx-head-meta">
          <span className="ck-preview-badge" title={t('whLayout.previewHint')}>{t('whLayout.previewBadge')}</span>
          <span className="wh-muted">{t('wlx.progress', { done: withPlan, total: physical.length })}</span>
        </div>
      </header>

      {whQuery.isLoading ? <p className="wh-muted">{t('wording.loading')}</p> : (
        <div className="wlx-body">
          <nav className="wlx-list" aria-label={t('wlx.listAria')}>
            {[{ key: 'with', list: sorted.filter((w) => layouts[w.id]) }, { key: 'without', list: sorted.filter((w) => !layouts[w.id]) }].filter((g) => g.list.length).map((g) => (
              <div key={g.key} className="wlx-group">
                <h3>{t(`wlx.group.${g.key}`, { count: g.list.length })}</h3>
                {g.list.map((w) => {
                  const l = layouts[w.id];
                  const m = l ? metrics(l) : null;
                  return (
                    <button key={w.id} type="button" className={`wlx-card${w.id === selectedId ? ' on' : ''}${l ? '' : ' empty'}`} aria-current={w.id === selectedId} onClick={() => setParams({ wh: String(w.id) })}>
                      {l && <div className="wlx-thumb-wrap"><LayoutThumb layout={l} /></div>}
                      <div className="wlx-card-text">
                        <b>{w.name}</b>
                        <span>{m ? t('wlx.stats', { racks: m.racks, slots: m.slots }) : t('wlx.items', { count: w.totalItems })}</span>
                        {l?.updatedAt && <small>{t('wlx.updated', { when: new Date(l.updatedAt).toLocaleDateString(locale, { day: 'numeric', month: 'short' }) })}</small>}
                      </div>
                    </button>
                  );
                })}
              </div>
            ))}
          </nav>

          <main className="wlx-main">
            {selected && (
              <>
                <div className="wlx-main-head">
                  <div>
                    <h2>{selected.name}</h2>
                    <span className="wh-muted">{[selected.location, selected.pic && `PIC ${selected.pic}`].filter(Boolean).join(' · ')}</span>
                  </div>
                  <div className="wh-quick">
                    <Link className="btn btn-ghost" to={`/warehouse-hub`} onClick={() => { try { localStorage.setItem('emi.whHub.warehouse.v1', String(selected.id)); } catch { /* ignore */ } }}>{t('wlx.openHub')}</Link>
                    {admin && <Link className="btn btn-primary" to={`/warehouse-layout/edit?wh=${selected.id}`}>{layouts[selected.id] ? t('whLayout.map.edit') : t('whLayout.map.create')}</Link>}
                  </div>
                </div>
                {selected.totalItems === 0 && <p className="wl-note">{t('wlx.emptyWarehouse')}</p>}
                <WarehouseMap warehouse={selected} physical={physical} rows={stock.data ?? []} movements={schedule.data ?? []} loading={stock.isLoading} onPick={(id) => setParams({ wh: String(id) })} canEdit={admin} embedded />
              </>
            )}
          </main>
        </div>
      )}
    </div>
  );
}

/** Old address /warehouse-hub/layout?wh= (before the menu was split out) → the editor's new address. */
export function LegacyLayoutRedirect() {
  const { search } = useLocation();
  return <Navigate to={`/warehouse-layout/edit${search}`} replace />;
}
