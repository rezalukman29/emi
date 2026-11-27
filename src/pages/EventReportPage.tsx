import { useState } from 'react';
import { useQuery } from 'react-query';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { loadEvents } from '../lib/reportData';
import Pagination from '../components/Pagination';
import { useClientSort } from '../lib/useClientSort';
import DataToolbar from '../components/data/DataToolbar';
import { autoColumns } from '../lib/dataKit';

// Some events have a broken date_event on the server ("NaN-NaN-NaN"); fall back to event_start (UX review 2026-11-26).
function reportDate(...values: unknown[]) {
  const ok = values.map((v) => String(v ?? '').slice(0, 10)).find((v) => /^\d{4}-\d{2}-\d{2}$/.test(v));
  return ok ? new Date(`${ok}T12:00:00`).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' }) : '—';
}

export default function EventReportPage() {
  const { t } = useTranslation();
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const query = useQuery(['report-events'], loadEvents);
  const rows = (query.data || []).filter(row => `${row.name} ${row.address || ''}`.toLowerCase().includes(search.toLowerCase()));
  const dkColumns = autoColumns(rows as any[]);
  const dkSort = useClientSort(rows as any[], Object.fromEntries(dkColumns.map((c) => [c.key, c.value])));
  return <div className="page-content"><h2>{t('wording.eventSummary')}</h2><div className="oct-toolbar"><input aria-label={t('wording.searchEvents')} placeholder={t('wording.searchEvents')} value={search} onChange={e => { setSearch(e.target.value); setPage(1); }} /><DataToolbar rows={dkSort.sorted} columns={dkColumns} sort={{ key: dkSort.sortCol, asc: dkSort.sortAsc, onSort: dkSort.onSort }} name={t('dataKit.names.eventReport')} /></div>{query.isLoading ? <p>{t('wording.loading')}</p> : query.isError ? <p role="alert">{t('october.loadError')}</p> : <><div className="table-wrap"><table><thead><tr><th>{t('october.event')}</th><th>{t('october.date')}</th></tr></thead><tbody>{(dkSort.sorted as typeof rows).slice((page - 1) * 25, page * 25).map(row => <tr key={row.id}><td><Link to={`/event-summary?id=${row.id}`}>{String(row.name || row.description || row.id)}</Link></td><td>{reportDate(row.date_event, row.event_start)}</td></tr>)}</tbody></table></div><Pagination currentPage={page} total={rows.length} pageSize={25} onPage={setPage} /></>}</div>;
}
