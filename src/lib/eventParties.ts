// Event parties (owner 2026-12-03: "a Party menu in the event to add who is involved and their role").
// Browser-only preview until the API exists (backend-notes F-21). Pure helpers are unit-tested.
import { useSyncExternalStore } from 'react';

export const PARTY_ROLES = ['client', 'couple', 'planner', 'venue', 'vendor', 'crew', 'mc', 'photo', 'music', 'security', 'other'] as const;
export type PartyRole = typeof PARTY_ROLES[number];
export interface Party {
  id: string; eventId: number;
  name: string; role: PartyRole; roleNote: string; // roleNote = free text, e.g. "Florist", "Father of the bride"
  company: string; phone: string; email: string; note: string;
  main: boolean; // main contact for that role
  createdAt: string; updatedAt: string;
}
interface State { version: 1; items: Party[] }
const KEY = 'emi.eventParties.v1';
const EMPTY: State = { version: 1, items: [] };
function load(): State { try { const p = JSON.parse(localStorage.getItem(KEY) || 'null') as State | null; return p?.version === 1 && Array.isArray(p.items) ? p : EMPTY; } catch { return EMPTY; } }
let state = load();
const listeners = new Set<() => void>();
function emit(): boolean { let ok = true; try { localStorage.setItem(KEY, JSON.stringify(state)); } catch { ok = false; } listeners.forEach((l) => l()); return ok; }
if (typeof window !== 'undefined') window.addEventListener('storage', (e) => { if (e.key === KEY) { state = load(); listeners.forEach((l) => l()); } });
export function useParties(eventId: number): Party[] {
  const all = useSyncExternalStore((l) => { listeners.add(l); return () => { listeners.delete(l); }; }, () => state.items);
  return all.filter((p) => p.eventId === eventId);
}
let seq = 0;
const newId = () => `pt${Date.now().toString(36)}${(seq++).toString(36)}`;
export function addParty(p: Omit<Party, 'id' | 'createdAt' | 'updatedAt'>) { const now = new Date().toISOString(); const item = { ...p, id: newId(), createdAt: now, updatedAt: now }; state = { ...state, items: [...state.items, item] }; return emit() ? item : null; }
export function updateParty(id: string, patch: Partial<Party>) { state = { ...state, items: state.items.map((p) => (p.id === id ? { ...p, ...patch, updatedAt: new Date().toISOString() } : p)) }; return emit(); }
export function removeParty(id: string) { const gone = state.items.find((p) => p.id === id) ?? null; state = { ...state, items: state.items.filter((p) => p.id !== id) }; emit(); return gone; }
export function restoreParty(p: Party) { state = { ...state, items: [...state.items, p] }; emit(); }

// ── pure helpers ──
export const normPhone = (raw: string) => { const d = raw.replace(/[^\d+]/g, ''); if (d.startsWith('+')) return d.slice(1); if (d.startsWith('0')) return `62${d.slice(1)}`; return d; };
export const waLink = (phone: string) => { const n = normPhone(phone); return n.length >= 8 ? `https://wa.me/${n}` : ''; };
export const validEmail = (e: string) => !e || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e.trim());
/** Groups in role order; main contacts first, then by name. */
export function groupParties(list: Party[]) {
  return PARTY_ROLES.map((role) => ({ role, people: list.filter((p) => p.role === role).sort((a, b) => Number(b.main) - Number(a.main) || a.name.localeCompare(b.name)) })).filter((g) => g.people.length);
}
/** Roles every event usually needs but has nobody for yet. */
export const missingKeyRoles = (list: Party[]) => (['client', 'planner', 'venue'] as PartyRole[]).filter((r) => !list.some((p) => p.role === r));
