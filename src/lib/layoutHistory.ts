// Human label for one edit step of an event plan (owner 2026-12-03: "in edit mode I want to see the history and undo").
// Pure: compares two snapshots; no labels are stored, so every existing commit gets a readable step for free.
import type { EventPlan } from './eventLayout';

type T = (key: string, opts?: Record<string, unknown>) => string;
export type ChangeKind = 'spaceAdded' | 'spaceRemoved' | 'spaceRenamed' | 'added' | 'removed' | 'moved' | 'edited' | 'venue' | 'assigned' | 'other';
export interface PlanChange { kind: ChangeKind; name: string; count: number; space: string }

export function diffPlan(prev: EventPlan, next: EventPlan): PlanChange {
  const pIds = new Map(prev.spaces.map((s) => [s.id, s])); const nIds = new Map(next.spaces.map((s) => [s.id, s]));
  const addedSp = next.spaces.find((s) => !pIds.has(s.id)); if (addedSp) return { kind: 'spaceAdded', name: addedSp.name, count: 1, space: addedSp.name };
  const removedSp = prev.spaces.find((s) => !nIds.has(s.id)); if (removedSp) return { kind: 'spaceRemoved', name: removedSp.name, count: 1, space: removedSp.name };
  for (const n of next.spaces) {
    const p = pIds.get(n.id); if (!p || p === n) continue;
    if (p.name !== n.name) return { kind: 'spaceRenamed', name: n.name, count: 1, space: n.name };
    const a = p.layout, b = n.layout; if (a === b) continue;
    const before = new Map(a.shapes.map((s) => [s.id, s]));
    const after = new Map(b.shapes.map((s) => [s.id, s]));
    const added = b.shapes.filter((s) => !before.has(s.id)); if (added.length) return { kind: 'added', name: added[0].name, count: added.length, space: n.name };
    const removed = a.shapes.filter((s) => !after.has(s.id)); if (removed.length) return { kind: 'removed', name: removed[0].name, count: removed.length, space: n.name };
    const changed = b.shapes.filter((s) => before.get(s.id) !== s);
    if (changed.length) {
      const moved = changed.every((s) => { const o = before.get(s.id)!; return (o.x !== s.x || o.y !== s.y) && o.w === s.w && o.h === s.h && o.name === s.name && o.rot === s.rot; });
      return { kind: moved ? 'moved' : 'edited', name: changed[0].name, count: changed.length, space: n.name };
    }
    if (a.cols !== b.cols || a.rows !== b.rows || a.outline !== b.outline || a.bg !== b.bg) return { kind: 'venue', name: n.name, count: 1, space: n.name };
    if (a.assign !== b.assign) return { kind: 'assigned', name: n.name, count: 1, space: n.name };
  }
  return { kind: 'other', name: '', count: 1, space: '' };
}
export const describePlanChange = (prev: EventPlan, next: EventPlan, t: T) => { const c = diffPlan(prev, next); return t(`layoutHistory.${c.kind}`, { name: c.name, count: c.count, space: c.space }); };
