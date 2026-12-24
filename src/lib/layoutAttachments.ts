import type { Shape } from './warehouseLayout';

// Attachments on layout blocks and pins: photo IDs and optional server URLs, plus the items a block needs.
// Warehouse and event photos use their backend APIs; browser previews retain the IndexedDB fallback.
// Stored inside the layout JSON as `shape.attach` (optional, so old layouts load unchanged). Pure functions only.

export interface AttachImage { id: string; caption?: string; url?: string; photoId?: number }
/** `key`: 'bg:<barang_gudang id>' (warehouse stock line) or 'ev:<event item line id>' (booked event line). */
export interface AttachItem { key: string; name: string; qty: number; unit?: string; photo?: string }
export interface ShapeAttach { images?: AttachImage[]; items?: AttachItem[] }
export const MAX_IMAGES = 12;

const str = (v: unknown, max = 200) => (typeof v === 'string' ? v.slice(0, max) : '');
/** Clean one attachment object from storage / an imported file. Returns undefined when empty. */
export function normalizeAttach(raw: unknown): ShapeAttach | undefined {
  if (!raw || typeof raw !== 'object') return undefined;
  const r = raw as { images?: unknown; items?: unknown; photos?: unknown };
  // accept a bare list of ids too (`photos: ['img…']`), the shape a first draft could have saved
  const imgSrc = Array.isArray(r.images) ? r.images : Array.isArray(r.photos) ? r.photos : [];
  const images: AttachImage[] = [];
  for (const i of imgSrc) {
    const id = typeof i === 'string' ? i : str((i as AttachImage)?.id, 64);
    if (id && !images.some((x) => x.id === id)) images.push({ id, caption: typeof i === 'string' ? '' : str((i as AttachImage).caption, 140), ...(typeof i !== 'string' && (i as AttachImage).url ? { url: str((i as AttachImage).url, 4000) } : {}), ...(typeof i !== 'string' && Number.isInteger((i as AttachImage).photoId) && Number((i as AttachImage).photoId) > 0 ? { photoId: Number((i as AttachImage).photoId) } : {}) });
  }
  const items: AttachItem[] = [];
  for (const i of Array.isArray(r.items) ? r.items : []) {
    const it = i as Partial<AttachItem>;
    const key = str(it?.key, 40); const qty = Math.floor(Number(it?.qty));
    if (!key || !(qty > 0)) continue;
    const prev = items.find((x) => x.key === key);
    if (prev) prev.qty += qty;
    else items.push({ key, name: str(it.name) || key, qty, ...(it.unit ? { unit: str(it.unit, 20) } : {}), ...(it.photo ? { photo: str(it.photo, 500) } : {}) });
  }
  const out: ShapeAttach = {};
  if (images.length) out.images = images.slice(0, MAX_IMAGES);
  if (items.length) out.items = items;
  return out.images || out.items ? out : undefined;
}
/** Migration on load / import: normalise every shape's `attach`, drop empty ones. */
export function normalizeShapes<T extends Shape>(shapes: T[]): T[] {
  return shapes.map((s) => {
    if (!('attach' in s)) return s;
    const attach = normalizeAttach(s.attach);
    const rest = { ...s };
    delete rest.attach;
    return attach ? { ...rest, attach } : rest;
  });
}

export const attachCounts = (s: Pick<Shape, 'attach'>) => ({ images: s.attach?.images?.length ?? 0, items: (s.attach?.items ?? []).reduce((a, i) => a + i.qty, 0), lines: s.attach?.items?.length ?? 0 });

const clean = (a: ShapeAttach): ShapeAttach | undefined => normalizeAttach(a);
export function addImages(a: ShapeAttach | undefined, ids: string[]) { return clean({ ...a, images: [...(a?.images ?? []), ...ids.map((id) => ({ id, caption: '' }))] }); }
export function removeImage(a: ShapeAttach | undefined, id: string) { return clean({ ...a, images: (a?.images ?? []).filter((i) => i.id !== id) }); }
export function setCaption(a: ShapeAttach | undefined, id: string, caption: string) { return clean({ ...a, images: (a?.images ?? []).map((i) => (i.id === id ? { ...i, caption } : i)) }); }
/** Add an item (qty adds up when the item is already attached). */
export function addItem(a: ShapeAttach | undefined, item: AttachItem) { return clean({ ...a, items: [...(a?.items ?? []), item] }); }
/** Set the quantity of an attached item; 0 or less removes it. */
export function setItemQty(a: ShapeAttach | undefined, key: string, qty: number) {
  return clean({ ...a, items: (a?.items ?? []).map((i) => (i.key === key ? { ...i, qty: Math.floor(qty) } : i)).filter((i) => i.qty > 0) });
}

/** Total attached qty per item key, over all shapes given (one layout, or every space of an event). */
export function attachedTotals(shapes: Array<Pick<Shape, 'attach'>>) {
  const m = new Map<string, number>();
  for (const s of shapes) for (const i of s.attach?.items ?? []) m.set(i.key, (m.get(i.key) ?? 0) + i.qty);
  return m;
}
/** Items attached more than is booked (event) / in stock (warehouse). Unknown keys count as 0 available. */
export function overAttached(shapes: Array<Pick<Shape, 'attach'>>, available: Map<string, number>) {
  const names = new Map<string, string>();
  for (const s of shapes) for (const i of s.attach?.items ?? []) names.set(i.key, i.name);
  return [...attachedTotals(shapes)].filter(([k, q]) => q > (available.get(k) ?? 0)).map(([key, attached]) => ({ key, name: names.get(key) ?? key, attached, available: available.get(key) ?? 0 }));
}
/**
 * Booked lines not (fully) on the map. A line counts as placed when its area is linked to a block
 * (`linked`) — the whole qty goes there — or by the qty attached to blocks.
 */
export function unplacedLines<L extends { key: string; qty: number }>(lines: L[], totals: Map<string, number>, linked: (line: L) => boolean = () => false) {
  return lines.filter((l) => l.qty > 0 && !linked(l)).map((l) => ({ line: l, placed: Math.min(l.qty, totals.get(l.key) ?? 0), missing: Math.max(0, l.qty - (totals.get(l.key) ?? 0)) })).filter((r) => r.missing > 0);
}
