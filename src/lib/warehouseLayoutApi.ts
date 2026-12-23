import type { Layout, Shape } from './warehouseLayout';
import type { AttachImage } from './layoutAttachments';
import type { StockRow, Warehouse } from './warehouseHub';
import type { LayoutCatalogItem, LayoutDetail, LayoutPhoto, LayoutPutPayload, LayoutWarehouse } from '../hooks/api/warehouseLayoutContract';

export function photoFromApi(photo: LayoutPhoto): AttachImage {
  return { id: `remote:${photo.photo_id}`, photoId: photo.photo_id, url: photo.file_url, caption: photo.caption ?? '' };
}
export function layoutFromApi(detail?: LayoutDetail): Layout | null {
  if (!detail?.has_layout || !detail.layout) return null;
  const l = detail.layout;
  return {
    warehouseId: detail.warehouse_id, cols: l.cols, rows: l.rows, updatedAt: l.updated_at ?? '',
    equipment: l.equipment, locZone: l.location_prefix, outline: l.outline,
    bg: l.background ? { src: l.background.file_url, opacity: l.background.opacity, photoId: l.background.photo_id } : null,
    shapes: (l.shapes ?? []).map(({ attachments, round, ...shape }) => ({
      ...shape, ...(round ? { roundCorners: round } : {}),
      attach: attachments ? {
        images: (attachments.photos ?? []).map(photoFromApi),
        items: (attachments.items ?? []).map((it) => ({ key: `bg:${it.barang_gudang_id}`, name: it.name || `#${it.barang_gudang_id}`, qty: it.qty, unit: it.unit })),
      } : undefined,
    })),
    assign: Object.fromEntries((l.placements ?? []).map((p) => [p.barang_gudang_id, p.bay && p.level ? `${p.shape_id}@${p.bay}.${p.level}` : p.shape_id])),
  };
}
export function layoutToApi(layout: Layout, version: number): LayoutPutPayload {
  const shapes = layout.shapes.map((s) => {
    const { attach, round, roundCorners, seats: _seats, ...shape } = s;
    const photos = (attach?.images ?? []).map((im) => {
      if (!im.photoId || !im.url) throw new Error('Upload local photos before saving this layout.');
      return { photo_id: im.photoId, file_url: im.url, caption: im.caption ?? '' };
    });
    const items = (attach?.items ?? []).map((it) => {
      if (!/^bg:[1-9]\d*$/.test(it.key)) throw new Error('Invalid warehouse item reference.');
      return { barang_gudang_id: Number(it.key.slice(3)), qty: it.qty };
    });
    return { ...shape, ...(roundCorners ? { round: roundCorners } : {}), ...(round && !s.form ? { form: 'ellipse' as const } : {}), attachments: { photos, items } };
  });
  if (layout.bg && !layout.bg.photoId) throw new Error('Upload the floor plan photo before saving.');
  return {
    version, schema_version: 1, cols: layout.cols, rows: layout.rows, equipment: layout.equipment ?? 'handPallet', location_prefix: layout.locZone ?? '', outline: layout.outline ?? null,
    shapes, background: layout.bg ? { photo_id: layout.bg.photoId!, file_url: layout.bg.src, opacity: layout.bg.opacity } : null,
    placements: Object.entries(layout.assign).map(([bgId, target]) => {
      const [shape_id, slot] = target.split('@');
      const [bay, level] = (slot ?? '').split('.').map(Number);
      return { barang_gudang_id: Number(bgId), shape_id, ...(slot ? { bay, level } : {}) };
    }),
  };
}
export function warehouseFromApi(w: LayoutWarehouse): Warehouse {
  return { id: w.warehouse_id, name: w.name, location: w.location, pic: w.pic, virtual: !w.is_physical, totalItems: w.total_item_lines };
}
export function stockFromApi(it: LayoutCatalogItem, manualIds?: Set<number>): StockRow {
  const status = it.stock_status?.toLowerCase();
  return { bgId: it.barang_gudang_id, barangId: it.barang_id, name: it.name, stock: it.stock, min: it.minimum_stock,
    level: status === 'critical' || status === 'low' ? status : it.stock <= 0 ? 'critical' : it.stock < it.minimum_stock ? 'low' : 'ok',
    rack: manualIds?.has(it.barang_gudang_id) || it.placement_source?.toUpperCase() === 'MANUAL' ? undefined : it.placement?.bay && it.placement.level ? `${it.placement.shape_code}-${String(it.placement.bay).padStart(2, '0')}-${it.placement.level}` : it.placement?.shape_code, shelfLevel: it.placement?.level ? String(it.placement.level) : undefined };
}
/** All photo references, including duplicates: remove a file only after the saved snapshot no longer uses it. */
export function layoutPhotoIds(layout: Layout | null): Set<number> {
  const ids = new Set<number>();
  if (layout?.bg?.photoId) ids.add(layout.bg.photoId);
  layout?.shapes.forEach((s) => s.attach?.images?.forEach((im) => { if (im.photoId) ids.add(im.photoId); }));
  return ids;
}
export function geometryOnly(layout: Layout): Layout {
  return { ...layout, assign: {}, bg: null, shapes: layout.shapes.map(({ attach: _attach, ...s }): Shape => s) };
}
