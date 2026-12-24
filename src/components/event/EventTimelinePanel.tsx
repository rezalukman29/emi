import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'react-toastify';
import Modal from '../Modal';
import useGetEventItem from '../../hooks/api/useGetEventItem';
import useGetEventTimeline from '../../hooks/api/useGetEventTimeline';
import useGetEventTimelineCalendar from '../../hooks/api/useGetEventTimelineCalendar';
import useCreateEventTimeline from '../../hooks/api/useCreateEventTimeline';
import useUpdateEventTimeline from '../../hooks/api/useUpdateEventTimeline';
import useDeleteEventTimeline from '../../hooks/api/useDeleteEventTimeline';
import type { EventTimelineItem, TimelinePayload } from '../../interfaces/EventTimeline';
import {
  AGENDA_TYPES, PREP_TEMPLATE, addAgenda, addDaysIso, removeAgenda, sortAgenda, updateAgenda, useAgenda, warehouseMilestones,
  type AgendaItem, type AgendaStatus, type AgendaType, type Milestone,
} from '../../lib/eventTimeline';
import '../../eventTimeline.css';

// Event timeline (owner 2026-11-27). mode 'edit': Event Detail → Timeline tab (list + calendar, add / edit / done,
// preparation template). mode 'report': read-only two lanes (event agenda | warehouse) for the event report + print.

export interface TimelineEvent { id: number; name: string; date_event?: unknown; event_start?: unknown; event_end?: unknown }
type Draft = Omit<AgendaItem, 'id' | 'createdAt' | 'updatedAt'> & { id?: string };
const today = () => new Date().toLocaleDateString('en-CA');
const isoDay = (v: unknown) => { const s = String(v ?? '').slice(0, 10); return /^\d{4}-\d{2}-\d{2}$/.test(s) ? s : ''; };

export function AgendaForm({ draft, onClose, onSave, onDelete }: { draft: Draft; onClose: () => void; onSave?: (draft: Draft) => Promise<void>; onDelete?: (id: string) => Promise<void> }) {
  const { t } = useTranslation();
  const [d, setD] = useState<Draft>(draft);
  const set = <K extends keyof Draft>(k: K, v: Draft[K]) => setD((x) => ({ ...x, [k]: v }));
  const valid = /^\d{4}-\d{2}-\d{2}$/.test(d.date) && d.title.trim().length > 0 && (!d.endTime || !d.time || d.endTime >= d.time);
  const [busy, setBusy] = useState(false);
  const save = async () => {
    if (!valid || busy) return;
    const clean = { ...d, title: d.title.trim(), detail: d.detail.trim(), pic: d.pic.trim(), location: d.location.trim() };
    setBusy(true);
    try {
      if (onSave) await onSave(clean);
      else if (d.id) updateAgenda(d.id, clean); else { const { id: _id, ...rest } = clean; void _id; addAgenda([rest]); }
      onClose();
    } catch { toast.error(t('recovery.saveFailed')); } finally { setBusy(false); }
  };
  return (
    <Modal open onClose={onClose} title={d.id ? t('timeline.form.edit') : t('timeline.form.add')} footer={<>
      {d.id && <button type="button" className="btn btn-ghost tl-danger" disabled={busy} onClick={async () => { if (!window.confirm(t('timeline.form.deleteConfirm'))) return; setBusy(true); try { if (onDelete) await onDelete(d.id!); else removeAgenda(d.id!); onClose(); } catch { toast.error(t('recovery.saveFailed')); } finally { setBusy(false); } }}>{t('timeline.form.delete')}</button>}
      <button type="button" className="btn btn-ghost" onClick={onClose}>{t('eventChecklist.cancel')}</button>
      <button type="button" className="btn btn-primary" disabled={!valid || busy} onClick={save}>{t('timeline.form.save')}</button>
    </>}>
      <div className="tl-form">
        <label className="wide">{t('timeline.form.title')}<input autoFocus value={d.title} placeholder={t('timeline.form.titlePh')} onChange={(e) => set('title', e.target.value)} onKeyDown={(e) => e.key === 'Enter' && save()} /></label>
        <label>{t('timeline.form.date')}<input type="date" value={d.date} onChange={(e) => set('date', e.target.value)} /></label>
        <div className="tl-time">
          <label>{t('timeline.form.from')}<input type="time" value={d.time} onChange={(e) => set('time', e.target.value)} /></label>
          <label>{t('timeline.form.to')}<input type="time" value={d.endTime} onChange={(e) => set('endTime', e.target.value)} /></label>
        </div>
        <fieldset className="wide tl-types"><legend>{t('timeline.form.type')}</legend>
          {AGENDA_TYPES.map((ty) => <button key={ty} type="button" className={`tl-type t-${ty}${d.type === ty ? ' on' : ''}`} aria-pressed={d.type === ty} onClick={() => set('type', ty)}>{t(`timeline.type.${ty}`)}</button>)}
        </fieldset>
        <label className="wide">{t('timeline.form.detail')}<textarea rows={3} value={d.detail} placeholder={t('timeline.form.detailPh')} onChange={(e) => set('detail', e.target.value)} /></label>
        <label>{t('timeline.form.pic')}<input value={d.pic} onChange={(e) => set('pic', e.target.value)} /></label>
        <label>{t('timeline.form.location')}<input value={d.location} onChange={(e) => set('location', e.target.value)} /></label>
        {d.id && <label>{t('timeline.form.status')}<select value={d.status} onChange={(e) => set('status', e.target.value as AgendaStatus)}>{(['planned', 'done', 'cancelled'] as AgendaStatus[]).map((s) => <option key={s} value={s}>{t(`timeline.status.${s}`)}</option>)}</select></label>}
        {d.endTime && d.time && d.endTime < d.time && <p className="wh-error wide">{t('timeline.form.timeError')}</p>}
      </div>
    </Modal>
  );
}

/** Month grid. `chips` per date; click a day → onDay, click a chip → onChip. */
export function AgendaCalendar({ month, setMonth, chips, onDay, highlight, locale }: {
  month: string; setMonth: (m: string) => void; locale: string;
  chips: Map<string, Array<{ key: string; label: string; cls: string; onClick?: () => void; title?: string }>>;
  onDay?: (date: string) => void; highlight?: { from: string; to: string } | null;
}) {
  const { t } = useTranslation();
  const first = new Date(`${month}-01T12:00:00`);
  const startOffset = (first.getDay() + 6) % 7; // Monday first
  const daysInMonth = new Date(first.getFullYear(), first.getMonth() + 1, 0).getDate();
  const cells = Array.from({ length: Math.ceil((startOffset + daysInMonth) / 7) * 7 }, (_, i) => {
    const d = i - startOffset + 1; if (d < 1 || d > daysInMonth) return null;
    return `${month}-${String(d).padStart(2, '0')}`;
  });
  const shift = (n: number) => { const d = new Date(first); d.setMonth(d.getMonth() + n); setMonth(d.toISOString().slice(0, 7)); };
  const weekdays = Array.from({ length: 7 }, (_, i) => new Date(2024, 0, 1 + i).toLocaleDateString(locale, { weekday: 'short' }));
  const tday = today();
  return (
    <div className="tl-cal">
      <div className="tl-cal-head">
        <button type="button" onClick={() => shift(-1)} aria-label={t('timeline.prevMonth')}>‹</button>
        <b>{first.toLocaleDateString(locale, { month: 'long', year: 'numeric' })}</b>
        <button type="button" onClick={() => shift(1)} aria-label={t('timeline.nextMonth')}>›</button>
        <button type="button" className="tl-cal-today" onClick={() => setMonth(tday.slice(0, 7))}>{t('timeline.today')}</button>
      </div>
      <div className="tl-cal-grid" role="grid">
        {weekdays.map((w) => <span key={w} className="tl-cal-wd">{w}</span>)}
        {cells.map((d, i) => {
          if (!d) return <span key={`x${i}`} className="tl-cal-cell blank" />;
          const list = chips.get(d) ?? [];
          const inEvent = highlight && d >= highlight.from && d <= highlight.to;
          return (
            <div key={d} role="gridcell" className={`tl-cal-cell${d === tday ? ' today' : ''}${inEvent ? ' in-event' : ''}${onDay ? ' clickable' : ''}`} onClick={() => onDay?.(d)} tabIndex={onDay ? 0 : -1} onKeyDown={(e) => { if (e.key === 'Enter') onDay?.(d); }}>
              <span className="tl-cal-num">{Number(d.slice(8))}</span>
              {list.slice(0, 3).map((c) => <button key={c.key} type="button" className={`tl-chip ${c.cls}`} title={c.title ?? c.label} onClick={(e) => { e.stopPropagation(); c.onClick?.(); }}>{c.label}</button>)}
              {list.length > 3 && <span className="tl-more">{t('timeline.more', { count: list.length - 3 })}</span>}
            </div>
          );
        })}
      </div>
    </div>
  );
}

export default function EventTimelinePanel({ event, mode = 'edit' }: { event: TimelineEvent; mode?: 'edit' | 'report' }) {
  const { t, i18n } = useTranslation();
  const locale = i18n.language === 'id' ? 'id-ID' : 'en-GB';
  const all = useAgenda();
  const localAgenda = useMemo(() => all.filter((a) => a.eventId === event.id).sort(sortAgenda), [all, event.id]);
  const lines = useGetEventItem({ params: { event_id: event.id, order: 'asc' }, options: { enabled: event.id > 0 } });
  const lineRows = useMemo(() => { const raw = (lines.data as { data?: unknown } | undefined)?.data; return (Array.isArray(raw) ? raw : []) as Array<Record<string, unknown>>; }, [lines.data]);
  const tday = today();
  const localMilestones = useMemo(() => warehouseMilestones(event, lineRows, tday), [event, lineRows, tday]);
  const eventDay = isoDay(event.event_start) || isoDay(event.date_event);
  const [view, setView] = useState<'list' | 'calendar'>('list');
  const [showWh, setShowWh] = useState(true);
  const [types, setTypes] = useState<Set<AgendaType>>(new Set());
  const [month, setMonth] = useState((eventDay || tday).slice(0, 7));
  const [draft, setDraft] = useState<Draft | null>(null);
  const params = { kind: [...types].map((v) => v === 'site' ? 'SITE_VISIT' : v.toUpperCase()).join(',') || undefined, include_milestones: showWh };
  const listQuery = useGetEventTimeline(event.id, params, mode === 'edit');
  const calendarQuery = useGetEventTimelineCalendar(event.id, { ...params, month }, mode === 'edit' && view === 'calendar');
  const createMutation = useCreateEventTimeline(event.id);
  const updateMutation = useUpdateEventTimeline(event.id);
  const deleteMutation = useDeleteEventTimeline(event.id);
  const responseItems = view === 'calendar' ? calendarQuery.data?.days?.flatMap((day) => day.events ?? []) : listQuery.data?.items;
  const toAgenda = (item: EventTimelineItem): AgendaItem => ({ id: String(item.id), eventId: event.id, eventName: event.name, date: item.date, time: item.start_time?.slice(0, 5) ?? '', endTime: item.end_time?.slice(0, 5) ?? '', type: (item.kind === 'SITE_VISIT' ? 'site' : item.kind?.toLowerCase()) as AgendaType, title: item.title, detail: item.details ?? '', pic: item.pic ?? '', location: item.location ?? '', status: (item.status?.toLowerCase() || 'planned') as AgendaStatus, createdAt: item.created_at ?? '', updatedAt: item.updated_at ?? '' });
  const agenda = mode === 'report' ? localAgenda : (responseItems ?? []).filter((i) => i.id != null && i.source !== 'SYSTEM').map(toAgenda).sort(sortAgenda);
  const milestones: Milestone[] = mode === 'report' ? localMilestones : (responseItems ?? []).filter((i) => i.source === 'SYSTEM' || i.milestone_code).flatMap((i) => { const kind = ({ EVENT_START: 'start', EVENT_END: 'end', ITEMS_DUE_BACK: 'returnDue' } as const)[i.milestone_code as 'EVENT_START' | 'EVENT_END' | 'ITEMS_DUE_BACK']; return kind ? [{ kind, date: i.date, time: i.start_time?.slice(0, 5) ?? '', detail: String(i.item_qty ?? 0) }] : []; });
  const payloadFor = (d: Draft): TimelinePayload => ({ event_id: event.id, title: d.title, date: d.date, kind: d.type === 'site' ? 'SITE_VISIT' : d.type.toUpperCase(), start_time: d.time || null, end_time: d.endTime || null, details: d.detail, pic: d.pic, location: d.location });
  const saveRemote = async (d: Draft) => {
    const payload = payloadFor(d);
    if (d.id) {
      const { event_id: _eventId, ...fields } = payload;
      void _eventId;
      await updateMutation.mutateAsync({ id: d.id, payload: { ...fields, status: d.status.toUpperCase() } });
    } else {
      await createMutation.mutateAsync(payload);
    }
  };

  const blank = (date: string): Draft => ({ eventId: event.id, eventName: event.name, date, time: '', endTime: '', type: 'client', title: '', detail: '', pic: '', location: '', status: 'planned' });
  const fmtDay = (iso: string) => new Date(`${iso}T12:00:00`).toLocaleDateString(locale, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });
  const rel = (iso: string) => { if (!eventDay) return ''; const n = Math.round((new Date(`${iso}T12:00:00`).getTime() - new Date(`${eventDay}T12:00:00`).getTime()) / 86_400_000); return n === 0 ? t('timeline.dDay') : n < 0 ? `H${n}` : `H+${n}`; };
  const shown = agenda.filter((a) => !types.size || types.has(a.type));

  const days = useMemo(() => {
    const map = new Map<string, { agenda: AgendaItem[]; wh: Milestone[] }>();
    for (const a of shown) { const e = map.get(a.date) ?? { agenda: [], wh: [] }; e.agenda.push(a); map.set(a.date, e); }
    if (showWh) for (const m of milestones) { const e = map.get(m.date) ?? { agenda: [], wh: [] }; e.wh.push(m); map.set(m.date, e); }
    return [...map.entries()].sort((a, b) => a[0].localeCompare(b[0]));
  }, [shown, milestones, showWh]);

  const nextUp = shown.find((a) => a.date >= tday && a.status === 'planned');
  const doneCount = agenda.filter((a) => a.status === 'done').length;
  const overdue = agenda.filter((a) => a.status === 'planned' && a.date < tday).length;
  const applyTemplate = async () => {
    if (!eventDay) return;
    // steps whose date has already passed are skipped (a plan started late should not open with a wall of "overdue")
    const steps = PREP_TEMPLATE.filter((p) => addDaysIso(eventDay, p.offset) >= tday);
    const skipped = PREP_TEMPLATE.length - steps.length;
    if (skipped) toast.info(t('timeline.skipped', { count: skipped }));
    try { for (const p of steps) await createMutation.mutateAsync(payloadFor({ eventId: event.id, eventName: event.name, date: addDaysIso(eventDay, p.offset), time: p.time, endTime: '', type: p.type, title: t(`timeline.tpl.${p.key}`), detail: '', pic: '', location: '', status: 'planned' })); } catch { toast.error(t('recovery.saveFailed')); }
  };
  const whLabel = (m: Milestone) => t(`timeline.wh.${m.kind}`, { detail: m.detail });

  const agendaCard = (a: AgendaItem) => (
    <li key={a.id} className={`tl-item t-${a.type} s-${a.status}${a.status === 'planned' && a.date < tday ? ' overdue' : ''}`}>
      {mode === 'edit' && <button type="button" className="tl-check" aria-pressed={a.status === 'done'} title={a.status === 'done' ? t('timeline.markPlanned') : t('timeline.markDone')} onClick={() => { void updateMutation.mutateAsync({ id: a.id, payload: { status: a.status === 'done' ? 'PLANNED' : 'DONE' } }).catch(() => toast.error(t('recovery.saveFailed'))); }}>{a.status === 'done' ? '✓' : ''}</button>}
      <div className="tl-item-body" onClick={() => mode === 'edit' && setDraft(a)} role={mode === 'edit' ? 'button' : undefined} tabIndex={mode === 'edit' ? 0 : -1} onKeyDown={(e) => { if (mode === 'edit' && e.key === 'Enter') setDraft(a); }}>
        <div className="tl-item-top">
          <span className="tl-time">{a.time ? `${a.time}${a.endTime ? `–${a.endTime}` : ''}` : t('timeline.allDay')}</span>
          <span className={`tl-type-chip t-${a.type}`}>{t(`timeline.type.${a.type}`)}</span>
          {a.status === 'cancelled' && <span className="tl-status">{t('timeline.status.cancelled')}</span>}
          {a.status === 'planned' && a.date < tday && <span className="tl-status late">{t('timeline.overdue')}</span>}
        </div>
        <b>{a.title}</b>
        {a.detail && <p>{a.detail}</p>}
        {(a.pic || a.location) && <span className="tl-meta">{[a.pic && `PIC ${a.pic}`, a.location].filter(Boolean).join(' · ')}</span>}
      </div>
    </li>
  );
  const whRow = (m: Milestone, i: number) => (
    <li key={`wh${i}`} className={`tl-item wh k-${m.kind}${m.late ? ' overdue' : ''}`}>
      <span className="tl-wh-icon" aria-hidden="true">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M3 9l9-6 9 6v11a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1z" /><path d="M7 21v-8h10v8" /></svg>
      </span>
      <div className="tl-item-body">
        <div className="tl-item-top">{m.time && <span className="tl-time">{m.time}</span>}<span className="tl-type-chip wh">{t('timeline.warehouse')}</span>{m.late && <span className="tl-status late">{t('timeline.lateReturn')}</span>}</div>
        <b>{whLabel(m)}</b>
      </div>
    </li>
  );

  // ── report: two lanes ──
  if (mode === 'report') {
    return (
      <section className="card tl-report">
        <header className="tl-head"><div><h3>{t('timeline.reportTitle')}</h3><p>{t('timeline.reportSub', { agenda: agenda.length, done: doneCount, wh: milestones.length })}</p></div>
          <button type="button" className="btn btn-ghost no-print" onClick={() => window.print()}>{t('evLayout.print')}</button></header>
        {days.length === 0 ? <p className="tl-empty">{t('timeline.reportEmpty')}</p> : (
          <div className="tl-lanes">
            <div className="tl-lane-head"><span /><b>{t('timeline.laneEvent')}</b><b>{t('timeline.laneWarehouse')}</b></div>
            {days.map(([date, d]) => (
              <div key={date} className={`tl-lane-row${date === eventDay ? ' dday' : ''}${date === tday ? ' today' : ''}`}>
                <div className="tl-lane-date"><b>{fmtDay(date)}</b>{eventDay && <span>{rel(date)}</span>}</div>
                <ol className="tl-list">{d.agenda.map(agendaCard)}</ol>
                <ol className="tl-list">{d.wh.map(whRow)}</ol>
              </div>
            ))}
          </div>
        )}
        <p className="tl-foot">{t('timeline.previewNote')}</p>
      </section>
    );
  }

  const chips = new Map<string, Array<{ key: string; label: string; cls: string; onClick?: () => void; title?: string }>>();
  for (const [date, d] of days) chips.set(date, [
    ...d.agenda.map((a) => ({ key: a.id, label: `${a.time ? `${a.time} ` : ''}${a.title}`, cls: `t-${a.type} s-${a.status}`, onClick: () => setDraft(a) })),
    ...d.wh.map((m, i) => ({ key: `wh${i}`, label: whLabel(m), cls: 'wh' })),
  ]);

  return (
    <section className="card tl-panel">
      <header className="tl-head">
        <div>
          <h3>{t('timeline.title')}</h3>
          <p>{agenda.length ? t('timeline.summary', { count: agenda.length, done: doneCount }) : t('timeline.emptySub')}{overdue ? ` · ${t('timeline.overdueCount', { count: overdue })}` : ''}</p>
        </div>
        <div className="tl-actions">
          <div className="ck-segment" role="group">
            <button type="button" className={view === 'list' ? 'active' : ''} aria-pressed={view === 'list'} onClick={() => setView('list')}>{t('timeline.viewList')}</button>
            <button type="button" className={view === 'calendar' ? 'active' : ''} aria-pressed={view === 'calendar'} onClick={() => setView('calendar')}>{t('timeline.viewCalendar')}</button>
          </div>
          <button type="button" className="btn btn-primary" onClick={() => setDraft(blank(nextUp?.date ?? tday))}>{t('timeline.add')}</button>
        </div>
      </header>

      {nextUp && <div className="tl-next"><span>{t('timeline.next')}</span><b>{nextUp.title}</b><em>{fmtDay(nextUp.date)}{nextUp.time ? ` · ${nextUp.time}` : ''}</em></div>}

      <div className="tl-filters">
        {AGENDA_TYPES.map((ty) => <button key={ty} type="button" className={`tl-type t-${ty}${types.has(ty) ? ' on' : ''}`} aria-pressed={types.has(ty)} onClick={() => setTypes((s) => { const n = new Set(s); if (n.has(ty)) n.delete(ty); else n.add(ty); return n; })}>{t(`timeline.type.${ty}`)}</button>)}
        <label className="tl-toggle"><input type="checkbox" checked={showWh} onChange={(e) => setShowWh(e.target.checked)} />{t('timeline.showWarehouse')}</label>
      </div>

      {(view === 'calendar' ? calendarQuery.isError : listQuery.isError) && <p role="alert">{t('recovery.loadFailed')} <button type="button" onClick={() => (view === 'calendar' ? calendarQuery : listQuery).refetch()}>{t('recovery.retry')}</button></p>}
      {(view === 'calendar' ? calendarQuery.isLoading : listQuery.isLoading) && <p>{t('wording.loading')}</p>}
      {(view === 'calendar' ? calendarQuery.isSuccess : listQuery.isSuccess) && types.size === 0 && agenda.length === 0 && (
        <div className="tl-start">
          <b>{t('timeline.startTitle')}</b>
          <p>{eventDay ? t('timeline.startBody', { date: fmtDay(eventDay) }) : t('timeline.startNoDate')}</p>
          <div className="wl-row">
            {eventDay && <button type="button" className="btn btn-primary" onClick={applyTemplate}>{t('timeline.useTemplate', { count: PREP_TEMPLATE.filter((p) => addDaysIso(eventDay, p.offset) >= tday).length })}</button>}
            <button type="button" className="btn btn-ghost" onClick={() => setDraft(blank(tday))}>{t('timeline.addFirst')}</button>
          </div>
        </div>
      )}

      {view === 'calendar' ? (
        <AgendaCalendar month={month} setMonth={setMonth} chips={chips} locale={locale} onDay={(d) => setDraft(blank(d))} highlight={eventDay ? { from: isoDay(event.date_event) || eventDay, to: isoDay(event.event_end) || eventDay } : null} />
      ) : days.length > 0 && (
        <ol className="tl-days">
          {days.map(([date, d]) => (
            <li key={date} className={`tl-day${date === eventDay ? ' dday' : ''}${date === tday ? ' today' : ''}${date < tday ? ' past' : ''}`}>
              <div className="tl-day-head">
                <span className="tl-day-dot" aria-hidden="true" />
                <b>{fmtDay(date)}</b>
                {eventDay && <span className="tl-rel">{rel(date)}</span>}
                {date === tday && <span className="tl-today-tag">{t('timeline.today')}</span>}
                <button type="button" className="tl-add-here" onClick={() => setDraft(blank(date))} aria-label={t('timeline.addOn', { date: fmtDay(date) })}>+</button>
              </div>
              <ol className="tl-list">{d.agenda.map(agendaCard)}{d.wh.map(whRow)}</ol>
            </li>
          ))}
        </ol>
      )}
      {draft && <AgendaForm draft={draft} onClose={() => setDraft(null)} onSave={saveRemote} onDelete={async (id) => { await deleteMutation.mutateAsync(id); }} />}
    </section>
  );
}
