import { useMemo } from 'react';
import { Link, Navigate, useLocation, useSearchParams } from 'react-router-dom';
import { useQuery } from 'react-query';
import { useTranslation } from 'react-i18next';
import WarehouseMap from '../components/warehouse/WarehouseMap';
import { fetchSchedule } from '../lib/warehouseHub';
import useGetWarehouseLayouts from '../hooks/api/useGetWarehouseLayouts';
import { warehouseFromApi } from '../lib/warehouseLayoutApi';
import { getPhotoUrl } from '../utils/function';
import { isTenantAdminUser } from '../lib/tenantUser';
import '../warehouseHub.css';
import '../warehouseLayout.css';

// Warehouse Layout (owner 2026-11-27: "layouting is better as its own menu, not tied to Warehouse Hub").
// One place for floor plans: every physical warehouse with a small picture of its plan and its status, and the
// live map of the selected one (stock heatmap, issues, pick route, item search). Editor: /warehouse-layout/edit.
// Layout readiness and thumbnails come from the Warehouse Layout API.

export default function WarehouseLayoutsPage() {
  const { t, i18n } = useTranslation();
  const [params, setParams] = useSearchParams();
  const admin = isTenantAdminUser();
  const whQuery = useGetWarehouseLayouts({ options: { staleTime: 30_000 } });
  const summaries = useMemo(() => whQuery.data?.data.data ?? [], [whQuery.data]);
  const byId = useMemo(() => new Map(summaries.map((w) => [w.warehouse_id, w])), [summaries]);
  const physical = useMemo(() => summaries.map(warehouseFromApi), [summaries]);
  // warehouses with a plan first, then the biggest
  const sorted = useMemo(() => [...physical].sort((a, b) => Number(Boolean(byId.get(b.id)?.has_layout)) - Number(Boolean(byId.get(a.id)?.has_layout)) || b.totalItems - a.totalItems), [physical, byId]);
  const selectedId = Number(params.get('wh')) || sorted[0]?.id || 0;
  const selected = physical.find((w) => w.id === selectedId) ?? null;
  const schedule = useQuery(['whHubSchedule', 14], () => fetchSchedule(14), { staleTime: 60_000 });
  const locale = i18n.language === 'id' ? 'id-ID' : 'en-GB';
  const summary = whQuery.data?.data.summary;

  return (
    <div className="wlx-page">
      <header className="wlx-head">
        <div>
          <h1 className="page-title" style={{ margin: 0 }}>{t('wlx.title')}</h1>
          <p className="wh-sub">{t('wlx.subtitle')}</p>
        </div>
        <div className="wlx-head-meta">
          <span className="wh-muted">{t('wlx.progress', { done: summary?.with_layout ?? 0, total: summary?.total_warehouses ?? 0 })}</span>
        </div>
      </header>

      {whQuery.isError ? <p className="wh-error" role="alert">{t('whHub.loadError')} <button className="btn btn-ghost" onClick={() => void whQuery.refetch()}>{t('whHub.retry')}</button></p> : whQuery.isLoading ? <p className="wh-muted">{t('wording.loading')}</p> : (
        <div className="wlx-body">
          {physical.length === 0 && <p className="wh-muted">{t('integration.noWarehouses')}</p>}
          <nav className="wlx-list" aria-label={t('wlx.listAria')}>
            {[{ key: 'with', list: sorted.filter((w) => byId.get(w.id)?.has_layout) }, { key: 'without', list: sorted.filter((w) => !byId.get(w.id)?.has_layout) }].filter((g) => g.list.length).map((g) => (
              <div key={g.key} className="wlx-group">
                <h3>{t(`wlx.group.${g.key}`, { count: g.list.length })}</h3>
                {g.list.map((w) => {
                  const info = byId.get(w.id)!;
                  const l = info.has_layout;
                  return (
                    <button key={w.id} type="button" className={`wlx-card${w.id === selectedId ? ' on' : ''}${l ? '' : ' empty'}`} aria-current={w.id === selectedId} onClick={() => setParams({ wh: String(w.id) })}>
                      {info.thumbnail_url && <div className="wlx-thumb-wrap"><img src={getPhotoUrl(info.thumbnail_url)} alt="" style={{ width: '100%', height: '100%', objectFit: 'contain' }} /></div>}
                      <div className="wlx-card-text">
                        <b>{w.name}</b>
                        <span>{l ? t('wlx.stats', { racks: info.rack_count, slots: info.slot_count }) : t('wlx.items', { count: w.totalItems })}</span>
                        {info.updated_at && <small>{t('wlx.updated', { when: new Date(info.updated_at!).toLocaleDateString(locale, { day: 'numeric', month: 'short' }) })}</small>}
                      </div>
                    </button>
                  );
                })}
              </div>
            ))}
          </nav>

          <main className="wlx-main">
            {!selected && physical.length > 0 && <p className="wh-muted">{t('integration.noWarehouses')}</p>}
            {selected && (
              <>
                <div className="wlx-main-head">
                  <div>
                    <h2>{selected.name}</h2>
                    <span className="wh-muted">{[selected.location, selected.pic && `PIC ${selected.pic}`].filter(Boolean).join(' · ')}</span>
                  </div>
                  <div className="wh-quick">
                    <Link className="btn btn-ghost" to={`/warehouse-hub`} onClick={() => { try { localStorage.setItem('emi.whHub.warehouse.v1', String(selected.id)); } catch { /* ignore */ } }}>{t('wlx.openHub')}</Link>
                    {admin && <Link className="btn btn-primary" to={`/warehouse-layout/edit?wh=${selected.id}`}>{byId.get(selected.id)?.has_layout ? t('whLayout.map.edit') : t('whLayout.map.create')}</Link>}
                  </div>
                </div>
                {selected.totalItems === 0 && <p className="wl-note">{t('wlx.emptyWarehouse')}</p>}
                <WarehouseMap warehouse={selected} physical={physical} rows={[]} movements={schedule.data ?? []} loading={false} onPick={(id) => setParams({ wh: String(id) })} canEdit={admin} embedded />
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
