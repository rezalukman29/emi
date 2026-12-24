// One meaning for the scan counters (QA 2026-12-24). In this system the words are seen from the EVENT:
//   scan_in  = the unit entered the event  → it LEFT the warehouse
//   scan_out = the unit left the event     → it is BACK in the warehouse
// (stage order: "waiting scan in" → event → "waiting scan out"; verified end to end on staging 2026-11-29.)
// Warehouse screens talk from the WAREHOUSE side (out / back). They must read the counters through this file.
export interface ScanLine {
  qty?: unknown; scan_in?: unknown; scan_out?: unknown; is_transfer_to_other_event?: unknown;
}
export interface Movement { out: number; back: number }

const num = (v: unknown) => { const n = Number(v); return Number.isFinite(n) && n > 0 ? n : 0; };

/** QR Type GROUP: one scan covers the whole line (PM rule 2026-12-03) although the server counts it as 1. */
export const isGroupScan = (scanType: unknown) => String(scanType ?? '').trim().toUpperCase() === 'GROUP';

/** Units that left the warehouse and units that came back, for one event line. */
export function lineMovement(line: ScanLine, scanType?: unknown): Movement {
  const qty = num(line.qty);
  const units = (v: unknown) => { const n = num(v); return n > 0 && isGroupScan(scanType) ? Math.max(n, qty) : n; };
  const out = units(line.scan_in);
  const back = units(line.scan_out);
  // Moved to another event: this event has nothing to give back any more, the other event does.
  return { out, back: Number(line.is_transfer_to_other_event) === 1 ? Math.max(back, out) : back };
}

/** Which lines of a box still need this scan. Finished lines are skipped so a box scan never counts them twice. */
export function pendingScans<T>(lines: T[], isDone: (line: T) => boolean): T[] {
  return lines.filter((line) => !isDone(line));
}

/** Highest qty one cart line may have, given what the other lines take from the same stock row. */
export function cartLineCap(cart: Array<{ cartId: string; barangGudangId?: unknown; qty: number; stockCap?: number }>, cartId: string): number | undefined {
  const line = cart.find((entry) => entry.cartId === cartId);
  if (!line || line.stockCap === undefined) return undefined;
  const others = cart.filter((entry) => entry.cartId !== cartId && entry.barangGudangId === line.barangGudangId).reduce((sum, entry) => sum + entry.qty, 0);
  return Math.max(1, line.stockCap - others);
}

/** Every yyyy-mm between two dates (max 24), so long events also check the months in the middle. */
export function monthsBetween(from: string, to: string): string[] {
  if (!/^\d{4}-\d{2}/.test(from)) return [];
  const last = /^\d{4}-\d{2}/.test(to) && to >= from ? to.slice(0, 7) : from.slice(0, 7);
  const months: string[] = [];
  let [year, month] = from.slice(0, 7).split('-').map(Number);
  while (months.length < 24) {
    const key = `${year}-${String(month).padStart(2, '0')}`;
    months.push(key);
    if (key >= last) break;
    month += 1; if (month > 12) { month = 1; year += 1; }
  }
  return months;
}
