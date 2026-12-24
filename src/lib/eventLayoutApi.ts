import type { EventLayoutDto, LayoutSpaceDto } from '../interfaces/EventLayoutApi';
import type { EventPlan } from './eventLayout';
export function layoutFromApi(data: EventLayoutDto): EventPlan {
  return { updatedAt: data.updated_at, spaces: (data.spaces ?? []).map(sp => ({ id: sp.id, name: sp.name, layout: {
    warehouseId: data.event_id, cols: sp.width, rows: sp.depth, updatedAt: data.updated_at, outline: sp.outline,
    bg: sp.background ? { src: sp.background.url, opacity: sp.background.opacity, photoId: sp.background.photo_id } : null,
    assign: Object.fromEntries((sp.area_assignments ?? []).map(a => [a.event_item_id, a.shape_id])),
    shapes: (sp.shapes ?? []).map(s => ({ id: s.id, kind: s.kind, code: s.code ?? '', name: s.name ?? '', x: s.x, y: s.y, w: s.width, h: s.depth, rot: s.rotation, form: s.form, points: s.points, role: s.role, seats: s.seats, locked: s.locked, note: s.note, levels: 1, capacity: 0,
      attach: { images: (s.photos ?? []).map(p => ({ id: String(p.id), url: p.url, caption: p.caption })), items: (s.items ?? []).map(i => ({ key: `ev:${i.event_item_id}`, name: i.name ?? `#${i.event_item_id}`, qty: i.qty, unit: i.unit, photo: i.photo_url })) }
    }))
  } })) };
}
export function layoutToApi(plan: EventPlan): LayoutSpaceDto[] {
  for (const { layout } of plan.spaces) {
    if (layout.bg && (!layout.bg.photoId || !/^https?:\/\//.test(layout.bg.src))) {
      throw new Error('layoutAttach.remotePhotoRequired');
    }
    for (const shape of layout.shapes) {
      if (shape.attach?.items?.some(item => !/^ev:[1-9]\d*$/.test(item.key) || !Number.isInteger(item.qty) || item.qty < 1)) {
        throw new Error('layoutAttach.invalidEventItem');
      }
    }
  }
  return plan.spaces.map(sp => ({ id: sp.id, name: sp.name, width: sp.layout.cols, depth: sp.layout.rows, outline: sp.layout.outline ?? null,
    background: sp.layout.bg ? { photo_id: sp.layout.bg.photoId ?? 0, url: sp.layout.bg.src, opacity: sp.layout.bg.opacity } : null,
    area_assignments: Object.entries(sp.layout.assign).map(([id, shape_id]) => ({ event_item_id: Number(id), shape_id })).filter(a => sp.layout.shapes.some(s => s.id === a.shape_id)),
    shapes: sp.layout.shapes.map(s => ({ id: s.id, kind: s.kind, code: s.code, name: s.name, x: s.x, y: s.y, width: s.w, depth: s.h, rotation: s.rot ?? 0, form: s.form ?? (s.round ? 'ellipse' : 'rect'), points: s.points, role: s.role, seats: s.seats, locked: s.locked ?? false, note: s.note ?? '',
      photos: (s.attach?.images ?? []).map(p => { if (!Number(p.id) || !p.url) throw new Error('layoutAttach.remotePhotoRequired'); return { id: Number(p.id), url: p.url, caption: p.caption ?? '' }; }),
      items: (s.attach?.items ?? []).map(i => ({ event_item_id: Number(i.key.replace('ev:', '')), qty: i.qty }))
    }))
  }));
}
export function layoutPhotoIds(plan: EventPlan | null): Set<number> {
  return new Set((plan?.spaces ?? []).flatMap(sp => [sp.layout.bg?.photoId ?? 0, ...sp.layout.shapes.flatMap(s => (s.attach?.images ?? []).map(p => Number(p.id)))]).filter(id => id > 0));
}
