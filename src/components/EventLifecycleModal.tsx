import { fmtNum as fmtDisplayNumber } from '../lib/format';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'react-toastify';
import { useQueryClient } from 'react-query';
import Modal from './Modal';
import TextInput from './TextInput';
import SearchableSelect from './SearchableSelect';
import { IconHistory } from './icons';
import useGetEventItem, { type EventItem } from '../hooks/api/useGetEventItem';
import useBulkAssignOwnership, { type BulkOwnership } from '../hooks/api/useBulkAssignOwnership';
import type { EventStatusItem } from '../hooks/api/useGetEventStatus';
import useGetUpcomingEvents from '../hooks/api/useGetUpcomingEvents';
import useGetPastEvents from '../hooks/api/useGetPastEvents';
import useGetAreaList from '../hooks/api/useGetAreaList';
import useGetSubArea from '../hooks/api/useGetSubArea';
import useFinalizeEventItems, { type FinalizeEventItemsPayload } from '../hooks/api/useFinalizeEventItems';
import { isGroupScan } from '../lib/scanMovement';
import { OWNERSHIPS, ownershipClass, resolveLifecycle, updateLifecycle, useEventLifecycle, type Ownership } from '../lib/eventLifecycle';

export type LifecycleModalMode = 'ownership' | 'check' | 'return' | null;
export default function EventLifecycleModal({ eventId, eventName, items, stages, mode, scanType, onFinalized, onClose, onOwnershipSaved }: {
  eventId: number; eventName: string; items: EventItem[]; stages: EventStatusItem[];
  mode: LifecycleModalMode; scanType?: string; onFinalized: () => Promise<void>; onClose: () => void;
  onOwnershipSaved?: () => void;
}) {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const { mutateAsync: assignOwnership, isLoading: isAssigningOwnership } = useBulkAssignOwnership();
  const { mutateAsync: finalizeEventItems, isLoading: isFinalizing } = useFinalizeEventItems();
  const store = useEventLifecycle();
  const local = store.events[eventId];
  const [target, setTarget] = useState<Ownership>('IHC');
  const [bulkSearch, setBulkSearch] = useState('');
  const [debouncedBulkSearch, setDebouncedBulkSearch] = useState('');
  const [bulkOwnership, setBulkOwnership] = useState('');
  const [selected, setSelected] = useState<number[]>([]);
  const [transferId, setTransferId] = useState<number | null>(null);
  const [targetEvent, setTargetEvent] = useState('');
  const [targetStage, setTargetStage] = useState('');
  const [targetArea, setTargetArea] = useState('');
  const [targetSubArea, setTargetSubArea] = useState('');
  useEffect(() => {
    const timer = window.setTimeout(() => setDebouncedBulkSearch(bulkSearch.trim()), 300);
    return () => window.clearTimeout(timer);
  }, [bulkSearch]);
  const {
    data: bulkItemsResponse,
    isFetching: isFetchingBulkItems,
    isError: isBulkItemsError,
  } = useGetEventItem({
    params: {
      event_id: eventId,
      order: 'asc',
      ...(debouncedBulkSearch && { search: debouncedBulkSearch }),
      ...(bulkOwnership && { ownership: bulkOwnership.toLowerCase() }),
    },
    options: { enabled: mode === 'ownership' },
  });
  const { data: upcoming } = useGetUpcomingEvents({ search: '', allDates: true, options: { enabled: mode === 'return' } });
  const { data: past } = useGetPastEvents({ search: '', options: { enabled: mode === 'return' } });
  const { data: areaResponse } = useGetAreaList({ options: { enabled: mode === 'return' } });
  const { data: subAreaResponse } = useGetSubArea({
    params: { page: 1, limit: 999 },
    options: { enabled: mode === 'return' },
  });
  const areas: Array<{ id: number; name: string }> = areaResponse?.data?.data ?? [];
  const subAreas = (subAreaResponse?.data?.data ?? []).filter(
    subArea => subArea.area_id === Number(targetArea),
  );
  const candidates = [...new Map([...(upcoming?.data?.data || []), ...(past?.data?.data || [])].map(e => [e.id, e])).values()]
    .filter(e => e.id !== eventId && ['upcoming', 'on-going', 'ready-to-close'].includes(resolveLifecycle(e, store.events[e.id], stages[stages.length - 1]?.id)));
  const selectedTargetEvent = candidates.find(event => event.id === Number(targetEvent));
  const targetEventStatus = stages.find(
    stage => stage.id === Number(selectedTargetEvent?.status),
  );
  const targetStages = targetEventStatus
    ? stages.filter(stage => stage.order_data >= targetEventStatus.order_data)
    : [];
  const ownershipsOf = (item: EventItem): Ownership[] => {
    const values: Ownership[] = [];
    if (item.ownerships?.ihp) values.push('IHP');
    if (item.ownerships?.ihc) values.push('IHC');
    if (item.ownerships?.outsource) values.push('Outsource');
    return values;
  };
  const shown = mode === 'ownership' ? (bulkItemsResponse?.data ?? []) : items;
  const unresolved = items.filter(item => !local?.items?.[item.id]?.resolution);
  const checked = items.filter(item => item.checked_status).length;
  const totalQty = items.reduce((sum, item) => sum + item.qty, 0);
  const warehouseReturnQty = items
    .filter(item => local?.items?.[item.id]?.resolution !== 'transferred')
    .reduce((sum, item) => sum + item.qty, 0);
  const returnedCount = items.filter(item => local?.items?.[item.id]?.resolution === 'returned').length;
  const transferredCount = items.filter(item => local?.items?.[item.id]?.resolution === 'transferred').length;
  const eventStage = stages.find(stage => stage.id === items[0]?.event_status_id)?.name ?? '—';
  function run(update: Parameters<typeof updateLifecycle>[0], description?: string) {
    try { updateLifecycle(update, description); return true; }
    catch { toast.error(t('lifecycle.saveFailed')); return false; }
  }
  function patchItem(id: number, patch: { checked?: boolean; resolution?: 'returned' }) {
    run(data => {
      const event = data.events[eventId] ||= {};
      event.items ||= {};
      event.items[id] = { ...event.items[id], ...patch };
    }, `${eventName}: ${patch.resolution || 'Cross check'} ${id}`);
  }
  function rollbackResolution(id: number) {
    run(data => {
      const item = data.events[eventId]?.items?.[id];
      if (!item) return;
      delete item.resolution;
      delete item.transfer;
    }, `${eventName}: Rollback return/transfer ${id}`);
    if (transferId === id) setTransferId(null);
  }
  function markEverythingReturned() {
    if (!unresolved.length) return;
    if (run(data => {
      const event = data.events[eventId] ||= {};
      event.items ||= {};
      unresolved.forEach(item => {
        event.items![item.id] = { ...event.items![item.id], resolution: 'returned' };
        delete event.items![item.id].transfer;
      });
    }, `${eventName}: Mark all items returned`)) {
      setTransferId(null);
    }
  }
  async function applyOwnership() {
    const ids = selected;
    if (!ids.length) return;
    try {
      const response = await assignOwnership({
        id: ids,
        ownership: target.toLowerCase() as BulkOwnership,
      });
      await Promise.all([
        queryClient.invalidateQueries(['useGetEventItem']),
        queryClient.invalidateQueries(['useGetEventPackages']),
      ]);
      toast.success(response.message || t('lifecycle.ownershipUpdated'));
      if (onOwnershipSaved) onOwnershipSaved();
      else onClose();
    } catch (error) {
      const message = error instanceof Error ? error.message : t('lifecycle.ownershipUpdateFailed');
      toast.error(message);
    }
  }
  function transfer(item: EventItem) {
    if (
      !candidates.some(e => e.id === Number(targetEvent)) ||
      !stages.some(s => s.id === Number(targetStage)) ||
      !areas.some(area => area.id === Number(targetArea)) ||
      !subAreas.some(subArea => subArea.id === Number(targetSubArea))
    ) return;
    if (run(data => {
      const source = data.events[eventId] ||= {}; source.items ||= {};
      if (source.items[item.id]?.resolution) return;
      source.items[item.id] = {
        ...source.items[item.id],
        resolution: 'transferred',
        transfer: {
          eventId: Number(targetEvent),
          status: Number(targetStage),
          areaId: Number(targetArea),
          subAreaId: Number(targetSubArea),
        },
      };
    }, `${eventName}: Transfer ${item.nama_barang} → ${targetEvent}`)) {
      setTransferId(null);
      setTargetEvent('');
      setTargetStage('');
      setTargetArea('');
      setTargetSubArea('');
    }
  }
  async function finalize() {
    if (unresolved.length || isFinalizing) return;
    try {
      const payloadItems = items.map<FinalizeEventItemsPayload['items'][number] | null>(item => {
        const state = local?.items?.[item.id];
        if (state?.resolution === 'returned') {
          return { id: item.id, action: 'RETURN' };
        }
        if (state?.resolution === 'transferred' && state.transfer) {
          return {
            id: item.id,
            action: 'TRANSFER',
            eventId: state.transfer.eventId,
            status: state.transfer.status,
            areaId: state.transfer.areaId,
            subAreaId: state.transfer.subAreaId,
          };
        }
        return null;
      }).filter((item): item is FinalizeEventItemsPayload['items'][number] => item !== null);

      if (payloadItems.length !== items.length) {
        toast.error(t('lifecycle.saveFailed'));
        return;
      }
      const response = await finalizeEventItems({ event_id: eventId, items: payloadItems });
      run(data => {
        const event = data.events[eventId];
        if (!event?.items) return;
        Object.values(event.items).forEach(item => {
          delete item.resolution;
          delete item.transfer;
        });
      }, `${eventName}: Finalize return & transfer`);
      await onFinalized();
      toast.success(response.message || t('lifecycle.returned-completed'));
      onClose();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : t('lifecycle.saveFailed'));
    }
  }
  const title = mode === 'ownership' ? t('lifecycle.bulkOwnership') : mode === 'check' ? t('lifecycle.crossCheck') : 'For Return — put the stock back';
  return <Modal open={Boolean(mode)} title={title} onClose={onClose} size="xl" bodyClassName={mode === 'return' ? 'lifecycle-return-modal-body' : ''} footer={<>
    <button className="btn-cancel-m" onClick={onClose}>{mode === 'return' ? 'Cancel' : t('common.actions.close')}</button>
    {mode === 'ownership' && <button className="btn-save-modal" disabled={!selected.length || isAssigningOwnership} onClick={() => void applyOwnership()}>{isAssigningOwnership ? t('wording.saving') : t('lifecycle.assign', { ownership: target, count: selected.length })}</button>}
    {mode === 'return' && <>
      <button className="btn btn-ghost" disabled={!unresolved.length || isFinalizing} onClick={markEverythingReturned}>Everything is back</button>
      <button className="btn-save-modal" disabled={unresolved.length > 0 || isFinalizing} onClick={() => void finalize()}>{isFinalizing ? t('wording.saving') : 'Confirm return'}</button>
    </>}
  </>}>
    {/* {mode !== 'ownership' && <p className="stepper-error-banner">{t('lifecycle.preview')}</p>} */}
    {mode === 'ownership' && <>
      <div className="bulk-own-target">
        <span className="bulk-own-label">{t('lifecycle.assignOwnership')}</span>
        {OWNERSHIPS.map(value => <button key={value} className={`bulk-own-segment${target === value ? ' active' : ''}`} onClick={() => setTarget(value)}>{value}</button>)}
      </div>
      <div className="bulk-own-filters">
        <TextInput label={t('common.actions.search')} value={bulkSearch} onChange={setBulkSearch} />
        <SearchableSelect value={bulkOwnership} onChange={v => setBulkOwnership(String(v))} options={[{ value: '', label: t('lifecycle.allOwnership') }, ...OWNERSHIPS.map(value => ({ value, label: value }))]} />
      </div>
      <label className="lifecycle-check-row"><span><input type="checkbox" checked={shown.length > 0 && shown.every(item => selected.includes(item.id))} onChange={() => setSelected(ids => shown.every(item => ids.includes(item.id)) ? ids.filter(id => !shown.some(item => item.id === id)) : [...new Set([...ids, ...shown.map(item => item.id)])])} />{t('lifecycle.selectShown')} ({fmtDisplayNumber(shown.length)})</span><span>{t('lifecycle.selected', { count: fmtDisplayNumber(selected.length) })}</span></label>
    </>}
    {mode === 'return' && <>
      <div className="return-context">
        <span>Event stage: <strong>{eventStage}</strong></span>
        <span>Status: <strong>Ready for Checking</strong></span>
        <span><strong>{fmtDisplayNumber(checked)}/{fmtDisplayNumber(items.length)}</strong> checked</span>
        <span><strong>{fmtDisplayNumber(totalQty)}</strong> pcs out</span>
      </div>
      <div className="lifecycle-return-summary">
        <div className="lifecycle-return-flow" aria-hidden="true">
          <div className="lifecycle-return-node">
            <span className="lifecycle-return-icon"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="4" width="18" height="17" rx="2" /><path d="M16 2v4M8 2v4M3 10h18" /></svg></span>
            <small>This event</small>
          </div>
          <div className="lifecycle-return-flow-center">
            <span>+{fmtDisplayNumber(warehouseReturnQty)} pcs</span>
            <i><b /><b /><b /></i>
          </div>
          <div className="lifecycle-return-node">
            <span className="lifecycle-return-icon"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M3 10 12 3l9 7v11H3z" /><path d="M9 21v-8h6v8M3 10h18" /></svg></span>
            <small>Warehouse</small>
          </div>
        </div>
        <strong>{transferredCount > 0 ? 'Returned items go back to warehouses; transferred items move to another event' : 'Reserved stock goes back to the warehouses'}</strong>
        <p>Choose Return to put an item back, or Transfer to move it to another event. Confirm when every item has been resolved.</p>
        <div className="lifecycle-return-totals">
          <span>{fmtDisplayNumber(returnedCount)} to return</span>
          <span>{fmtDisplayNumber(transferredCount)} transferred</span>
          <span>{fmtDisplayNumber(unresolved.length)} to resolve</span>
        </div>
      </div>
      {(() => {
        // QA 2026-11-29 (E2E): "Return" puts the BOOKED qty back even when fewer units were scanned back
        // (4 booked, 3 scanned back → stock +4). Warn until the backend returns only what came back.
        // GROUP events: one scan covers the whole line, so "1 of 3 scanned" is not a shortage.
        const short = isGroupScan(scanType) ? [] : items.filter((item) => Number(item.scan_out) > 0 && Number(item.scan_out) < Number(item.qty)).map((item) => ({ name: item.nama_barang, missing: Number(item.qty) - Number(item.scan_out) }));
        return short.length > 0 && <div className="lifecycle-short-warning" role="alert"><b>{t('qaFix.shortTitle', { count: short.reduce((a, x) => a + x.missing, 0) })}</b><span>{short.map((x) => `${x.name}: ${t('qaFix.shortItem', { count: x.missing })}`).join(' · ')}</span><small>{t('qaFix.shortHint')}</small></div>;
      })()}
    </>}
    <div className={mode === 'return' ? 'lifecycle-return-table' : undefined}>
      {mode === 'return' && <div className="lifecycle-return-table-head"><span>Item</span><span>Qty</span><span>Ownership</span><span>Action</span></div>}
      <div className="lifecycle-item-list">
      {mode === 'ownership' && isFetchingBulkItems && <p className="no-data">{t('wording.loading')}</p>}
      {mode === 'ownership' && isBulkItemsError && <p className="no-data">{t('wording.failedToLoadEventItems')}</p>}
      {(mode === 'ownership' ? shown : items).map(item => {
        const state = local?.items?.[item.id];
        return <div className={`lifecycle-item${mode === 'return' ? ' lifecycle-return-item' : ''}`} key={item.id}>
          <div className="lifecycle-item-row">
            {mode !== 'return' && <input type="checkbox" aria-label={item.nama_barang} checked={mode === 'ownership' ? selected.includes(item.id) : Boolean(state?.checked)} onChange={() => mode === 'ownership' ? setSelected(ids => ids.includes(item.id) ? ids.filter(id => id !== item.id) : [...ids, item.id]) : patchItem(item.id, { checked: !state?.checked })} />}
            <div className="lifecycle-item-info">
              <strong>{item.nama_barang}</strong>
              <div>{item.area_name}</div>
              {mode === 'return' && item.checked_note && <small className="lifecycle-item-check-note">{item.checked_note}</small>}
            </div>
            {mode === 'return' ? (
              <>
              <span className="lifecycle-return-qty">{fmtDisplayNumber(item.qty)} {item.satuan}</span>
              <div className="lifecycle-return-ownership">
                {ownershipsOf(item).map(value => <span key={value} className={`badge ${ownershipClass(value)}`}>{value}</span>)}
              </div>
              </>
            ) : ownershipsOf(item).map(value => <span key={value} className={`badge ${ownershipClass(value)}`}>{value}</span>)}
            {mode === 'ownership' && selected.includes(item.id) && !ownershipsOf(item).includes(target) && <span>→ {target}</span>}
            {mode === 'return' && (state?.resolution ? <div className="lifecycle-return-actions"><span className="lifecycle-resolution">
              <span className="badge badge-green">{t(`lifecycle.${state.resolution}`)}</span>
              <button type="button" className="lifecycle-rollback" title={t('wording.rollback')} aria-label={t('wording.rollback')} onClick={() => rollbackResolution(item.id)}><IconHistory /></button>
            </span></div> : <div className="lifecycle-return-actions">
              <button className="btn-save-modal" onClick={() => patchItem(item.id, { resolution: 'returned' })}>{t('lifecycle.return')}</button>
              <button className="btn-ia-move" onClick={() => { setTransferId(item.id); setTargetEvent(''); setTargetStage(''); setTargetArea(''); setTargetSubArea(''); }}>{t('lifecycle.transfer')}</button>
            </div>)}
          </div>
          {mode === 'return' && transferId === item.id && !state?.resolution && <div className="lifecycle-transfer">
            <div className="transfer-box-title">Transfer to another event</div>
            <SearchableSelect value={targetEvent} onChange={v => { setTargetEvent(String(v)); setTargetStage(''); }} placeholder={t('lifecycle.targetEvent')} options={candidates.map(e => ({ value: e.id, label: e.name }))} />
            <SearchableSelect value={targetStage} onChange={v => setTargetStage(String(v))} disabled={!targetEvent} placeholder={t('lifecycle.targetStage')} options={targetStages.map(s => ({ value: s.id, label: s.name }))} />
            <SearchableSelect value={targetArea} onChange={v => { setTargetArea(String(v)); setTargetSubArea(''); }} placeholder={t('wording.selectArea')} options={areas.map(area => ({ value: area.id, label: area.name }))} />
            <SearchableSelect value={targetSubArea} onChange={v => setTargetSubArea(String(v))} disabled={!targetArea} placeholder={subAreas.length ? t('wording.selectSubArea') : t('wording.noSubAreas')} options={subAreas.map(subArea => ({ value: subArea.id, label: subArea.sub_area_name }))} />
            <button className="btn-save-modal" disabled={!targetEvent || !targetStage || !targetArea || !targetSubArea} onClick={() => transfer(item)}>{t('common.actions.confirmTransfer', { defaultValue: t('common.actions.apply') })}</button>
          </div>}
        </div>;
      })}
      {!isFetchingBulkItems && !isBulkItemsError && (mode === 'ownership' ? shown : items).length === 0 && <p className="no-data">{t('wording.noItemsFound')}</p>}
      </div>
    </div>
  </Modal>;
}
