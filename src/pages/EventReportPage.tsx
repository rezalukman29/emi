import { useMemo, useState } from 'react';
import { useQuery } from 'react-query';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { loadEvents } from '../lib/reportData';
import Pagination from '../components/Pagination';
import { exportCsv } from '../lib/dataKit';
import { LIFECYCLE_STATUSES, type LifecycleStatus } from '../lib/eventLifecycle';
import '../eventReport.css';

// Event Summary list (owner 2026-12-15, head-of-product pass). Before: a bare table of links + dates.
// Now it answers "which event report should I look at?": KPIs, lifecycle filter with counts, attention flag
// (event over but units not back), and per event: date, place, PIC, items, scan out / back progress.
type Row = { id: number; name?: string; description?: string; event_start?: string; event_end?: string; date_event?: string; address?: string; PIC?: string; images?: string;
  lifecycle_status?: string; total_items?: number; scan_in_total?: number; scan_out_total?: number };
type Sort = 'dateDesc' | 'dateAsc' | 'name' | 'items';
type Filter = 'all' | 'attention' | LifecycleStatus;

const iso = (...v: unknown[]) => v.map((x) => String(x ?? '').slice(0, 10)).find((x) => /^\d{4}-\d{2}-\d{2}$/.test(x)) ?? '';
const today = () => new Date().toLocaleDateString('en-CA');
// scanMovement.ts: scan_in = units sent to the event, scan_out = units back in the warehouse.
const sent = (r: Row) => r.scan_in_total ?? 0;
const returned = (r: Row) => r.scan_out_total ?? 0;
export const needsAttention = (r: Row, now: string) => { const end = iso(r.event_end, r.event_start); return Boolean(end && end < now && sent(r) > returned(r) && r.lifecycle_status !== 'returned-completed'); };

export default function EventReportPage() {
  const { t, i18n } = useTranslation();
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<Filter>('all');
  const [sort, setSort] = useState<Sort>('dateDesc');
  const [page, setPage] = useState(1);
  const query = useQuery(['report-events'], loadEvents);
  const now = today();
  const locale = i18n.language === 'id' ? 'id-ID' : 'en-GB';
  const all = (query.data ?? []) as Row[];

  const counts = useMemo(() => {
    const c: Record<string, number> = { all: all.length, attention: all.filter((r) => needsAttention(r, now)).length };
    LIFECYCLE_STATUSES.forEach((s) => { c[s] = all.filter((r) => r.lifecycle_status === s).length; });
    return c;
  }, [all, now]);
  const kpi = useMemo(() => {
    const in30 = new Date(Date.now() + 30 * 864e5).toLocaleDateString('en-CA');
    return {
      running: all.filter((r) => r.lifecycle_status === 'on-going').length,
      next30: all.filter((r) => { const s = iso(r.event_start, r.date_event); return s >= now && s <= in30; }).length,
      attention: counts.attention,
      out: all.reduce((a, r) => a + Math.max(0, sent(r) - returned(r)), 0),
    };
  }, [all, now, counts.attention]);

  const rows = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = all.filter((r) => (filter === 'all' ? true : filter === 'attention' ? needsAttention(r, now) : r.lifecycle_status === filter))
      .filter((r) => !q || `${r.name ?? ''} ${r.address ?? ''} ${r.PIC ?? ''}`.toLowerCase().includes(q));
    const d = (r: Row) => iso(r.event_start, r.date_event);
    return [...list].sort((a, b) => sort === 'dateAsc' ? d(a).localeCompare(d(b)) : sort === 'name' ? String(a.name ?? '').localeCompare(String(b.name ?? '')) : sort === 'items' ? (b.total_items ?? 0) - (a.total_items ?? 0) : d(b).localeCompare(d(a)));
  }, [all, filter, search, sort, now]);

  const dayOf = (s: string) => (s ? new Date(`${s}T12:00:00`) : null);
  const range = (r: Row) => {
    const s = iso(r.event_start, r.date_event), e = iso(r.event_end); if (!s) return t('evSum.noDate');
    const f = (x: string, y = true) => dayOf(x)!.toLocaleDateString(locale, { day: 'numeric', month: 'short', ...(y ? { year: 'numeric' } : {}) });
    return e && e !== s ? `${f(s, s.slice(0, 4) !== e.slice(0, 4))} – ${f(e)}` : f(s);
  };
  const when = (r: Row) => {
    const s = iso(r.event_start, r.date_event); if (!s) return '';
    const days = Math.round((Date.parse(`${s}T12:00:00`) - Date.parse(`${now}T12:00:00`)) / 864e5);
    const e = iso(r.event_end) || s;
    if (s <= now && e >= now) return t('evSum.today');
    return days > 0 ? t('evSum.inDays', { count: days }) : t('evSum.daysAgo', { count: Math.abs(Math.round((Date.parse(`${e}T12:00:00`) - Date.parse(`${now}T12:00:00`)) / 864e5)) });
  };
  const pageRows = rows.slice((page - 1) * 20, page * 20);
  const chips: Filter[] = ['all', 'attention', ...LIFECYCLE_STATUSES.filter((s) => counts[s] > 0)];

  return (
    <div className="page-content ers">
      <header className="ers-head">
        <div><h2>{t('wording.eventSummary')}</h2><p>{t('evSum.subtitle')}</p></div>
        <button type="button" className="btn btn-ghost" disabled={!rows.length} onClick={() => exportCsv(rows, [
          { key: 'name', label: 'Event', value: (r: Row) => r.name ?? '' }, { key: 'start', label: 'Start', value: (r: Row) => iso(r.event_start, r.date_event) }, { key: 'end', label: 'End', value: (r: Row) => iso(r.event_end) },
          { key: 'place', label: 'Location', value: (r: Row) => r.address ?? '' }, { key: 'pic', label: 'PIC', value: (r: Row) => r.PIC ?? '' }, { key: 'status', label: 'Status', value: (r: Row) => r.lifecycle_status ?? '' },
          { key: 'items', label: 'Items', value: (r: Row) => r.total_items ?? 0 }, { key: 'out', label: 'Sent to event', value: sent }, { key: 'in', label: 'Back in warehouse', value: returned },
        ], 'event-summary')}>{t('evSum.export')}</button>
      </header>

      <div className="ers-kpis">
        <button type="button" className="ers-kpi" onClick={() => { setFilter('on-going'); setPage(1); }}><span>{t('evSum.kpi.running')}</span><b>{query.isLoading ? '…' : kpi.running}</b></button>
        <div className="ers-kpi"><span>{t('evSum.kpi.next30')}</span><b>{query.isLoading ? '…' : kpi.next30}</b></div>
        <button type="button" className={`ers-kpi${kpi.attention ? ' warn' : ''}`} onClick={() => { setFilter('attention'); setPage(1); }}><span>{t('evSum.kpi.attention')}</span><b>{query.isLoading ? '…' : kpi.attention}</b><small>{t('evSum.kpi.attentionHint')}</small></button>
        <div className="ers-kpi"><span>{t('evSum.kpi.out')}</span><b>{query.isLoading ? '…' : kpi.out}</b><small>{t('evSum.kpi.outHint')}</small></div>
      </div>

      <div className="ers-tools">
        <input type="search" className="ers-search" value={search} placeholder={t('evSum.search')} aria-label={t('evSum.search')} onChange={(e) => { setSearch(e.target.value); setPage(1); }} />
        <select aria-label={t('evSum.sort')} value={sort} onChange={(e) => setSort(e.target.value as Sort)}>{(['dateDesc', 'dateAsc', 'name', 'items'] as Sort[]).map((s) => <option key={s} value={s}>{t(`evSum.sortBy.${s}`)}</option>)}</select>
      </div>
      <div className="ers-chips" role="tablist">
        {chips.map((f) => <button key={f} type="button" role="tab" aria-selected={filter === f} className={`${filter === f ? 'on' : ''}${f === 'attention' && counts.attention ? ' warn' : ''}`} onClick={() => { setFilter(f); setPage(1); }}>{f === 'all' ? t('evSum.all') : f === 'attention' ? t('evSum.attention') : t(`lifecycle.${f}`)}<i>{counts[f] ?? 0}</i></button>)}
      </div>

      {query.isLoading ? <div className="ers-list">{[0, 1, 2, 3].map((i) => <div key={i} className="ers-row skel" />)}</div>
        : query.isError ? <p role="alert" className="ers-empty">{t('october.loadError')} <button type="button" className="ts-link" onClick={() => void query.refetch()}>{t('evSum.retry')}</button></p>
        : rows.length === 0 ? <p className="ers-empty">{t('evSum.empty')}</p> : (
          <>
            <ul className="ers-list">
              {pageRows.map((r) => {
                const s = iso(r.event_start, r.date_event); const d = dayOf(s);
                const items = r.total_items ?? 0, out = sent(r), back = returned(r);
                const attention = needsAttention(r, now);
                return (
                  <li key={r.id}>
                    <Link to={`/event-summary?id=${r.id}`} className="ers-row">
                      <span className="ers-date">{d ? <><b>{d.getDate()}</b><small>{d.toLocaleDateString(locale, { month: 'short' })}</small><small>{d.getFullYear()}</small></> : <small>—</small>}</span>
                      <span className="ers-main">
                        <span className="ers-title"><b>{String(r.name || r.description || `#${r.id}`).trim()}</b>{r.lifecycle_status && <em className={`ers-st st-${r.lifecycle_status}`}>{t(`lifecycle.${r.lifecycle_status}`)}</em>}{attention && <em className="ers-st warn">{t('evSum.attentionShort', { count: out - back })}</em>}</span>
                        <span className="ers-meta">{range(r)}{when(r) && <> · {when(r)}</>}{r.address && <> · {r.address}</>}{r.PIC && <> · PIC {r.PIC}</>}</span>
                      </span>
                      <span className="ers-progress">
                        <span className="ers-items"><b>{items}</b> {t('evSum.items', { count: items })}</span>
                        {items > 0 && (out > 0 || back > 0) ? <>
                          <span className="ers-bar" title={t('evSum.outOf', { n: out, total: items })}><i style={{ width: `${Math.min(100, (out / items) * 100)}%` }} /></span>
                          <span className="ers-bar back" title={t('evSum.backOf', { n: back, total: items })}><i style={{ width: `${Math.min(100, (back / items) * 100)}%` }} /></span>
                          <small>{t('evSum.outBack', { out, back })}</small>
                        </> : <small>{items ? t('evSum.notScanned') : t('evSum.noItems')}</small>}
                      </span>
                      <span className="ers-go" aria-hidden="true">›</span>
                    </Link>
                  </li>
                );
              })}
            </ul>
            <Pagination currentPage={page} total={rows.length} pageSize={20} onPage={setPage} />
          </>
        )}
    </div>
  );
}
