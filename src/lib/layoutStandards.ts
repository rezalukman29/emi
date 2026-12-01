import type { Layout, Shape } from './warehouseLayout';

// Real-world planning standards for the warehouse and event layout editors (research 2026-12-01,
// docs/layout-research-2026-12-01.md). Pure functions only (no React / storage) so they are unit-tested.
// 1 grid unit = 1 metre everywhere. These are PLANNING figures, not legal limits: the venue / building
// management and local fire rules have the final say.

// ── Warehouse ──
/** Handling equipment that must turn in the aisles between racks. Minimum clear aisle (metres). */
export type Equipment = 'manual' | 'handPallet' | 'reach' | 'forklift';
export const AISLE_MIN: Record<Equipment, number> = {
  manual: 1.0, // picking on foot with a trolley (pedestrian lane ≈ 1 m)
  handPallet: 1.8, // hand pallet truck turning a 1.2 m pallet
  reach: 2.8, // reach truck (narrow-aisle selective racking 2.8–3.2 m)
  forklift: 3.6, // counterbalance forklift (≈ 12 ft)
};
export const EQUIPMENTS = Object.keys(AISLE_MIN) as Equipment[];
export const equipmentOf = (l: Pick<Layout, 'equipment'>): Equipment => (l.equipment && l.equipment in AISLE_MIN ? l.equipment : 'handPallet');

/** Rack presets: bay width × depth (m), levels. A rack of n bays is n × bayW long. */
export type RackPreset = 'shelving' | 'longspan' | 'pallet';
export const RACK_PRESETS: Record<RackPreset, { bayW: number; depth: number; levels: number; bays: number; height: number }> = {
  shelving: { bayW: 1.0, depth: 0.5, levels: 5, bays: 5, height: 2.0 }, // boltless / slotted-angle shelving
  longspan: { bayW: 2.0, depth: 0.6, levels: 4, bays: 3, height: 2.4 }, // long-span for decor boxes, linen
  pallet: { bayW: 2.7, depth: 1.1, levels: 3, bays: 3, height: 4.5 }, // selective pallet rack, 2 pallets / beam
};
export function rackFromPreset(p: RackPreset, bays = RACK_PRESETS[p].bays) {
  const r = RACK_PRESETS[p];
  return { w: Math.round(r.bayW * bays * 100) / 100, h: r.depth, bays, levels: r.levels };
}

const isRectish = (s: Shape) => !s.rot && (!s.form || s.form === 'rect') && !s.round;
/** Clear gap between two parallel boxes that face each other (null when they do not face). */
export function facingGap(a: Shape, b: Shape): { gap: number; along: number } | null {
  const ox = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x);
  const oy = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y);
  if (ox > 0.3 && oy <= 0) return { gap: -oy, along: ox };
  if (oy > 0.3 && ox <= 0) return { gap: -ox, along: oy };
  return null;
}

/** Racks / bulk lanes whose working aisle is narrower than the equipment needs. Back-to-back (gap 0) is fine. */
export function tightAisles(layout: Layout): Array<{ ids: [string, string]; gap: number; min: number }> {
  const min = AISLE_MIN[equipmentOf(layout)];
  const list = layout.shapes.filter((s) => (s.kind === 'rack' || s.kind === 'bulk') && isRectish(s));
  const walls = layout.shapes.filter((s) => (s.kind === 'wall' || s.kind === 'rack' || s.kind === 'bulk') && isRectish(s));
  const out: Array<{ ids: [string, string]; gap: number; min: number }> = [];
  const seen = new Set<string>();
  for (const a of list) {
    // nearest facing neighbour on each side only (the shape that actually bounds the aisle)
    const best = new Map<string, { s: Shape; gap: number }>();
    for (const b of walls) {
      if (b.id === a.id) continue;
      const f = facingGap(a, b);
      if (!f) continue;
      const side = b.y >= a.y + a.h ? 'S' : b.y + b.h <= a.y ? 'N' : b.x >= a.x + a.w ? 'E' : 'W';
      const cur = best.get(side);
      if (!cur || f.gap < cur.gap) best.set(side, { s: b, gap: f.gap });
    }
    for (const { s: b, gap } of best.values()) {
      const key = [a.id, b.id].sort().join('|');
      // touching (gap 0) = back-to-back: that side has no aisle
      if (gap >= 0.05 && gap + 1e-6 < min && !seen.has(key)) { seen.add(key); out.push({ ids: [a.id, b.id], gap: Math.round(gap * 100) / 100, min }); }
    }
  }
  return out;
}

/**
 * Location code: ZONE-AISLE-RACK-BAY-LEVEL style. The rack code already carries the aisle letter + rack number
 * (A01 = aisle A, rack 01), so a slot is `<zone>-<rack>-<bay 2>-<level>` e.g. `GD1-A01-03-2` (zone optional).
 */
export function locationCode(rackCode: string, bay: number, level: number, zone = '') {
  const core = `${rackCode.trim().toUpperCase()}-${String(bay).padStart(2, '0')}-${level}`;
  return zone.trim() ? `${zone.trim().toUpperCase()}-${core}` : core;
}
/** Every slot of every rack (and one per bulk lane), sorted, for printing location labels. */
export function locationList(layout: Layout, zone = ''): Array<{ code: string; rack: string; bay: number; level: number; kind: string }> {
  const rows: Array<{ code: string; rack: string; bay: number; level: number; kind: string }> = [];
  for (const s of layout.shapes) {
    if (s.kind === 'rack') {
      const bays = Math.max(1, s.bays ?? Math.max(s.w, s.h));
      for (let b = 1; b <= bays; b += 1) for (let l = 1; l <= Math.max(1, s.levels); l += 1) rows.push({ code: locationCode(s.code, b, l, zone), rack: s.code, bay: b, level: l, kind: 'rack' });
    } else if (s.kind === 'bulk') rows.push({ code: zone.trim() ? `${zone.trim().toUpperCase()}-${s.code.toUpperCase()}` : s.code.toUpperCase(), rack: s.code, bay: 0, level: 0, kind: 'bulk' });
  }
  return rows.sort((a, b) => a.code.localeCompare(b.code, 'en', { numeric: true }));
}
export function locationCsv(layout: Layout, zone = '') {
  const esc = (v: string | number) => (/[",\n]/.test(String(v)) ? `"${String(v).replace(/"/g, '""')}"` : String(v));
  return ['location,rack,bay,level,type', ...locationList(layout, zone).map((r) => [r.code, r.rack, r.bay || '', r.level || '', r.kind].map(esc).join(','))].join('\n');
}

// ── Events ──
/** Common rental table sizes in Indonesia (diameter / length × width in metres) and comfortable pax. */
export type TablePreset = 'round150' | 'round180' | 'banquet180' | 'banquet240' | 'cocktail';
export const TABLE_PRESETS: Record<TablePreset, { form: 'ellipse' | 'rect'; w: number; h: number; seats: number }> = {
  round150: { form: 'ellipse', w: 1.5, h: 1.5, seats: 8 }, // 60" round: 8 pax (9–10 is cramped)
  round180: { form: 'ellipse', w: 1.8, h: 1.8, seats: 10 }, // 72" round: 10 pax
  banquet180: { form: 'rect', w: 1.8, h: 0.75, seats: 6 }, // 6 ft rectangle: 3 a side
  banquet240: { form: 'rect', w: 2.4, h: 0.75, seats: 8 }, // 8 ft rectangle: 4 a side
  cocktail: { form: 'ellipse', w: 0.8, h: 0.8, seats: 0 }, // standing high table
};
/** Edge-to-edge clearance between seated tables: 2 chairs back to back + a service walkway ≈ 1.5 m (5 ft). */
export const TABLE_CLEARANCE = 1.5;

const isSeatedTable = (s: Shape) => s.kind === 'table' && (s.seats ?? 0) > 1;
/** Edge gap between two tables: circles by centre distance, others by bounding box. */
export function tableGap(a: Shape, b: Shape) {
  const round = (s: Shape) => (s.form === 'ellipse' || s.round) && Math.abs(s.w - s.h) < 0.01;
  if (round(a) && round(b)) return Math.hypot(a.x + a.w / 2 - (b.x + b.w / 2), a.y + a.h / 2 - (b.y + b.h / 2)) - a.w / 2 - b.w / 2;
  const dx = Math.max(0, Math.max(a.x, b.x) - Math.min(a.x + a.w, b.x + b.w));
  const dy = Math.max(0, Math.max(a.y, b.y) - Math.min(a.y + a.h, b.y + b.h));
  return Math.hypot(dx, dy);
}
/** Pairs of seated tables closer than the clearance (overlaps are reported by the overlap check instead). */
export function tightTables(layout: Layout, min = TABLE_CLEARANCE): Array<{ ids: [string, string]; gap: number }> {
  const t = layout.shapes.filter(isSeatedTable);
  const out: Array<{ ids: [string, string]; gap: number }> = [];
  for (let i = 0; i < t.length; i += 1) for (let j = i + 1; j < t.length; j += 1) {
    const g = tableGap(t[i], t[j]);
    if (g > 0.01 && g + 1e-6 < min) out.push({ ids: [t[i].id, t[j].id], gap: Math.round(g * 100) / 100 });
  }
  return out;
}

/** m² per guest (planning figures): seated banquet ≈ 1.1–1.2, theatre ≈ 0.6–0.7, standing ≈ 0.6–0.75. */
export const M2_PER_PAX = { banquet: 1.2, theater: 0.65, standing: 0.65 } as const;
export function polygonArea(pts: Array<[number, number]>) {
  let a = 0;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i, i += 1) a += (pts[j][0] + pts[i][0]) * (pts[j][1] - pts[i][1]);
  return Math.abs(a / 2);
}
export const floorArea = (l: Layout) => Math.round(l.outline && l.outline.length >= 3 ? polygonArea(l.outline) : l.cols * l.rows);
const isExit = (s: Shape) => s.kind === 'dock' && !/load|bongkar|dock|service|crew/i.test(s.name);
export function capacity(l: Layout) {
  const area = floorArea(l);
  const seats = l.shapes.reduce((a, s) => a + (s.kind === 'table' ? s.seats ?? 0 : 0), 0);
  return {
    area, seats, exits: l.shapes.filter(isExit).length,
    banquet: Math.floor(area / M2_PER_PAX.banquet), theater: Math.floor(area / M2_PER_PAX.theater), standing: Math.floor(area / M2_PER_PAX.standing),
  };
}
/** Guest exits needed: 1 up to 50 people, 2 up to 500, 3 up to 1000, 4 above (common building-code rule of thumb). */
export const exitsNeeded = (people: number) => (people <= 50 ? 1 : people <= 500 ? 2 : people <= 1000 ? 3 : 4);
