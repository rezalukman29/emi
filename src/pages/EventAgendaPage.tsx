import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { AgendaCalendar } from '../components/event/EventTimelinePanel';
import { AGENDA_TYPES, sortAgenda, updateAgenda, useAgenda, type AgendaType } from '../lib/eventTimeline';
import '../eventTimeline.css';

// Event Agenda (owner 2026-11-27): every event's timeline items in one calendar + "this week" list, so the team sees
// what is coming across all events. Editing happens in Event Detail → Timeline. PREVIEW: browser storage (F-17).

export default function EventAgendaPage() {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const locale = i18n.language === 'id' ? 'id-ID' : 'en-GB';
  const all = useAgenda();
  const tday = new Date().toLocaleDateString('en-CA');
  const [month, setMonth] = useState(tday.slice(0, 7));
  const [types, setTypes] = useState<Set<AgendaType>>(new Set());
  const [onlyOpen, setOnlyOpen] = useState(false);
  const items = useMemo(() => all.filter((a) => (!types.size || types.has(a.type)) && (!onlyOpen || a.status === 'planned')).sort(sortAgenda), [all, types, onlyOpen]);
  const inDays = (n: number) => { const d = new Date(`${tday}T12:00:00`); d.setDate(d.getDate() + n); return d.toISOString().slice(0, 10); };
  const week = items.filter((a) => a.date >= tday && a.date <= inDays(6) && a.status !== 'cancelled');
  const overdue = items.filter((a) => a.date < tday && a.status === 'planned');
  const events = new Set(all.map((a) => a.eventId)).size;
  const chips = new Map<string, Array<{ key: string; label: string; cls: string; onClick?: () => void; title?: string }>>();
  for (const a of items) chips.set(a.date, [...(chips.get(a.date) ?? []), { key: a.id, label: `${a.time ? `${a.time} ` : ''}${a.title}`, title: `${a.eventName} · ${a.title}`, cls: `t-${a.type} s-${a.status}`, onClick: () => navigate(`/event-detail?id=${a.eventId}&view=timeline`) }]);
  const fmt = (iso: string) => new Date(`${iso}T12:00:00`).toLocaleDateString(locale, { weekday: 'short', day: 'numeric', month: 'short' });

  const row = (a: (typeof items)[number]) => (
    <li key={a.id} className={`tl-item t-${a.type} s-${a.status}${a.status === 'planned' && a.date < tday ? ' overdue' : ''}`}>
      <button type="button" className="tl-check" aria-pressed={a.status === 'done'} title={t('timeline.markDone')} onClick={() => updateAgenda(a.id, { status: a.status === 'done' ? 'planned' : 'done' })}>{a.status === 'done' ? '✓' : ''}</button>
      <div className="tl-item-body">
        <div className="tl-item-top"><span className="tl-time">{fmt(a.date)}{a.time ? ` · ${a.time}` : ''}</span><span className={`tl-type-chip t-${a.type}`}>{t(`timeline.type.${a.type}`)}</span></div>
        <b>{a.title}</b>
        <Link className="tl-event-link" to={`/event-detail?id=${a.eventId}&view=timeline`}>{a.eventName}</Link>
      </div>
    </li>
  );

  return (
    <div className="ag-page">
      <header className="ag-head">
        <div>
          <h1 className="page-title" style={{ margin: 0 }}>{t('agenda.title')}</h1>
          <p className="wh-sub">{t('agenda.subtitle')}</p>
        </div>
        <span className="ck-preview-badge" title={t('timeline.previewNote')}>{t('whLayout.previewBadge')}</span>
      </header>
      <div className="ag-kpis">
        <div><b>{week.length}</b><span>{t('agenda.kpi.week')}</span></div>
        <div className={overdue.length ? 'bad' : ''}><b>{overdue.length}</b><span>{t('agenda.kpi.overdue')}</span></div>
        <div><b>{items.filter((a) => a.status === 'planned' && a.date >= tday).length}</b><span>{t('agenda.kpi.upcoming')}</span></div>
        <div><b>{events}</b><span>{t('agenda.kpi.events')}</span></div>
      </div>
      <div className="tl-filters">
        {AGENDA_TYPES.map((ty) => <button key={ty} type="button" className={`tl-type t-${ty}${types.has(ty) ? ' on' : ''}`} aria-pressed={types.has(ty)} onClick={() => setTypes((s) => { const n = new Set(s); if (n.has(ty)) n.delete(ty); else n.add(ty); return n; })}>{t(`timeline.type.${ty}`)}</button>)}
        <label className="tl-toggle"><input type="checkbox" checked={onlyOpen} onChange={(e) => setOnlyOpen(e.target.checked)} />{t('agenda.onlyOpen')}</label>
      </div>
      {all.length === 0 ? (
        <section className="card tl-start"><b>{t('agenda.emptyTitle')}</b><p>{t('agenda.emptyBody')}</p><Link className="btn btn-primary" to="/event">{t('agenda.goEvents')}</Link></section>
      ) : (
        <div className="ag-body">
          <section className="card ag-cal"><AgendaCalendar month={month} setMonth={setMonth} chips={chips} locale={locale} /></section>
          <aside className="ag-side">
            {overdue.length > 0 && <section className="card"><h3 className="ag-h late">{t('agenda.overdue', { count: overdue.length })}</h3><ol className="tl-list">{overdue.slice(0, 8).map(row)}</ol></section>}
            <section className="card"><h3 className="ag-h">{t('agenda.thisWeek')}</h3>{week.length ? <ol className="tl-list">{week.map(row)}</ol> : <p className="tl-empty">{t('agenda.weekEmpty')}</p>}</section>
          </aside>
        </div>
      )}
    </div>
  );
}
