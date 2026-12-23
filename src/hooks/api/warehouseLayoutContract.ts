import type { Shape } from '../../lib/warehouseLayout';
import type { Equipment } from '../../lib/layoutStandards';
export interface LayoutPhoto { photo_id: number; file_url: string; purpose?: 'OBJECT' | 'FLOOR_PLAN'; file_name?: string; file_size?: number; mime_type?: string; width?: number; height?: number; caption?: string; warehouse_id?: number }
export interface LayoutPlacement { barang_gudang_id: number; shape_id: string; bay?: number; level?: number }
export interface LayoutShape extends Omit<Shape, 'attach' | 'round' | 'roundCorners'> {
  round?: number[];
  attachments?: { photos: LayoutPhoto[]; items: { barang_gudang_id: number; barang_id?: number; name?: string; qty: number; unit?: string; is_missing?: boolean }[] };
}
export interface LayoutSnapshot {
  schema_version: number; cols: number; rows: number; shapes: LayoutShape[]; placements: LayoutPlacement[];
  background: (LayoutPhoto & { opacity: number }) | null; outline: Array<[number, number]> | null;
  equipment: Equipment; location_prefix: string; updated_at?: string;
}
export interface LayoutDetail {
  warehouse_id: number; version: number; has_layout: boolean; layout: LayoutSnapshot | null;
  warnings: { code: string; message: string; shape_ids?: string[] }[];
  inventory_summary: { placed_item_lines: number; total_item_lines: number; unplaced_item_lines: number };
  metrics: { floor_area_m2: number; storage_area_m2: number; aisle_area_m2: number; zone_area_m2: number; rack_count: number; slot_count: number; storage_percent: number };
  shape_stats: { shape_id: string; stock_units: number; item_lines: number; low_item_lines: number; critical_item_lines: number; capacity_percent: number }[];
}
export type LayoutPutPayload = Omit<LayoutSnapshot, 'updated_at'> & { version: number };
export interface LayoutWarehouse { warehouse_id: number; name: string; location: string; pic: string; is_physical: boolean; has_layout: boolean; rack_count: number; slot_count: number; total_item_lines: number; thumbnail_url?: string; updated_at?: string }
export interface LayoutWarehouseList { data: LayoutWarehouse[]; page: number; total_pages: number; total_records: number; summary: { total_warehouses: number; with_layout: number; without_layout: number } }
export interface LayoutCatalogItem { barang_gudang_id: number; barang_id: number; warehouse_id: number; name: string; sku: string; photo?: string; unit?: string; stock: number; minimum_stock: number; stock_status: string; is_missing: boolean; placement_source?: string; placement?: { shape_id: string; shape_code: string; bay?: number; level?: number; location_code?: string } | null }
export interface LayoutCatalog { data: LayoutCatalogItem[]; page: number; total_pages: number; total_records: number }
