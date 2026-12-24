import type { TFunction } from 'i18next';
import type { ItemPanelProps, PanelChip } from './ItemDetailPanel';

// Maps the three API row shapes onto the one item panel (owner 2026-12-15: consistent detail everywhere).
type Panel = Omit<ItemPanelProps, 'open' | 'onClose' | 'kind'>;
/** Go nulls come as { Int64, Valid }; plain values pass through. */
export const nv = (v: unknown): number | null => {
  if (v && typeof v === 'object' && 'Valid' in (v as object)) { const o = v as { Valid: boolean; Int64?: number; Float64?: number }; return o.Valid ? Number(o.Int64 ?? o.Float64 ?? 0) : null; }
  if (v === null || v === undefined || v === '') return null;
  const n = Number(v); return Number.isFinite(n) ? n : null;
};
const sv = (v: unknown) => (v === null || v === undefined ? '' : String(v).trim());
const when = (iso: unknown) => { const s = sv(iso); if (!s || s.startsWith('0001')) return ''; const d = new Date(s); return Number.isNaN(d.getTime()) ? s : d.toLocaleString(undefined, { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }); };
const yes = (v: unknown) => nv(v) === 1;

/** Event Inventory row (one booked line of an event). */
export function eventLinePanel(r: Record<string, unknown>, t: TFunction, statusName: string): Panel {
  const qty = nv(r.qty) ?? 0, out = nv(r.scan_in) ?? 0, back = nv(r.scan_out) ?? 0; // scanMovement.ts: scan_in = left the warehouse
  const chips: PanelChip[] = [
    { label: sv(r.event_name) || t('itemPanel.noEvent'), tone: 'info' },
    { label: statusName && statusName !== '-' ? statusName : '', tone: 'muted' },
    { label: yes(r.is_checking) ? t('itemPanel.checking') : '', tone: 'warn' },
    { label: yes(r.is_ware_house_item) ? t('itemPanel.fromWarehouse') : '', tone: 'ok' },
  ];
  return {
    name: sv(r.nama_barang) || '—', code: sv(r.additional_code), chips,
    stats: [
      { label: t('itemPanel.booked'), value: qty, tone: 'info' },
      { label: t('itemPanel.outShort'), value: out },
      { label: t('itemPanel.backShort'), value: back, tone: out > back ? 'warn' : back >= qty && qty > 0 ? 'ok' : undefined },
      { label: t('itemPanel.stockTotal'), value: nv(r.stok_barang) ?? '—' },
    ],
    flow: { total: qty, out, back },
    note: qty === 0 ? t('itemPanel.zeroQty') : undefined,
    facts: [
      { label: t('itemPanel.event'), value: sv(r.event_name) },
      { label: t('itemPanel.location'), value: sv(r.event_location) },
      { label: t('itemPanel.group'), value: sv(r.group_detail) },
      { label: t('itemPanel.inCart'), value: nv(r.stok_di_keranjang) },
      { label: t('itemPanel.notes'), value: sv(r.notes), wide: true },
      { label: t('itemPanel.added'), value: when(r.created_at) },
      { label: t('itemPanel.updated'), value: when(r.updated_at) },
    ],
    tech: [
      { label: 'Line ID', value: nv(r.id) }, { label: 'Event ID (fix_event_list_id)', value: nv(r.fix_event_list_id) },
      { label: 'Stock row ID (barang_gudang_id)', value: nv(r.barang_gudang_id) }, { label: 'Event status ID', value: nv(r.event_status_id) },
    ],
    history: nv(r.barang_gudang_id) ? { bgIds: [nv(r.barang_gudang_id) as number] } : undefined,
  };
}

/** Master item (Inventory). `barang_gudang` = its stock rows per warehouse. */
export function masterItemPanel(r: Record<string, any>, t: TFunction, category: string): Panel {
  const rows: Array<Record<string, any>> = Array.isArray(r.barang_gudang) ? r.barang_gudang : [];
  const total = rows.reduce((a, x) => a + (nv(x.stok_gudang ?? x.stok) ?? 0), 0);
  const used = rows.reduce((a, x) => a + (nv(x.stock_used) ?? 0), 0);
  const stock = nv(r.stok_barang) ?? nv(r.stok) ?? total;
  return {
    name: sv(r.nama) || '—', code: sv(r.code), photo: sv(r.photo) || undefined,
    chips: [{ label: category, tone: 'info' }, { label: sv(r.satuan?.name), tone: 'muted' }, { label: rows.length === 0 ? t('itemPanel.noWarehouse') : '', tone: 'warn' }],
    stats: [
      { label: t('itemPanel.stockTotal'), value: stock, tone: stock === 0 ? 'bad' : 'info' },
      { label: t('itemPanel.warehouses'), value: rows.length },
      { label: t('itemPanel.inUse'), value: used || 0 },
    ],
    facts: [
      ...rows.map((x) => ({ label: sv(x.gudang?.nama ?? x.gudang_name) || `#${sv(x.gudang_id)}`, value: t('itemPanel.qtyIn', { count: nv(x.stok_gudang ?? x.stok) ?? 0 }) })),
      { label: t('itemPanel.description'), value: sv(r.detail), wide: true },
      { label: t('itemPanel.added'), value: when(r.created_at) },
      { label: t('itemPanel.updated'), value: when(r.updated_at) },
    ],
    tech: [{ label: 'Item ID', value: nv(r.id) }, ...rows.map((x) => ({ label: `Stock row ID · ${sv(x.gudang?.nama) || sv(x.gudang_id)}`, value: nv(x.id) }))],
    history: rows.length ? { bgIds: rows.map((x) => nv(x.id)).filter((x): x is number => Boolean(x)), unit: sv(r.satuan?.name) || undefined } : undefined,
  };
}

/** Warehouse Inventory row (one item in one warehouse). */
export function stockRowPanel(r: Record<string, any>, t: TFunction, money: (n: number) => string): Panel {
  const onHand = nv(r.stok_gudang) ?? 0, min = nv(r.stok_minimum) ?? 0, used = nv(r.stock_used) ?? 0;
  const val = nv(r.valuation);
  return {
    name: sv(r.nama_barang) || '—', code: sv(r.code ?? r.kode_barang), photo: sv(r.photo) || undefined,
    chips: [{ label: sv(r.gudang_name ?? r.gudang?.gudang_name ?? r.gudang?.nama), tone: 'info' }, { label: onHand === 0 ? t('itemPanel.outOfStock') : onHand <= min && min > 0 ? t('itemPanel.lowStock') : '', tone: onHand === 0 ? 'bad' : 'warn' }],
    stats: [
      { label: t('itemPanel.onHand'), value: onHand, tone: onHand === 0 ? 'bad' : onHand <= min && min > 0 ? 'warn' : 'ok' },
      { label: t('itemPanel.inUse'), value: used },
      { label: t('itemPanel.minimum'), value: min || '—' },
      { label: t('itemPanel.stockTotal'), value: nv(r.stok_barang) ?? '—', hint: t('itemPanel.allWarehouses') },
    ],
    facts: [
      { label: t('itemPanel.unitValue'), value: val ? money(val) : '' },
      { label: t('itemPanel.totalValue'), value: val ? money(val * onHand) : '' },
      { label: t('itemPanel.status'), value: sv(r.status) },
      { label: t('itemPanel.notes'), value: sv(r.reason ?? r.notes), wide: true },
      { label: t('itemPanel.updated'), value: when(r.updated_at) },
    ],
    tech: [{ label: 'Stock row ID', value: nv(r.barang_gudang_id ?? r.id) }, { label: 'Warehouse ID', value: nv(r.gudang_id) }, { label: 'flag_1 / flag_2', value: [sv(r.flag_1), sv(r.flag_2)].filter(Boolean).join(' / ') }],
    history: nv(r.barang_gudang_id ?? r.id) ? { bgIds: [nv(r.barang_gudang_id ?? r.id) as number], gudangId: nv(r.gudang_id) ?? undefined } : undefined,
  };
}
