import ax from '../service/axios';
import { fetchAllPages } from './fetchAllPages';
import { lineMovement } from './scanMovement';

// Item history line (owner 2026-11-27: "in Warehouse Inventory I want to see an item's history: which events used it
// and when"). Built from EXISTING endpoints, in the browser:
//   • events  → GET /v2/event-filter (every lifecycle) + GET /v3/fix-list-item-event per event (lines carry
//               barang_gudang_id, qty, scan out/in, scan dates, returned / transferred flags)
//   • counts  → GET /v1/stock-opname (lines matched by item name + warehouse id; they carry no barang_gudang_id)
//   • changes → GET /v1/barang-gudang-history/{id} (exists, but empty on staging 2026-11-27)
// Scanning every event is slow (≈56 events on staging), so the index is built once per session (6 requests at a
// time) and shared. A real endpoint is in docs/backend-notes.md (F-16): GET /v1/barang-gudang/{id}/timeline.

export interface EventUsage {
  eventId: number; eventName: string; lifecycle: string;
  loadIn: string; start: string; end: string; // yyyy-mm-dd
  // warehouse side: scanOut = left the warehouse, scanIn = came back (see scanMovement.ts)
  qty: number; scanOut: number; scanIn: number; scanOutAt: string; scanInAt: string;
  returned: boolean; transferredOut: boolean; transferredIn: boolean;
}
export type UsageState = 'planned' | 'out' | 'back' | 'late' | 'partial' | 'transferred' | 'unscanned';

const LIFECYCLES = ['upcoming', 'on-going', 'ready-to-close', 'checking-inventory', 'returned-completed', 'transferred'] as const;
const day = (v: unknown) => { const s = String(v ?? '').slice(0, 10); return /^\d{4}-\d{2}-\d{2}$/.test(s) ? s : ''; };
const goTime = (v: unknown) => { const o = v as { Time?: string; Valid?: boolean } | string | null; if (!o) return ''; if (typeof o === 'string') return o.startsWith('0001') ? '' : o; return o.Valid && o.Time ? o.Time : ''; };

type Progress = { done: number; total: number };
let progressListeners = new Set<(p: Progress) => void>();
export function onIndexProgress(fn: (p: Progress) => void) { progressListeners.add(fn); return () => { progressListeners.delete(fn); }; }

async function pool<T>(items: T[], size: number, run: (item: T) => Promise<void>) {
  let i = 0;
  await Promise.all(Array.from({ length: Math.min(size, items.length) }, async () => { while (i < items.length) { const item = items[i++]; await run(item); } }));
}

/** barang_gudang_id → every event line that used it (newest event first). */
export async function buildEventIndex(): Promise<Record<number, EventUsage[]>> {
  const lists = await Promise.all(LIFECYCLES.map((status) => fetchAllPages('/v2/event-filter', { limit: 100, status }, 50, true).then((rows) => ({ status, rows }))));
  const events = new Map<number, { id: number; name: string; lifecycle: string; loadIn: string; start: string; end: string; n: number; scanType: string }>();
  for (const { status, rows } of lists) for (const e of rows) {
    const id = Number(e.id); if (events.has(id)) continue;
    events.set(id, { id, name: String(e.name ?? `#${id}`), lifecycle: String(e.lifecycle_status ?? status), loadIn: day(e.date_event), start: day(e.event_start), end: day(e.event_end), n: Number(e.total_items) || 0, scanType: String(e.scan_type ?? '') });
  }
  const todo = [...events.values()].filter((e) => e.n > 0);
  const index: Record<number, EventUsage[]> = {};
  let done = 0;
  progressListeners.forEach((l) => l({ done, total: todo.length }));
  await pool(todo, 6, async (ev) => {
    // QA 2026-12-24: one retry, then fail loudly. A swallowed error made the item look "never used" for 10 minutes.
    const load = () => ax.get('/v3/fix-list-item-event', { params: { event_id: ev.id, order: 'asc' } });
    const { data } = await load().catch(load);
    for (const l of (data?.data ?? []) as Array<Record<string, unknown>>) {
      const bg = Number(l.barang_gudang_id); if (!bg) continue;
      const move = lineMovement(l, ev.scanType);
      const same = (index[bg] ??= []).find((x) => x.eventId === ev.id);
      if (same) { // the item sits in several areas of one event → one entry
        same.qty += Number(l.qty) || 0; same.scanOut += move.out; same.scanIn += move.back;
        same.scanOutAt = same.scanOutAt || goTime(l.scan_in_date); same.scanInAt = same.scanInAt || goTime(l.scan_out_date);
        same.transferredOut = same.transferredOut && Number(l.is_transfer_to_other_event) === 1; // moved only when every line moved
        same.transferredIn = same.transferredIn || Number(l.is_transfer_from_other_event) === 1;
        same.returned = same.returned && Number(l.is_returned) === 1; continue;
      }
      index[bg].push({
        eventId: ev.id, eventName: ev.name, lifecycle: ev.lifecycle, loadIn: ev.loadIn, start: ev.start, end: ev.end,
        qty: Number(l.qty) || 0, scanOut: move.out, scanIn: move.back,
        scanOutAt: goTime(l.scan_in_date), scanInAt: goTime(l.scan_out_date),
        returned: Number(l.is_returned) === 1, transferredOut: Number(l.is_transfer_to_other_event) === 1, transferredIn: Number(l.is_transfer_from_other_event) === 1,
      });
    }
    done += 1;
    progressListeners.forEach((l) => l({ done, total: todo.length }));
  });
  for (const list of Object.values(index)) list.sort((a, b) => (b.start || b.loadIn).localeCompare(a.start || a.loadIn));
  return index;
}

export function usageState(u: EventUsage, today: string): UsageState {
  const closed = ['checking-inventory', 'returned-completed'].includes(u.lifecycle);
  if (u.transferredOut) return 'transferred';
  if (u.scanOut > 0) {
    if (u.returned || u.scanIn >= u.scanOut) return 'back'; // everything that left came back
    if (u.end && u.end < today && !closed) return 'late'; // QA L-2: partly back after the end date is still late
    return u.scanIn > 0 ? 'partial' : 'out';
  }
  // never scanned out
  if ((u.start || u.loadIn) > today || !(u.start || u.loadIn)) return 'planned';
  return u.returned ? 'back' : 'unscanned';
}
/** Units still away at this event (scanned out, not yet back). */
export const stillOut = (u: EventUsage) => Math.max(0, u.scanOut - u.scanIn);

export interface CountEntry { id: number; period: string; flag: string; at: string; before: number; after: number; condition: string; notes: string }
/** Stock counts that touched this item (matched by name + warehouse, the opname lines have no stock-row id). */
export async function fetchCounts(name: string, gudangId: number): Promise<CountEntry[]> {
  const sessions = await fetchAllPages<Record<string, any>>('/v1/stock-opname', { limit: 100 }); // QA L-4: every page
  const out: CountEntry[] = [];
  const key = name.trim().toLowerCase();
  for (const s of sessions) {
    for (const line of (s.data ?? []) as Array<Record<string, any>>) {
      if (String(line.barang?.nama ?? '').trim().toLowerCase() === key && Number(line.barang?.gudang_id) === gudangId) {
        out.push({ id: Number(line.id), period: String(s.period ?? ''), flag: String(s.flag ?? ''), at: String(s.created_at ?? '').slice(0, 10), before: Number(line.stock_old) || 0, after: Number(line.stock_new) || 0, condition: String(line.condition ?? ''), notes: String(line.notes ?? '') });
      }
    }
  }
  return out.sort((a, b) => b.at.localeCompare(a.at));
}

export interface ChangeEntry { at: string; qty: number; note: string; by: string }
export async function fetchChanges(bgId: number): Promise<ChangeEntry[]> {
  const { data } = await ax.get(`/v1/barang-gudang-history/${bgId}`).catch(() => ({ data: null }));
  return ((data?.data ?? []) as Array<Record<string, any>>).map((h) => ({ at: String(h.created_at ?? ''), qty: Number(h.qty) || 0, note: String(h.keterangan ?? ''), by: String(h.email ?? '') }));
}
// keep a stable reference for hot reload
export function _resetProgressListeners() { progressListeners = new Set(); }
