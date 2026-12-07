// Event parties (owner 2026-12-03: "a Party menu in the event to add who is involved and their role").
// Event parties are stored by the event parties API.

export const PARTY_ROLES = ['client', 'couple', 'planner', 'venue', 'vendor', 'crew', 'mc', 'photo', 'music', 'security', 'other'] as const;
export type PartyRole = typeof PARTY_ROLES[number];
export interface Party {
  id: string; eventId: number;
  name: string; role: PartyRole; roleNote: string; // roleNote = free text, e.g. "Florist", "Father of the bride"
  company: string; phone: string; email: string; note: string;
  main: boolean; // main contact for that role
  createdAt: string; updatedAt: string;
}
export type PartyInput = Omit<Party, 'id' | 'eventId' | 'createdAt' | 'updatedAt'>;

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
