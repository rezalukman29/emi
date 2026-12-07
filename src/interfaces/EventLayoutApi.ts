import type { Shape } from '../lib/warehouseLayout';
export interface LayoutPhoto { id: number; url: string; caption?: string }
export interface LayoutShapeDto { id: string; kind: Shape['kind']; code: string; name: string; x: number; y: number; width: number; depth: number; rotation: number; form?: Shape['form']; points?: [number, number][]; role?: Shape['role']; seats?: number; locked?: boolean; note?: string; photos: LayoutPhoto[]; items: { event_item_id: number; qty: number; name?: string; unit?: string; photo_url?: string; available?: boolean }[] }
export interface LayoutSpaceDto { id: string; name: string; width: number; depth: number; outline?: [number, number][] | null; background?: { photo_id: number; url: string; opacity: number } | null; area_assignments: { event_item_id: number; shape_id: string }[]; shapes: LayoutShapeDto[] }
export interface EventLayoutDto { event_id: number; version: number; updated_at: string; spaces: LayoutSpaceDto[] }
export interface SaveEventLayoutInput { version: number | null; spaces: LayoutSpaceDto[] }
