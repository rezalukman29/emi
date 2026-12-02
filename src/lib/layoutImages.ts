// Photos attached to layout blocks / pins (owner 2026-12-01). PREVIEW: browser-only until the upload API exists
// (docs/backend-notes.md "Butuh API: layout attachments"). The image BYTES live in IndexedDB (`emi-layout-images`,
// store `images`), never in localStorage; the layout JSON only keeps the image id + caption, so the layout stays
// small and the 5 MB localStorage quota is not eaten by photos. Images are compressed before storing
// (longest side ≤ 1280 px, JPEG quality 0.75).

const DB = 'emi-layout-images';
const STORE = 'images';
export const MAX_SIDE = 1280;
export const QUALITY = 0.75;

export class ImageStoreError extends Error {
  constructor(public code: 'quota' | 'unsupported' | 'decode' | 'failed') { super(code); }
}

let dbp: Promise<IDBDatabase> | null = null;
function db(): Promise<IDBDatabase> {
  if (typeof indexedDB === 'undefined') return Promise.reject(new ImageStoreError('unsupported'));
  if (!dbp) {
    dbp = new Promise((resolve, reject) => {
      const req = indexedDB.open(DB, 1);
      req.onupgradeneeded = () => { if (!req.result.objectStoreNames.contains(STORE)) req.result.createObjectStore(STORE); };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => { dbp = null; reject(new ImageStoreError('unsupported')); };
    });
  }
  return dbp;
}
function tx<T>(mode: IDBTransactionMode, run: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  return db().then((d) => new Promise<T>((resolve, reject) => {
    const t = d.transaction(STORE, mode);
    const req = run(t.objectStore(STORE));
    t.oncomplete = () => resolve(req.result);
    t.onabort = t.onerror = () => {
      const name = (t.error ?? req.error)?.name;
      reject(new ImageStoreError(name === 'QuotaExceededError' ? 'quota' : 'failed'));
    };
  }));
}

/** Longest side scaled down to `max`; never scales up. Pure (unit-tested). */
export function fitSize(w: number, h: number, max = MAX_SIDE) {
  if (w <= 0 || h <= 0) return { w: 0, h: 0 };
  const k = Math.min(1, max / Math.max(w, h));
  return { w: Math.round(w * k), h: Math.round(h * k) };
}

/** Decode, scale down and re-encode as JPEG. */
export async function compressImage(file: Blob): Promise<Blob> {
  let bmp: ImageBitmap;
  try { bmp = await createImageBitmap(file); } catch { throw new ImageStoreError('decode'); }
  const { w, h } = fitSize(bmp.width, bmp.height);
  const canvas = document.createElement('canvas');
  canvas.width = w; canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new ImageStoreError('unsupported');
  ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, w, h); // transparent PNG → white, not black
  ctx.drawImage(bmp, 0, 0, w, h);
  bmp.close?.();
  const out = await new Promise<Blob | null>((r) => canvas.toBlob(r, 'image/jpeg', QUALITY));
  if (!out) throw new ImageStoreError('decode');
  return out;
}

const newImageId = () => `img${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
export async function putImage(file: Blob): Promise<string> {
  const blob = await compressImage(file);
  const id = newImageId();
  await tx('readwrite', (s) => s.put(blob, id));
  return id;
}
export const getImage = (id: string) => tx<Blob | undefined>('readonly', (s) => s.get(id) as IDBRequest<Blob | undefined>);
export const deleteImage = (id: string) => tx('readwrite', (s) => s.delete(id)).catch(() => undefined);

const urls = new Map<string, Promise<string | null>>();
/** Object URL for an image id (cached for the page's lifetime; null when the photo is not in this browser). */
export function imageUrl(id: string): Promise<string | null> {
  let p = urls.get(id);
  if (!p) {
    p = getImage(id).then((b) => (b ? URL.createObjectURL(b) : null)).catch(() => null);
    urls.set(id, p);
  }
  return p;
}

// ── housekeeping (review 2026-12-02): photos of deleted blocks stayed in IndexedDB forever ──
/** Every image id referenced anywhere in a stored layout JSON value. */
export function collectImageIds(value: unknown, out = new Set<string>()): Set<string> {
  if (Array.isArray(value)) value.forEach((v) => collectImageIds(v, out));
  else if (value && typeof value === 'object') {
    const o = value as Record<string, unknown>;
    if (Array.isArray(o.images)) for (const im of o.images) if (im && typeof (im as { id?: unknown }).id === 'string') out.add((im as { id: string }).id);
    Object.values(o).forEach((v) => collectImageIds(v, out));
  }
  return out;
}
/** Time an image was stored, from its id (img<base36 ms>…); 0 when unknown. */
export const imageTime = (id: string) => { const m = /^img([0-9a-z]{8})/.exec(id); return m ? parseInt(m[1], 36) : 0; };
/** Ids to delete: not referenced by any saved layout and older than the grace period (unsaved drafts keep theirs). */
export function orphanIds(stored: string[], referenced: Set<string>, now: number, graceMs = 24 * 3600 * 1000) {
  return stored.filter((id) => !referenced.has(id) && imageTime(id) > 0 && now - imageTime(id) > graceMs);
}
const LAYOUT_KEYS = ['emi.whLayout.v1', 'emi.eventLayout.v2', 'emi.eventLayout.v1'];
/** Removes photos no saved layout uses any more. Safe to call on page load; never throws. */
export async function sweepOrphanImages(): Promise<number> {
  try {
    const refs = new Set<string>();
    for (const k of LAYOUT_KEYS) { try { const raw = localStorage.getItem(k); if (raw) collectImageIds(JSON.parse(raw), refs); } catch { /* unreadable → skip */ } }
    const keys = await tx<IDBValidKey[]>('readonly', (st) => st.getAllKeys());
    const gone = orphanIds(keys.map(String), refs, Date.now());
    for (const id of gone) await deleteImage(id);
    return gone.length;
  } catch { return 0; }
}
