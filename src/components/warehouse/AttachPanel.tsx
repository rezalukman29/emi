import { useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'react-toastify';
import { ImageStoreError, deleteImage, imageUrl, putImage } from '../../lib/layoutImages';
import { MAX_IMAGES, addItem, removeImage, setCaption, setItemQty, type AttachImage, type ShapeAttach } from '../../lib/layoutAttachments';
import type { Shape } from '../../lib/warehouseLayout';
import { getPhotoUrl } from '../../utils/function';

// Photos + items attached to one layout block or pin (owner 2026-12-01). Shared by the warehouse and event editors
// (editable) and their read-only map views. Event and warehouse photos use their respective backend
// uploadPhoto callbacks; browser previews keep the IndexedDB fallback.

export interface CatalogItem { key: string; name: string; unit?: string; photo?: string; available: number; hint?: string }

export function Thumb({ id, alt, className = '', src }: { id: string; alt: string; className?: string; src?: string }) {
  const [url, setUrl] = useState<string | null | undefined>(undefined);
  useEffect(() => { if (src) { setUrl(src); return; } let live = true; void imageUrl(id).then((u) => { if (live) setUrl(u); }); return () => { live = false; }; }, [id, src]);
  if (url === undefined) return <span className={`wl-att-thumb loading ${className}`} aria-hidden="true" />;
  if (!url) return <span className={`wl-att-thumb missing ${className}`} title={alt}>?</span>;
  return <img className={`wl-att-thumb ${className}`} src={getPhotoUrl(url)} alt={alt} loading="lazy" />;
}

export function Lightbox({ images, start, onClose, onCaption }: { images: AttachImage[]; start: number; onClose: () => void; onCaption?: (id: string, caption: string) => void }) {
  const { t } = useTranslation();
  const [i, setI] = useState(start);
  const ref = useRef<HTMLDivElement>(null);
  const img = images[Math.min(i, images.length - 1)];
  useEffect(() => {
    const prev = document.activeElement as HTMLElement | null;
    ref.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      if (e.key === 'ArrowRight') setI((n) => (n + 1) % images.length);
      if (e.key === 'ArrowLeft') setI((n) => (n - 1 + images.length) % images.length);
    };
    window.addEventListener('keydown', onKey);
    return () => { window.removeEventListener('keydown', onKey); prev?.focus?.(); };
  }, [images.length, onClose]);
  if (!img) return null;
  return (
    <div className="wl-lightbox" role="dialog" aria-modal="true" aria-label={t('layoutAttach.viewer')} tabIndex={-1} ref={ref} onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <figure>
        <Thumb src={img.url} id={img.id} alt={img.caption || t('layoutAttach.photo')} className="big" />
        <figcaption>
          {onCaption
            ? <input value={img.caption ?? ''} maxLength={140} placeholder={t('layoutAttach.captionPh')} aria-label={t('layoutAttach.caption')} onChange={(e) => onCaption(img.id, e.target.value)} />
            : <span>{img.caption || t('layoutAttach.noCaption')}</span>}
          <span className="wl-lb-count">{t('layoutAttach.counter', { n: i + 1, total: images.length })}</span>
        </figcaption>
      </figure>
      {images.length > 1 && <>
        <button type="button" className="wl-lb-nav prev" aria-label={t('layoutAttach.prev')} onClick={() => setI((n) => (n - 1 + images.length) % images.length)}>‹</button>
        <button type="button" className="wl-lb-nav next" aria-label={t('layoutAttach.next')} onClick={() => setI((n) => (n + 1) % images.length)}>›</button>
      </>}
      <button type="button" className="wl-lb-close" aria-label={t('layoutAttach.close')} onClick={onClose}>×</button>
    </div>
  );
}

interface Props {
  shape: Shape;
  editable: boolean;
  onChange?: (attach: ShapeAttach | undefined) => void;
  catalog: CatalogItem[];
  /** total attached per item key over the whole layout / plan (for the "more than booked / in stock" warning) */
  totals: Map<string, number>;
  /** 'stock' (warehouse) or 'booked' (event) — wording of the available amount */
  source: 'stock' | 'booked';
  loadingCatalog?: boolean;
  uploadPhoto?: (file: File) => Promise<AttachImage>;
  onBusyChange?: (busy: boolean) => void;
}

export default function AttachPanel({ shape, editable, onChange, catalog, totals, source, loadingCatalog, uploadPhoto, onBusyChange }: Props) {
  const { t } = useTranslation();
  const att = shape.attach;
  const images = att?.images ?? [];
  const items = att?.items ?? [];
  const [view, setView] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [q, setQ] = useState('');
  const fileRef = useRef<HTMLInputElement>(null);
  const byKey = useMemo(() => new Map(catalog.map((c) => [c.key, c])), [catalog]);
  const needle = q.trim().toLowerCase();
  const hits = needle.length >= 2 ? catalog.filter((c) => c.name.toLowerCase().includes(needle)).slice(0, 8) : [];

  async function onFiles(files: FileList | null) {
    if (!files?.length || !onChange) return;
    const room = MAX_IMAGES - images.length;
    if (room <= 0) { toast.warn(t('layoutAttach.tooMany', { max: MAX_IMAGES })); return; }
    setBusy(true);
    onBusyChange?.(true);
    const uploaded: AttachImage[] = [];
    const ids: string[] = [];
    try {
      for (const f of [...files].slice(0, room)) {
        if (!f.type.startsWith('image/')) continue;
        if (uploadPhoto) uploaded.push(await uploadPhoto(f));
        else ids.push(await putImage(f));
      }
    } catch (e) {
      const code = e instanceof ImageStoreError ? e.code : 'failed';
      toast.error(uploadPhoto && e instanceof Error ? e.message : t(`layoutAttach.err.${code}`));
    } finally {
      setBusy(false);
      onBusyChange?.(false);
    }
    if (uploaded.length) { onChange({ ...att, images: [...images, ...uploaded] }); toast.success(t('layoutAttach.added', { count: uploaded.length })); }
    if (ids.length) { onChange(addImages(att, ids)); toast.success(t('layoutAttach.added', { count: ids.length })); }
    if (files.length > room) toast.warn(t('layoutAttach.tooMany', { max: MAX_IMAGES }));
  }

  return (
    <div className="wl-attach">
      <div className="wl-att-head">
        <h3>{t('layoutAttach.photos', { count: images.length })}</h3>
        {editable && <button type="button" className="btn btn-ghost" disabled={busy || images.length >= MAX_IMAGES} onClick={() => fileRef.current?.click()}>{busy ? t('layoutAttach.saving') : t('layoutAttach.addPhotos')}</button>}
      </div>
      <input ref={fileRef} type="file" accept={uploadPhoto ? "image/jpeg,image/png,image/webp" : "image/*"} multiple hidden onChange={(e) => { void onFiles(e.target.files); e.target.value = ''; }} />
      {images.length ? (
        <ul className="wl-att-grid">
          {images.map((img, i) => (
            <li key={img.id}>
              <button type="button" className="wl-att-open" onClick={() => setView(i)} aria-label={t('layoutAttach.open', { caption: img.caption || t('layoutAttach.photo') })}>
                <Thumb src={img.url} id={img.id} alt={img.caption || t('layoutAttach.photo')} />
                {img.caption && <span className="wl-att-cap">{img.caption}</span>}
              </button>
              {editable && <button type="button" className="wl-att-x" aria-label={t('layoutAttach.removePhoto')} onClick={() => { onChange?.(removeImage(att, img.id)); if (!uploadPhoto) void deleteImage(img.id); }}>×</button>}
            </li>
          ))}
        </ul>
      ) : <p className="wl-att-empty">{editable ? t('layoutAttach.noPhotosEdit') : t('layoutAttach.noPhotos')}</p>}

      <div className="wl-att-head"><h3>{t('layoutAttach.items', { count: items.length })}</h3></div>
      {items.length ? (
        <ul className="wl-att-items">
          {items.map((it) => {
            const c = byKey.get(it.key);
            const avail = c?.available ?? 0;
            const over = (totals.get(it.key) ?? it.qty) > avail;
            return (
              <li key={it.key} className={over ? 'over' : ''}>
                {it.photo || c?.photo ? <img className="wl-att-thumb sm" src={getPhotoUrl(it.photo || c?.photo)} alt="" loading="lazy" /> : <span className="wl-att-thumb sm initial" aria-hidden="true">{it.name.slice(0, 1).toUpperCase()}</span>}
                <span className="wl-att-name">{it.name}
                  <small>{over ? t(source === 'stock' ? 'layoutAttach.overStock' : 'layoutAttach.overBooked', { total: totals.get(it.key) ?? it.qty, avail }) : t(source === 'stock' ? 'layoutAttach.inStock' : 'layoutAttach.booked', { avail })}</small>
                </span>
                {editable
                  ? <input type="number" min={0} value={it.qty} aria-label={t('layoutAttach.qtyOf', { name: it.name })} onChange={(e) => onChange?.(setItemQty(att, it.key, Number(e.target.value) || 0))} />
                  : <b>{it.qty}</b>}
                <small className="wl-att-unit">{it.unit || c?.unit || t('layoutAttach.pcs')}</small>
                {editable && <button type="button" className="wl-att-x inline" aria-label={t('layoutAttach.removeItem', { name: it.name })} onClick={() => onChange?.(setItemQty(att, it.key, 0))}>×</button>}
              </li>
            );
          })}
        </ul>
      ) : <p className="wl-att-empty">{editable ? t(source === 'stock' ? 'layoutAttach.noItemsEditStock' : 'layoutAttach.noItemsEditEvent') : t('layoutAttach.noItems')}</p>}
      {editable && <>
        <input className="wl-search" placeholder={t(source === 'stock' ? 'layoutAttach.searchStock' : 'layoutAttach.searchEvent')} value={q} onChange={(e) => setQ(e.target.value)} aria-label={t('layoutAttach.search')} />
        {loadingCatalog && needle.length >= 2 && <p className="wl-att-empty">{t('layoutAttach.loading')}</p>}
        {!loadingCatalog && needle.length >= 2 && !hits.length && <p className="wl-att-empty">{t('layoutAttach.noMatch')}</p>}
        {hits.length > 0 && <ul className="wl-candidates">{hits.map((c) => (
          <li key={c.key}><button type="button" onClick={() => { onChange?.(addItem(att, { key: c.key, name: c.name, qty: 1, ...(c.unit ? { unit: c.unit } : {}), ...(c.photo ? { photo: c.photo } : {}) })); setQ(''); }}>
            <span>{c.name}</span><small>{c.hint ? `${c.hint} · ` : ''}{t(source === 'stock' ? 'layoutAttach.inStock' : 'layoutAttach.booked', { avail: c.available })}</small>
          </button></li>
        ))}</ul>}
      </>}
      {view !== null && images.length > 0 && <Lightbox images={images} start={view} onClose={() => setView(null)} onCaption={editable && onChange ? (id, cap) => onChange(setCaption(att, id, cap)) : undefined} />}
    </div>
  );
}
