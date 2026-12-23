import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { toast } from 'react-toastify';
import { rupiah } from '../lib/financeStore';
import { isTenantAdminUser } from '../lib/tenantUser';
import useGetProjectFinance from '../hooks/api/useGetProjectFinance';
import useGetProjectFinanceExport from '../hooks/api/useGetProjectFinanceExport';
import type { FinanceFilter, FinanceSort } from '../hooks/api/projectFinanceContract';
import '../finance.css';

const FILTERS = { all: 'ALL', receivable: 'TO_COLLECT', overdue: 'OVERDUE', nocontract: 'NO_CONTRACT' } as const;
const SORTS: FinanceSort[] = ['event_start', 'event_name', 'lifecycle_status', 'contract_value', 'total_cost', 'margin', 'invoiced_total', 'paid_total', 'outstanding_total', 'overdue_total'];
export default function FinancePage() {
  const { t, i18n } = useTranslation();
  const admin = isTenantAdminUser();
  const [filter, setFilter] = useState<FinanceFilter>('ALL');
  const [q, setQ] = useState('');
  const [page, setPage] = useState(1);
  const [sortBy, setSortBy] = useState<FinanceSort>('event_start');
  const [sort, setSort] = useState<'ASC' | 'DESC'>('DESC');
  const params = { search: q.trim() || undefined, filter, sort_by: sortBy, sort };
  const query = useGetProjectFinance({ params: { ...params, page, limit: 20 }, options: { enabled: admin, staleTime: 30_000 } });
  const csv = useGetProjectFinanceExport();
  const data = query.data?.data;
  const totals = data?.summary;
  const counts = data?.counts;
  const locale = i18n.language === 'id' ? 'id-ID' : 'en-GB';
  const fmt = (iso: string) => iso ? new Date(`${iso.slice(0, 10)}T12:00:00`).toLocaleDateString(locale, { day: 'numeric', month: 'short', year: 'numeric' }) : '—';
  async function download() {
    try {
      const blob = await csv.mutateAsync(params);
      const url = URL.createObjectURL(blob); const a = document.createElement('a');
      a.href = url; a.download = 'project-finance.csv'; a.click(); setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch { toast.error(t('integration.exportError')); }
  }
  if (!admin) return <div className="card fin-denied"><h1 className="page-title">{t('fin.title')}</h1><p>{t('fin.adminOnly')}</p></div>;
  return (
    <div className="fin-page">
      <header className="fin-head"><div><h1 className="page-title" style={{ margin: 0 }}>{t('fin.title')}</h1><p className="fin-sub">{t('fin.subtitle')}</p></div></header>
      <div className="fin-cards" aria-busy={query.isFetching}>
        <div className="fin-card"><span>{t('fin.kpi.dueSoon')}</span><b>{totals ? rupiah(totals.due_in_7_days) : '—'}</b></div>
        <div className={`fin-card${totals && totals.overdue_total > 0 ? ' neg' : ''}`}><span>{t('fin.kpi.overdue')}</span><b>{totals ? rupiah(totals.overdue_total) : '—'}</b></div>
        <div className="fin-card"><span>{t('fin.kpi.outstanding')}</span><b>{totals ? rupiah(totals.outstanding_total) : '—'}</b></div>
        <div className={`fin-card ${totals && totals.margin_total < 0 ? 'neg' : 'pos'}`}><span>{t('fin.kpi.margin')}</span><b>{totals?.margin_event_count ? `${totals.average_margin_percentage}%` : '—'}</b><small>{totals?.margin_event_count ? rupiah(totals.margin_total) : totals ? t('fin.kpi.noContracts') : '—'}</small></div>
      </div>
      <div className="fin-toolbar">
        <div className="ck-segment" role="group">
          {Object.entries(FILTERS).map(([label, value]) => <button key={value} type="button" className={filter === value ? 'active' : ''} aria-pressed={filter === value} onClick={() => { setFilter(value); setPage(1); }}>{t(`fin.filter.${label}`)} <span className="ck-seg-count">{counts ? counts[value === 'ALL' ? 'all' : value === 'TO_COLLECT' ? 'to_collect' : value === 'OVERDUE' ? 'overdue' : 'no_contract'] : '—'}</span></button>)}
        </div>
        <div className="search-wrap"><input className="search-input" aria-label={t('fin.search')} placeholder={t('fin.search')} value={q} onChange={(e) => { setQ(e.target.value); setPage(1); }} /></div>
        <div className="dk-table-tools">
          <select className="btn btn-ghost" aria-label={t('integration.sort')} value={sortBy} onChange={(e) => { setSortBy(e.target.value as FinanceSort); setPage(1); }}>{SORTS.map((key) => <option key={key} value={key}>{t(`integration.financeSort.${key}`)}</option>)}</select>
          <button type="button" className="btn btn-ghost" onClick={() => { setSort(sort === 'ASC' ? 'DESC' : 'ASC'); setPage(1); }}>{t(`integration.${sort === 'ASC' ? 'ascending' : 'descending'}`)}</button>
          <button type="button" className="btn btn-ghost" disabled={csv.isLoading} onClick={() => void download()}>{t(csv.isLoading ? 'wording.loading' : 'integration.export')}</button>
        </div>
      </div>
      <section className="card fin-block">
        {query.isError ? <p className="fin-hint warn" role="alert">{t('whHub.loadError')} <button type="button" className="btn btn-ghost" onClick={() => void query.refetch()}>{t('whHub.retry')}</button></p> : query.isLoading ? <p className="fin-hint">{t('wording.loading')}</p> : !data?.data?.length ? <p className="fin-hint">{t('fin.emptyList')}</p> : (
          <div className="fin-table"><table>
            <thead><tr><th>{t('fin.event')}</th><th>{t('fin.date')}</th><th className="num">{t('fin.contractValue')}</th><th className="num">{t('fin.cost')}</th><th className="num">{t('fin.margin')}</th><th>{t('fin.billing')}</th><th /></tr></thead>
            <tbody>{data.data.map((r) => {
              const sum = r.summary; const due = r.billing.next_due_invoice; const href = `/event-detail?id=${r.event_id}&view=finance`;
              return <tr key={r.event_id}>
                <td><Link to={href}>{r.event_name}</Link></td><td>{fmt(r.event_start)}</td>
                <td className="num">{r.contract.is_set ? rupiah(r.contract.value) : <span className="fin-muted">{t('fin.notSet')}</span>}</td>
                <td className="num">{rupiah(sum.total_cost)}{sum.rental_cost + sum.outsource_cost > 0 && <small className="fin-muted"><br />{t('fin.autoShort', { amount: rupiah(sum.rental_cost + sum.outsource_cost) })}</small>}</td>
                <td className={`num ${sum.margin < 0 ? 'neg' : ''}`}>{r.contract.is_set ? `${rupiah(sum.margin)} · ${sum.margin_percentage}%` : '—'}</td>
                <td>{!r.billing.invoice_count ? <span className="fin-muted">{t('fin.noInvoices')}</span> : r.billing.status?.toLowerCase() === 'draft' ? <span className="fin-status draft">{t('fin.st.draft')}</span> : sum.overdue_total > 0 ? <span className="fin-status overdue">{t('fin.st.overdue')} · {rupiah(sum.overdue_total)}</span> : sum.outstanding_total <= 0 ? <span className="fin-status paid">{t('fin.st.paid')}</span> : due ? <span className="fin-status sent">{t('fin.nextDue', { amount: rupiah(due.outstanding_amount), date: fmt(due.due_date) })}</span> : <span>{rupiah(sum.outstanding_total)}</span>}</td>
                <td><Link className="btn btn-ghost" to={href}>{t('fin.open')}</Link></td>
              </tr>;
            })}</tbody>
          </table></div>
        )}
        {data && data.total_pages > 1 && <nav className="integration-pagination" aria-label={t('integration.pagination')}><button type="button" className="btn btn-ghost" disabled={page <= 1 || query.isFetching} onClick={() => setPage(page - 1)}>{t('integration.previous')}</button><span>{t('integration.page', { page: data.page, total: data.total_pages })}</span><button type="button" className="btn btn-ghost" disabled={page >= data.total_pages || query.isFetching} onClick={() => setPage(page + 1)}>{t('integration.next')}</button></nav>}
      </section>
    </div>
  );
}
