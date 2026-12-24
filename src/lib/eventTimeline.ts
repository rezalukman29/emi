import { useSyncExternalStore } from 'react';
import { lineMovement } from './scanMovement';

// Event timeline / agenda (owner 2026-11-27): per event, a list of agenda items on dates (several per date allowed):
// "1st meet the client, 2nd vendor meeting, …". Shown as a list and as a month calendar in Event Detail → Timeline,
// across all events in the "Event Agenda" menu, and in the event report next to the warehouse milestones.
// PREVIEW: stored in THIS browser (localStorage `emi.eventTimeline.v1`) until the API in docs/backend-notes.md F-17.

export type AgendaType = 'client' | 'vendor' | 'internal' | 'site' | 'deadline' | 'payment' | 'other';
export type AgendaStatus = 'planned' | 'done' | 'cancelled';
export interface AgendaItem {
  id: string; eventId: number; eventName: string;
  date: string; // yyyy-mm-dd
  time: string; // HH:mm or ''
  endTime: string;
  type: AgendaType; title: string; detail: string; pic: string; location: string;
  status: AgendaStatus; createdAt: string; updatedAt: string;
}
export const AGENDA_TYPES: AgendaType[] = ['client', 'vendor', 'internal', 'site', 'deadline', 'payment', 'other'];

interface State { version: 1; items: AgendaItem[] }
const KEY = 'emi.eventTimeline.v1';
const EMPTY: State = { version: 1, items: [] };
function load(): State { try { const p = JSON.parse(localStorage.getItem(KEY) || 'null') as State | null; return p?.version === 1 ? p : EMPTY; } catch { return EMPTY; } }
let state = load();
const listeners = new Set<() => void>();
const emit = () => { try { localStorage.setItem(KEY, JSON.stringify(state)); } catch { /* storage blocked */ } listeners.forEach((l) => l()); };
window.addEventListener('storage', (e) => { if (e.key === KEY) { state = load(); listeners.forEach((l) => l()); } });
const subscribe = (l: () => void) => { listeners.add(l); return () => { listeners.delete(l); }; };

export function useAgenda(): AgendaItem[] { return useSyncExternalStore(subscribe, () => state.items); }
export const sortAgenda = (a: AgendaItem, b: AgendaItem) => a.date.localeCompare(b.date) || (a.time || '99').localeCompare(b.time || '99') || a.createdAt.localeCompare(b.createdAt);

let seq = 0;
const newId = () => `ag${Date.now().toString(36)}${(seq++).toString(36)}`;
export function addAgenda(items: Array<Omit<AgendaItem, 'id' | 'createdAt' | 'updatedAt'>>) {
  const now = new Date().toISOString();
  state = { ...state, items: [...state.items, ...items.map((i) => ({ ...i, id: newId(), createdAt: now, updatedAt: now }))] };
  emit();
}
export function updateAgenda(id: string, patch: Partial<AgendaItem>) {
  state = { ...state, items: state.items.map((i) => (i.id === id ? { ...i, ...patch, updatedAt: new Date().toISOString() } : i)) };
  emit();
}
export function removeAgenda(id: string) { state = { ...state, items: state.items.filter((i) => i.id !== id) }; emit(); }

export const addDaysIso = (iso: string, n: number) => { const d = new Date(`${iso}T12:00:00`); d.setDate(d.getDate() + n); return d.toISOString().slice(0, 10); };

/** A typical preparation plan counted back from the event day (owner can edit / delete any line after adding). */
export const PREP_TEMPLATE: Array<{ offset: number; type: AgendaType; key: string; time: string }> = [
  { offset: -90, type: 'client', key: 'kickoff', time: '10:00' },
  { offset: -75, type: 'site', key: 'siteVisit', time: '14:00' },
  { offset: -60, type: 'vendor', key: 'vendorBriefing', time: '10:00' },
  { offset: -45, type: 'payment', key: 'dp', time: '' },
  { offset: -30, type: 'client', key: 'designApproval', time: '13:00' },
  { offset: -21, type: 'internal', key: 'itemsFinal', time: '' },
  { offset: -14, type: 'vendor', key: 'technicalMeeting', time: '10:00' },
  { offset: -7, type: 'deadline', key: 'finalCheck', time: '' },
  { offset: -3, type: 'payment', key: 'finalPayment', time: '' },
  { offset: -1, type: 'internal', key: 'loadingBrief', time: '16:00' },
  { offset: 1, type: 'client', key: 'review', time: '' },
];

// ── Warehouse milestones, read-only, from real event data ──
export type MilestoneKind = 'loadIn' | 'start' | 'end' | 'firstOut' | 'allOut' | 'firstBack' | 'allBack' | 'returnDue';
export interface Milestone { kind: MilestoneKind; date: string; time: string; detail: string; late?: boolean }
const goTime = (v: unknown) => { const o = v as { Time?: string; Valid?: boolean } | string | null; if (!o) return ''; if (typeof o === 'string') return o.startsWith('0001') ? '' : o; return o.Valid && o.Time ? o.Time : ''; };
const isoDay = (v: unknown) => { const s = String(v ?? '').slice(0, 10); return /^\d{4}-\d{2}-\d{2}$/.test(s) ? s : ''; };

export function warehouseMilestones(event: { date_event?: unknown; event_start?: unknown; event_end?: unknown; scan_type?: unknown } | null, lines: Array<Record<string, unknown>>, today: string): Milestone[] {
  if (!event) return [];
  const out: Milestone[] = [];
  const loadIn = isoDay(event.date_event); const start = isoDay(event.event_start); const end = isoDay(event.event_end);
  const qty = lines.reduce((a, l) => a + (Number(l.qty) || 0), 0);
  const moves = lines.map((l) => lineMovement(l, event.scan_type)); // scan_in = left the warehouse, scan_out = back
  const outQty = moves.reduce((a, m) => a + m.out, 0);
  const backQty = moves.reduce((a, m) => a + m.back, 0);
  const outs = lines.map((l) => goTime(l.scan_in_date)).filter(Boolean).sort();
  const backs = lines.map((l) => goTime(l.scan_out_date)).filter(Boolean).sort();
  if (loadIn) out.push({ kind: 'loadIn', date: loadIn, time: '', detail: `${qty}` });
  if (start) out.push({ kind: 'start', date: start, time: String(event.event_start ?? '').slice(11, 16), detail: '' });
  if (end) out.push({ kind: 'end', date: end, time: String(event.event_end ?? '').slice(11, 16), detail: '' });
  if (outs.length) out.push({ kind: 'firstOut', date: outs[0].slice(0, 10), time: outs[0].slice(11, 16), detail: `${outQty}/${qty}` });
  if (outs.length && qty > 0 && outQty >= qty) out.push({ kind: 'allOut', date: outs[outs.length - 1].slice(0, 10), time: outs[outs.length - 1].slice(11, 16), detail: `${qty}` });
  if (backs.length) out.push({ kind: 'firstBack', date: backs[0].slice(0, 10), time: backs[0].slice(11, 16), detail: `${backQty}/${outQty || qty}` });
  if (backs.length && outQty > 0 && backQty >= outQty) out.push({ kind: 'allBack', date: backs[backs.length - 1].slice(0, 10), time: backs[backs.length - 1].slice(11, 16), detail: `${backQty}` });
  else if (end) out.push({ kind: 'returnDue', date: addDaysIso(end, 1), time: '', detail: `${outQty > 0 ? outQty - backQty : qty}`, late: end < today && outQty > backQty /* QA L-5: same rule as Hub and item history */ });
  return out.sort((a, b) => a.date.localeCompare(b.date) || a.time.localeCompare(b.time));
}
