import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from 'react-query';
import { useTranslation } from 'react-i18next';
import Drawer from '../Drawer';
import { buildEventIndex, fetchChanges, fetchCounts, onIndexProgress, stillOut, usageState, type EventUsage } from '../../lib/itemHistory';
import '../../itemHistory.css';

// Item history line (owner 2026-11-27). Opens from Warehouse Inventory → row → "History".
// Shows, newest first: upcoming bookings, every event that used this stock row (dates, qty, scanned out / back,
// late / partial / transferred), stock counts, and recorded stock changes. Data: src/lib/itemHistory.ts.

export interface HistoryItem { bgId: number; name: string; gudangId: number; warehouse: string; stock: number; unit?: string }
type Filter = 'all' | 'events' | 'counts' | 'changes';
type Entry =
  | { kind: 'event'; date: string; u: EventUsage }
  | { kind: 'count'; date: string; title: string; before: number; after: number; note: string; flag: string }
  | { kind: 'change'; date: string; qty: number; note: string; by: string };

export default function ItemHistoryDrawer({ item, onClose }: { item: HistoryItem | null; onClose: () => void }) {
  const { t } = useTranslation();
  return (
    <Drawer open={Boolean(item)} onClose={onClose} title={item?.name ?? ''} subtitle={item ? t('itemHistory.subtitle', { warehouse: item.warehouse, stock: item.stock }) : ''}>
      {item && <ItemHistoryTimeline bgIds={[item.bgId]} name={item.name} gudangId={item.gudangId} unit={item.unit} />}
    </Drawer>
  );
}

/** The history line itself — used by the drawer above and by the item detail panel (owner 2026-12-15: same history for
 *  warehouse, event and master items). `bgIds`: one stock row, or every warehouse row of a master item. */
export function ItemHistoryTimeline({ bgIds, name, gudangId, unit, compact = 0, onShowAll }: { bgIds: number[]; name: string; gudangId?: number; unit?: string; compact?: number; onShowAll?: () => void }) {
  const item = { bgId: bgIds[0] ?? 0, name, gudangId: gudangId ?? 0, unit };
  const { t, i18n } = useTranslation();
  const [filter, setFilter] = useState<Filter>('all');
  const [progress, setProgress] = useState({ done: 0, total: 0 });
  useEffect(() => onIndexProgress(setProgress), []);
  const index = useQuery(['itemHistoryIndex'], buildEventIndex, { enabled: bgIds.length > 0, staleTime: 10 * 60_000, cacheTime: 30 * 60_000, refetchOnWindowFocus: false });
  const counts = useQuery(['itemHistoryCounts', item.name, item.gudangId], () => fetchCounts(item.name, item.gudangId), { enabled: Boolean(item.gudangId), staleTime: 5 * 60_000 });
  const changes = useQuery(['itemHistoryChanges', bgIds.join(',')], async () => (await Promise.all(bgIds.map(fetchChanges))).flat(), { enabled: bgIds.length > 0, staleTime: 5 * 60_000 });
  const today = new Date().toLocaleDateString('en-CA');
  const locale = i18n.language === 'id' ? 'id-ID' : 'en-GB';
  const fmt = (iso: string) => (iso ? new Date(`${iso.slice(0, 10)}T12:00:00`).toLocaleDateString(locale, { day: 'numeric', month: 'short', year: 'numeric' }) : '—');
  const fmtShort = (iso: string) => (iso ? new Date(iso.length > 10 ? iso : `${iso}T12:00:00`).toLocaleDateString(locale, { day: 'numeric', month: 'short' }) : '');

  const key = bgIds.join(',');
  const usages = useMemo(() => (index.data ? key.split(',').flatMap((id) => index.data?.[Number(id)] ?? []).sort((a, b) => (b.start || b.loadIn || '').localeCompare(a.start || a.loadIn || '')) : []), [key, index.data]);
  const entries = useMemo<Entry[]>(() => {
    const list: Entry[] = [];
    if (filter === 'all' || filter === 'events') usages.forEach((u) => list.push({ kind: 'event', date: u.start || u.loadIn || u.end, u }));
    if (filter === 'all' || filter === 'counts') (counts.data ?? []).forEach((c) => list.push({ kind: 'count', date: c.at, title: c.period, before: c.before, after: c.after, note: [c.condition, c.notes].filter(Boolean).join(' · '), flag: c.flag }));
    if (filter === 'all' || filter === 'changes') (changes.data ?? []).forEach((c) => list.push({ kind: 'change', date: c.at.slice(0, 10), qty: c.qty, note: c.note, by: c.by }));
    return list.sort((a, b) => b.date.localeCompare(a.date));
  }, [usages, counts.data, changes.data, filter]);

  const upcoming = entries.filter((e) => e.kind === 'event' && e.date > today);
  const past = entries.filter((e) => !(e.kind === 'event' && e.date > today));
  const groups = useMemo(() => {
    const map = new Map<string, Entry[]>();
    for (const e of past) { const k = e.date ? e.date.slice(0, 7) : 'nodate'; map.set(k, [...(map.get(k) ?? []), e]); }
    return [...map.entries()];
  }, [past]);
  const now = usages.find((u) => stillOut(u) > 0 && ['out', 'late', 'partial'].includes(usageState(u, today)));
  const lastUsed = usages.find((u) => (u.start || u.loadIn) && (u.start || u.loadIn) <= today);
  const nextBooked = [...usages].reverse().find((u) => (u.start || u.loadIn) > today);
  const totalLent = usages.reduce((a, u) => a + u.qty, 0);
  const monthLabel = (k: string) => (k === 'nodate' ? t('itemHistory.noDate') : new Date(`${k}-15T12:00:00`).toLocaleDateString(locale, { month: 'long', year: 'numeric' }));

  const renderEntry = (e: Entry, i: number) => {
    if (e.kind === 'event') {
      const u = e.u; const st = usageState(u, today);
      return (
        <li key={`e${u.eventId}-${i}`} className={`ih-entry ev st-${st}`} style={{ animationDelay: `${Math.min(i, 12) * 40}ms` }}>
          <span className="ih-dot" aria-hidden="true" />
          <div className="ih-body">
            <div className="ih-top">
              <Link to={`/event-detail?id=${u.eventId}`} className="ih-title">{u.eventName}</Link>
              <span className={`ih-chip st-${st}`}>{t(`itemHistory.state.${st}`)}</span>
            </div>
            <span className="ih-when">{u.start || u.loadIn ? `${fmt(u.loadIn || u.start)}${u.end && u.end !== (u.loadIn || u.start) ? ` → ${fmt(u.end)}` : ''}` : t('itemHistory.noDate')}</span>
            <div className="ih-meta">
              <span>{t('itemHistory.qty', { count: u.qty, unit: item?.unit || 'pcs' })}</span>
              <span className={u.scanOut >= u.qty && u.qty ? 'ok' : ''}>{t('itemHistory.out', { n: u.scanOut, total: u.qty })}{u.scanOutAt ? ` · ${fmtShort(u.scanOutAt)}` : ''}</span>
              <span className={u.scanIn >= u.qty && u.qty ? 'ok' : ''}>{t('itemHistory.back', { n: u.scanIn, total: u.qty })}{u.scanInAt ? ` · ${fmtShort(u.scanInAt)}` : ''}</span>
              {u.transferredIn && <span>{t('itemHistory.fromOther')}</span>}
            </div>
          </div>
        </li>
      );
    }
    if (e.kind === 'count') {
      const diff = e.after - e.before;
      return (
        <li key={`c${i}`} className="ih-entry count" style={{ animationDelay: `${Math.min(i, 12) * 40}ms` }}>
          <span className="ih-dot" aria-hidden="true" />
          <div className="ih-body">
            <div className="ih-top"><span className="ih-title plain">{t('itemHistory.count', { period: e.title })}</span><span className={`ih-chip ${e.flag === 'draft' ? 'st-planned' : 'st-back'}`}>{e.flag}</span></div>
            <span className="ih-when">{fmt(e.date)}</span>
            <div className="ih-meta"><span>{e.before} → <b>{e.after}</b> <em className={diff < 0 ? 'neg' : diff > 0 ? 'pos' : ''}>({diff > 0 ? '+' : ''}{diff})</em></span>{e.note && <span>{e.note}</span>}</div>
          </div>
        </li>
      );
    }
    return (
      <li key={`h${i}`} className="ih-entry change" style={{ animationDelay: `${Math.min(i, 12) * 40}ms` }}>
        <span className="ih-dot" aria-hidden="true" />
        <div className="ih-body">
          <div className="ih-top"><span className="ih-title plain">{e.note || t('itemHistory.change')}</span><span className="ih-chip">{e.qty > 0 ? `+${e.qty}` : e.qty}</span></div>
          <span className="ih-when">{fmt(e.date)}{e.by ? ` · ${e.by}` : ''}</span>
        </div>
      </li>
    );
  };

  const loadError = <p className="ih-empty" role="alert">{t('whHub.loadError')} <button type="button" className="ih-all" onClick={() => void index.refetch()}>{t('whHub.retry')}</button></p>;
  if (compact) {
    const recent = entries.slice(0, compact);
    return index.isError ? loadError : index.isLoading ? <p className="ih-empty">{t('itemHistory.loading', { done: progress.done, total: progress.total || '…' })}</p> : recent.length === 0 ? <p className="ih-empty">{t('itemHistory.empty')}</p> : (<>
      <ol className="ih-line">{recent.map(renderEntry)}</ol>
      {entries.length > compact && onShowAll && <button type="button" className="ih-all" onClick={onShowAll}>{t('itemPanel.showAll', { count: entries.length })}</button>}
    </>);
  }
  return (
    <>
        <div className="ih">
          <div className="ih-summary">
            <div><b>{index.isError ? '—' : index.isLoading ? '…' : usages.length}</b><span>{t('itemHistory.events')}</span></div>
            <div><b>{index.isError ? '—' : index.isLoading ? '…' : totalLent}</b><span>{t('itemHistory.lent')}</span></div>
            <div><b>{index.isError ? '—' : index.isLoading ? '…' : lastUsed ? fmtShort(lastUsed.start || lastUsed.loadIn) : '—'}</b><span>{t('itemHistory.lastUsed')}</span></div>
            <div><b>{index.isError ? '—' : index.isLoading ? '…' : nextBooked ? fmtShort(nextBooked.loadIn || nextBooked.start) : '—'}</b><span>{t('itemHistory.next')}</span></div>
          </div>
          {now && <p className={`ih-now st-${usageState(now, today)}`}>{t(usageState(now, today) === 'late' ? 'itemHistory.nowLate' : 'itemHistory.nowOut', { event: now.eventName, qty: stillOut(now), date: fmt(now.end) })}</p>}

          <div className="ck-segment ih-filter" role="group">
            {(['all', 'events', 'counts', 'changes'] as Filter[]).map((f) => <button key={f} type="button" className={filter === f ? 'active' : ''} aria-pressed={filter === f} onClick={() => setFilter(f)}>{t(`itemHistory.filter.${f}`)}</button>)}
          </div>

          {index.isError ? loadError : index.isLoading ? (
            <div className="ih-loading" role="status">
              <span>{t('itemHistory.loading', { done: progress.done, total: progress.total || '…' })}</span>
              <div className="ih-bar"><i style={{ width: `${progress.total ? (progress.done / progress.total) * 100 : 5}%` }} /></div>
              <small>{t('itemHistory.loadingHint')}</small>
            </div>
          ) : entries.length === 0 ? (
            <p className="ih-empty">{t('itemHistory.empty')}</p>
          ) : (
            <>
              {upcoming.length > 0 && (
                <section className="ih-group">
                  <h4>{t('itemHistory.upcoming')}</h4>
                  <ol className="ih-line">{[...upcoming].reverse().map(renderEntry)}</ol>
                </section>
              )}
              {groups.map(([k, list]) => (
                <section key={k} className="ih-group">
                  <h4>{monthLabel(k)}</h4>
                  <ol className="ih-line">{list.map(renderEntry)}</ol>
                </section>
              ))}
            </>
          )}
          <p className="ih-foot">{t('itemHistory.foot')}</p>
        </div>
    </>
  );
}
