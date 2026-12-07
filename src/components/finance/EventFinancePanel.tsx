import { useEffect, useState, type FormEvent } from 'react';
import useGetEventFinance from '../../hooks/api/useGetEventFinance';
import useGetInvoiceDetail from '../../hooks/api/useGetInvoiceDetail';
import useUpdateEventFinanceContract from '../../hooks/api/useUpdateEventFinanceContract';
import useCreateEventInvoiceSchedule from '../../hooks/api/useCreateEventInvoiceSchedule';
import useCreateEventFinanceCost from '../../hooks/api/useCreateEventFinanceCost';
import useDeleteEventFinanceCost from '../../hooks/api/useDeleteEventFinanceCost';
import useCreateEventExtraCharge from '../../hooks/api/useCreateEventExtraCharge';
import useInvoiceEventExtraCharges from '../../hooks/api/useInvoiceEventExtraCharges';
import useUpdateInvoiceStatus from '../../hooks/api/useUpdateInvoiceStatus';
import useCreateInvoicePayment from '../../hooks/api/useCreateInvoicePayment';
import type { FinanceInvoice } from '../../interfaces/EventFinanceApi';
import { useTranslation } from 'react-i18next';
import { toast } from 'react-toastify';
import Modal from '../Modal';
import {
  EMPTY_FINANCE,
  addDays,
  invoiceState,
  paidOf,
  rupiah,
  totalOf,
  type ExtraCharge,
  type Invoice,
  type ManualCost,
} from '../../lib/financeStore';
import '../../finance.css';

const mapInvoice = (i: FinanceInvoice): Invoice => ({ id: i.id, no: i.number, label: i.description, amount: i.subtotal, tax: i.tax_amount, due: i.due_date, status: i.status.toLowerCase() as Invoice['status'], payments: i.payments?.map(p => ({ ...p, method: p.method.toLowerCase() })) ?? (i.paid_amount ? [{ id: 0, amount: i.paid_amount, date: '', method: '', note: '' }] : []), createdAt: i.created_at ?? '', kind: i.kind.toLowerCase() === 'extra' ? 'extra' : 'term' });

const escapeHtml = (value: string) => String(value).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c] || c));
const today = () => new Date().toLocaleDateString('en-CA');
const COST_CATS: ManualCost['category'][] = ['transport', 'crew', 'production', 'consumption', 'other'];
const EXTRA_TYPES: ExtraCharge['type'][] = ['broken', 'lost', 'late', 'other'];

function MoneyInput({ id, value, onChange, placeholder }: { id: string; value: string; onChange: (v: string) => void; placeholder?: string }) {
  return (
    <span className="fin-money"><i>Rp</i>
      <input id={id} inputMode="numeric" value={value ? Number(value).toLocaleString('id-ID') : ''} placeholder={placeholder ?? '0'}
        onChange={(e) => onChange(e.target.value.replace(/\D/g, ''))} />
    </span>
  );
}

export default function EventFinancePanel({ event }: { event: { id: number; name: string; start: string; end: string; address: string } }) {
  const { t, i18n } = useTranslation();
  const financeQuery = useGetEventFinance(event.id);
  const data = financeQuery.data;
  const f = data ? { ...EMPTY_FINANCE, contract: data.contract?.value ?? 0, clientName: data.contract?.client_name ?? '', taxRate: data.tax_rate ?? 0, invoices: (data.invoices ?? []).map(mapInvoice), costs: (data.costs ?? []).map(c => ({ ...c, category: c.category.toLowerCase() as ManualCost['category'], date: '' })), extras: (data.extra_charges ?? []).map(x => ({ ...x, type: x.type.toLowerCase() as ExtraCharge['type'], invoiceId: x.invoice_id })) } : EMPTY_FINANCE;
  const summary = data?.summary;
  const now = today();
  const sum = { revenue: summary?.revenue ?? 0, extras: summary?.extra_charges_total ?? 0, cost: summary?.total_cost ?? 0, vendor: (summary?.rental_cost ?? 0) + (summary?.outsource_cost ?? 0), manual: summary?.manual_cost ?? 0, margin: summary?.margin ?? 0, marginPct: summary?.margin_percentage ?? null, outstanding: summary?.outstanding_total ?? 0, overpaid: summary?.overpaid_total ?? 0, paid: summary?.paid_total ?? 0, billed: summary?.invoiced_total ?? 0, overdue: 0 };
  const saveContractMutation = useUpdateEventFinanceContract(event.id);
  const scheduleMutation = useCreateEventInvoiceSchedule(event.id);
  const addCostMutation = useCreateEventFinanceCost(event.id);
  const deleteCostMutation = useDeleteEventFinanceCost(event.id);
  const addExtraMutation = useCreateEventExtraCharge(event.id);
  const invoiceExtrasMutation = useInvoiceEventExtraCharges(event.id);
  const statusMutation = useUpdateInvoiceStatus(event.id);
  const paymentMutation = useCreateInvoicePayment(event.id);
  const locale = i18n.language === 'id' ? 'id-ID' : 'en-GB';
  const fmt = (iso: string) => (iso ? new Date(`${iso.slice(0, 10)}T12:00:00`).toLocaleDateString(locale, { day: 'numeric', month: 'short', year: 'numeric' }) : '—');

  const [contract, setContract] = useState(f.contract ? String(f.contract) : '');
  const [client, setClient] = useState(f.clientName);
  const [plan, setPlan] = useState({ dp: '50', dpDue: now, finalDays: '7', tax: true });
  const [cost, setCost] = useState<{ category: ManualCost['category']; amount: string; note: string }>({ category: 'transport', amount: '', note: '' });
  const [extra, setExtra] = useState<{ type: ExtraCharge['type']; description: string; amount: string }>({ type: 'broken', description: '', amount: '' });
  const [paying, setPaying] = useState<Invoice | null>(null);
  const [pay, setPay] = useState({ amount: '', date: now, method: 'transfer', note: '' });
  const [viewing, setViewing] = useState<Invoice | null>(null);
  const invoiceDetail = useGetInvoiceDetail(viewing?.id);
  const detailInvoice = invoiceDetail.data ? mapInvoice(invoiceDetail.data) : null;
  useEffect(() => { if (data) { setContract(data.contract?.value ? String(data.contract.value) : ''); setClient(data.contract?.client_name ?? ''); } }, [data?.contract?.value, data?.contract?.client_name, event.id]);
  const reportError = (error: unknown) => toast.error(error instanceof Error ? error.message : 'Something went wrong');

  // Never schedule an invoice in the past (e.g. invoicing an event that already happened).
  const idealFinal = event.start ? addDays(event.start, -Number(plan.finalDays || 0)) : now;
  const finalDue = idealFinal < now ? addDays(now, 7) : idealFinal;

  async function saveContract(e: FormEvent) {
    e.preventDefault();
    try { await saveContractMutation.mutateAsync({ client_name: client.trim(), value: Number(contract) || 0 }); toast.success(t('fin.saved')); } catch (error) { reportError(error); }
  }
  async function createSchedule() {
    if (!f.contract) { toast.error(t('fin.needContract')); return; }
    try { await scheduleMutation.mutateAsync({ dp_percentage: Number(plan.dp), dp_due_date: plan.dpDue, final_days_before_event: Number(plan.finalDays), apply_tax: plan.tax }); toast.success(t('fin.scheduleCreated', { count: Number(plan.dp) < 100 ? 2 : 1 })); } catch (error) { reportError(error); }
  }
  async function setStatus(inv: Invoice) {
    try { await statusMutation.mutateAsync({ id: inv.id, status: 'SENT' }); } catch (error) { reportError(error); }
  }
  async function savePayment(e: FormEvent) {
    e.preventDefault(); if (!paying || Number(pay.amount) <= 0) return;
    try { await paymentMutation.mutateAsync({ id: paying.id, amount: Number(pay.amount), date: pay.date, method: pay.method.toUpperCase(), note: pay.note.trim() }); toast.success(t('fin.paymentSaved', { amount: rupiah(Number(pay.amount)) })); setPaying(null); } catch (error) { reportError(error); }
  }
  async function addCost(e: FormEvent) {
    e.preventDefault(); if (Number(cost.amount) <= 0) return;
    try { await addCostMutation.mutateAsync({ category: cost.category.toUpperCase(), amount: Number(cost.amount), note: cost.note.trim() }); setCost({ ...cost, amount: '', note: '' }); } catch (error) { reportError(error); }
  }
  async function addExtra(e: FormEvent) {
    e.preventDefault(); if (Number(extra.amount) <= 0 || !extra.description.trim()) return;
    try { await addExtraMutation.mutateAsync({ type: extra.type.toUpperCase(), description: extra.description.trim(), amount: Number(extra.amount) }); setExtra({ ...extra, description: '', amount: '' }); } catch (error) { reportError(error); }
  }
  async function invoiceExtras() {
    const ids = f.extras.filter(x => !x.invoiceId).map(x => x.id); if (!ids.length) return;
    try { await invoiceExtrasMutation.mutateAsync({ extra_charge_ids: ids, due_date: addDays(now, 7), apply_tax: true }); } catch (error) { reportError(error); }
  }
  function printInvoice(inv: Invoice) {
    const w = window.open('', '_blank', 'width=820,height=900');
    if (!w) { toast.error(t('fin.popupBlocked')); return; }
    const rows = `<tr><td>${escapeHtml(inv.label)} — ${escapeHtml(event.name)}</td><td style="text-align:right">${rupiah(inv.amount)}</td></tr>${inv.tax ? `<tr><td>PPN ${f.taxRate}%</td><td style="text-align:right">${rupiah(inv.tax)}</td></tr>` : ''}`;
    w.document.write(`<!doctype html><html><head><meta charset="utf-8"><title>${escapeHtml(inv.no)}</title><style>body{font:14px/1.5 system-ui,sans-serif;color:#1c2230;padding:40px;max-width:720px;margin:auto}h1{margin:0 0 4px}table{width:100%;border-collapse:collapse;margin:24px 0}td,th{padding:8px;border-bottom:1px solid #e3e6ef;text-align:left}.tot td{font-weight:700;font-size:16px;border-top:2px solid #1c2230}.muted{color:#5d6676}.badge{display:inline-block;padding:2px 10px;border-radius:99px;background:#fff4e0;color:#a35a00;font-size:12px}</style></head><body>
      <h1>INVOICE</h1><div class="muted">${escapeHtml(inv.no)} · ${t('fin.issued')} ${fmt(inv.createdAt)} · ${t('fin.due')} ${fmt(inv.due)}</div>
      <p><b>${t('fin.billTo')}:</b> ${escapeHtml(f.clientName || '—')}<br>${t('fin.event')}: ${escapeHtml(event.name)} (${fmt(event.start)})<br>${escapeHtml(event.address || '')}</p>
      <table><thead><tr><th>${t('fin.description')}</th><th style="text-align:right">${t('fin.amount')}</th></tr></thead><tbody>${rows}<tr class="tot"><td>${t('fin.total')}</td><td style="text-align:right">${rupiah(totalOf(inv))}</td></tr></tbody></table>
      <p class="muted">${t('fin.paid')}: ${rupiah(paidOf(inv))} · ${t('fin.outstanding')}: ${rupiah(totalOf(inv) - paidOf(inv))}</p>
      <script>window.onload=()=>window.print()</script></body></html>`);
    w.document.close();
  }

  const stateLabel = (inv: Invoice) => invoiceState(inv, now);

  if (financeQuery.isLoading) return <p>Loading...</p>;
  if (financeQuery.isError || !data) return <p>Failed to load event finance. <button type="button" onClick={() => financeQuery.refetch()}>Retry</button></p>;

  return (
    <div className="fin-panel">

      <div className="fin-cards">
        <div className="fin-card"><span>{t('fin.revenue')}</span><b>{rupiah(sum.revenue)}</b>{sum.extras > 0 && <small>{t('fin.inclExtras', { amount: rupiah(sum.extras) })}</small>}</div>
        <div className="fin-card"><span>{t('fin.cost')}</span><b>{rupiah(sum.cost)}</b><small>{t('fin.costSplit', { vendor: rupiah(sum.vendor), manual: rupiah(sum.manual) })}</small></div>
        <div className={`fin-card ${sum.margin < 0 ? 'neg' : 'pos'}`}><span>{t('fin.margin')}</span><b>{rupiah(sum.margin)}</b><small>{sum.marginPct === null ? t('fin.noContract') : `${sum.marginPct}%`}</small></div>
        <div className={`fin-card${sum.overdue > 0 ? ' neg' : ''}`}><span>{t('fin.receivable')}</span><b>{rupiah(sum.outstanding)}</b><small>{sum.overpaid > 0 ? t('qaFix.overpaid', { amount: rupiah(sum.overpaid) }) : sum.overdue > 0 ? t('fin.overdueAmount', { amount: rupiah(sum.overdue) }) : t('fin.paidOf', { paid: rupiah(sum.paid), billed: rupiah(sum.billed) })}</small></div>
      </div>

      <div className="fin-grid">
        <section className="card fin-block">
          <h3>{t('fin.contractTitle')}</h3>
          <form className="fin-row" onSubmit={saveContract}>
            <label className="fin-f"><span>{t('fin.client')}</span><input id="fin-client" value={client} onChange={(e) => setClient(e.target.value)} placeholder={t('fin.clientPh')} /></label>
            <label className="fin-f"><span>{t('fin.contractValue')}</span><MoneyInput id="fin-contract" value={contract} onChange={setContract} /></label>
            <button type="submit" className="btn btn-primary" disabled={saveContractMutation.isLoading || (Number(contract) || 0) === f.contract && client.trim() === f.clientName}>{t('fin.save')}</button>
          </form>
          <p className="fin-hint">{t('fin.contractHint')}</p>
        </section>

        <section className="card fin-block">
          <h3>{t('fin.costsTitle')}</h3>
          <ul className="fin-list">
            <li><span>{t('fin.costRent')} <em className="fin-auto">{t('fin.auto')}</em></span><b>{rupiah(summary?.rental_cost ?? 0)}</b></li>
            <li><span>{t('fin.costOutsource')} <em className="fin-auto">{t('fin.auto')}</em></span><b>{rupiah(summary?.outsource_cost ?? 0)}</b></li>
            {f.costs.map((c) => (
              <li key={c.id}><span>{t(`fin.cat.${c.category}`)}{c.note && <small> · {c.note}</small>}</span><b>{rupiah(c.amount)}</b>
                <button type="button" className="fin-x" aria-label={t('fin.remove')} disabled={deleteCostMutation.isLoading} onClick={() => deleteCostMutation.mutateAsync(c.id).catch(reportError)}>×</button></li>
            ))}
          </ul>
          <form className="fin-row" onSubmit={addCost}>
            <select id="fin-cost-cat" value={cost.category} onChange={(e) => setCost({ ...cost, category: e.target.value as ManualCost['category'] })}>{COST_CATS.map((c) => <option key={c} value={c}>{t(`fin.cat.${c}`)}</option>)}</select>
            <MoneyInput id="fin-cost-amount" value={cost.amount} onChange={(v) => setCost({ ...cost, amount: v })} />
            <input id="fin-cost-note" value={cost.note} onChange={(e) => setCost({ ...cost, note: e.target.value })} placeholder={t('fin.notePh')} />
            <button type="submit" className="btn btn-ghost" disabled={addCostMutation.isLoading || !(Number(cost.amount) > 0)}>{t('fin.addCost')}</button>
          </form>
        </section>
      </div>

      <section className="card fin-block">
        <div className="fin-block-head"><h3>{t('fin.invoicesTitle')}</h3>{f.invoices.length > 0 && <span className="fin-hint">{t('fin.invoiceCount', { count: f.invoices.length })}</span>}</div>
        {f.invoices.length === 0 ? (
          <div className="fin-plan">
            <p>{f.contract ? t('fin.planIntro') : t('fin.planNeedContract')}</p>
            <div className="fin-row">
              <label className="fin-f small"><span>{t('fin.dpPct')}</span><input id="fin-dp" type="number" min={0} max={100} value={plan.dp} onChange={(e) => setPlan({ ...plan, dp: e.target.value })} /></label>
              <label className="fin-f"><span>{t('fin.dpDue')}</span><input id="fin-dp-due" type="date" value={plan.dpDue} onChange={(e) => setPlan({ ...plan, dpDue: e.target.value })} /></label>
              <label className="fin-f small"><span>{t('fin.finalDays')}</span><input id="fin-final" type="number" min={0} value={plan.finalDays} onChange={(e) => setPlan({ ...plan, finalDays: e.target.value })} /></label>
              <label className="ck-check-inline"><input type="checkbox" checked={plan.tax} onChange={(e) => setPlan({ ...plan, tax: e.target.checked })} />{t('fin.withTax', { rate: f.taxRate })}</label>
            </div>
            {f.contract > 0 && <p className="fin-hint">{t('fin.planPreview', { dp: rupiah(Math.round(f.contract * (Number(plan.dp) || 0) / 100)), dpDue: fmt(plan.dpDue), rest: rupiah(f.contract - Math.round(f.contract * (Number(plan.dp) || 0) / 100)), finalDue: fmt(finalDue) })}</p>}
            <button type="button" className="btn btn-primary" disabled={!f.contract || scheduleMutation.isLoading} onClick={createSchedule}>{t('fin.createSchedule')}</button>
          </div>
        ) : (
          <div className="fin-table"><table>
            <thead><tr><th>{t('fin.no')}</th><th>{t('fin.description')}</th><th className="num">{t('fin.total')}</th><th>{t('fin.due')}</th><th>{t('fin.status')}</th><th /></tr></thead>
            <tbody>{f.invoices.map((inv) => {
              const st = stateLabel(inv);
              return (
                <tr key={inv.id}>
                  <td className="mono">{inv.no}</td>
                  <td>{inv.label}{inv.tax > 0 && <small className="fin-muted"> · {t('fin.inclTax')}</small>}</td>
                  <td className="num">{rupiah(totalOf(inv))}{paidOf(inv) > 0 && st !== 'paid' && <small className="fin-muted"><br />{t('fin.paid')} {rupiah(paidOf(inv))}</small>}</td>
                  <td>{fmt(inv.due)}</td>
                  <td><span className={`fin-status ${st}`}>{t(`fin.st.${st}`)}</span></td>
                  <td className="fin-actions">
                    {inv.status === 'draft' && <button type="button" className="ts-link" disabled={statusMutation.isLoading} onClick={() => setStatus(inv)}>{t('fin.markSent')}</button>}
                    {st !== 'paid' && <button type="button" className="ts-link" onClick={() => { setPaying(inv); setPay({ amount: String(totalOf(inv) - paidOf(inv)), date: now, method: 'transfer', note: '' }); }}>{t('fin.recordPayment')}</button>}
                    <button type="button" className="ts-link muted" onClick={() => setViewing(inv)}>{t('fin.view')}</button>
                  </td>
                </tr>
              );
            })}</tbody>
          </table></div>
        )}
      </section>

      <section className="card fin-block">
        <h3>{t('fin.extrasTitle')}</h3>
        <p className="fin-hint">{t('fin.extrasHint')}</p>
        {f.extras.length > 0 && (
          <ul className="fin-list">
            {f.extras.map((x) => <li key={x.id}><span>{t(`fin.extra.${x.type}`)} · {x.description}{x.invoiceId && <small className="fin-muted"> · {t('fin.invoiced')}</small>}</span><b>{rupiah(x.amount)}</b></li>)}
          </ul>
        )}
        <form className="fin-row" onSubmit={addExtra}>
          <select id="fin-extra-type" value={extra.type} onChange={(e) => setExtra({ ...extra, type: e.target.value as ExtraCharge['type'] })}>{EXTRA_TYPES.map((x) => <option key={x} value={x}>{t(`fin.extra.${x}`)}</option>)}</select>
          <input id="fin-extra-desc" value={extra.description} onChange={(e) => setExtra({ ...extra, description: e.target.value })} placeholder={t('fin.extraPh')} />
          <MoneyInput id="fin-extra-amount" value={extra.amount} onChange={(v) => setExtra({ ...extra, amount: v })} />
          <button type="submit" className="btn btn-ghost" disabled={addExtraMutation.isLoading || !(Number(extra.amount) > 0) || !extra.description.trim()}>{t('fin.addExtra')}</button>
        </form>
        {f.extras.some((x) => !x.invoiceId) && <button type="button" className="btn btn-primary" disabled={invoiceExtrasMutation.isLoading} onClick={invoiceExtras}>{t('fin.invoiceExtras')}</button>}
      </section>

      {paying && (
        <Modal open onClose={() => setPaying(null)} title={t('fin.paymentTitle', { no: paying.no })} footer={<>
          <button type="button" className="btn btn-ghost" onClick={() => setPaying(null)}>{t('eventChecklist.cancel')}</button>
          <button type="submit" form="fin-pay-form" className="btn btn-primary" disabled={paymentMutation.isLoading || !(Number(pay.amount) > 0)}>{t('fin.savePayment')}</button>
        </>}>
          <form id="fin-pay-form" className="fin-pay" onSubmit={savePayment}>
            <p className="fin-hint">{t('fin.remaining', { amount: rupiah(totalOf(paying) - paidOf(paying)) })}</p>
            <label className="fin-f"><span>{t('fin.amount')}</span><MoneyInput id="fin-pay-amount" value={pay.amount} onChange={(v) => setPay({ ...pay, amount: v })} /></label>
            <label className="fin-f"><span>{t('fin.payDate')}</span><input id="fin-pay-date" type="date" value={pay.date} onChange={(e) => setPay({ ...pay, date: e.target.value })} /></label>
            <label className="fin-f"><span>{t('fin.method')}</span><select id="fin-pay-method" value={pay.method} onChange={(e) => setPay({ ...pay, method: e.target.value })}>{['transfer', 'cash', 'giro', 'other'].map((m) => <option key={m} value={m}>{t(`fin.methods.${m}`)}</option>)}</select></label>
            <label className="fin-f"><span>{t('fin.payNote')}</span><input id="fin-pay-note" value={pay.note} onChange={(e) => setPay({ ...pay, note: e.target.value })} placeholder={t('fin.payNotePh')} /></label>
          </form>
        </Modal>
      )}

      {viewing && (
        <Modal open onClose={() => setViewing(null)} title={viewing.no} footer={<>
          <button type="button" className="btn btn-ghost" onClick={() => setViewing(null)}>{t('fin.close')}</button>
          <button type="button" className="btn btn-primary" disabled={!detailInvoice} onClick={() => detailInvoice && printInvoice(detailInvoice)}>{t('fin.printPdf')}</button>
        </>}>
          {invoiceDetail.isLoading && <p>Loading...</p>}
          {invoiceDetail.isError && <p>Failed to load invoice. <button type="button" onClick={() => invoiceDetail.refetch()}>Retry</button></p>}
          {detailInvoice && <div className="fin-view">
            <p><b>{detailInvoice.label}</b> · {event.name}</p>
            <ul className="fin-list">
              {invoiceDetail.data?.lines?.map(line => <li key={line.id}><span>{line.description}</span><b>{rupiah(line.amount)}</b></li>)}
              <li><span>{t('fin.amount')}</span><b>{rupiah(detailInvoice.amount)}</b></li>
              {detailInvoice.tax > 0 && <li><span>PPN {f.taxRate}%</span><b>{rupiah(detailInvoice.tax)}</b></li>}
              <li className="total"><span>{t('fin.total')}</span><b>{rupiah(totalOf(detailInvoice))}</b></li>
            </ul>
            <p className="fin-hint">{t('fin.due')}: {fmt(detailInvoice.due)} · {t('fin.billTo')}: {f.clientName || '—'}</p>
            {detailInvoice.payments.length > 0 && <ul className="fin-list">{detailInvoice.payments.map((p) => <li key={p.id}><span>{fmt(p.date)} · {t(`fin.methods.${p.method}`)}{p.note && ` · ${p.note}`}</span><b>{rupiah(p.amount)}</b></li>)}</ul>}
          </div>}
        </Modal>
      )}
    </div>
  );
}
