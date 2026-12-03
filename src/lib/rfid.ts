// RFID admin (owner 2026-12-04: "add RFID support in the admin menu").
// Browser-only preview until the backend exists (backend-notes F-22): settings, readers / gates, tag ↔ stock-row
// register, and a "test read" that resolves an EPC list (e.g. a handheld export) to items. Nothing is sent to a server.
// Pure helpers below are unit-tested (tests/rfid.test.cjs).
import { useSyncExternalStore } from 'react';

export type TagStandard = 'uhf' | 'nfc';
export type TagMode = 'unit' | 'line'; // one tag per physical unit, or one tag per stock row (box / bundle)
export type ReaderKind = 'gate' | 'handheld' | 'desk';
export type ReaderDirection = 'in' | 'out' | 'both';
export interface RfidSettings {
  enabled: boolean; standard: TagStandard; mode: TagMode;
  epcPrefix: string;       // company prefix in hex, used when generating EPCs (e.g. "E201")
  dedupeSeconds: number;   // the same tag read again inside this window counts once
  minRssi: number;         // weaker reads (dBm) are ignored, e.g. -70
  readCountsAsScan: boolean; // a gate read moves the event scan like a QR scan
}
export interface RfidReader { id: string; name: string; kind: ReaderKind; warehouseId: number | null; direction: ReaderDirection; address: string; antennas: number; note: string; active: boolean }
export interface RfidTag { epc: string; bgId: number; itemName: string; warehouse: string; unitNo: number | null; createdAt: string; note: string }
interface State { version: 1; settings: RfidSettings; readers: RfidReader[]; tags: RfidTag[] }

export const DEFAULT_SETTINGS: RfidSettings = { enabled: false, standard: 'uhf', mode: 'unit', epcPrefix: 'E2', dedupeSeconds: 5, minRssi: -70, readCountsAsScan: true };
const KEY = 'emi.rfid.v1';
const EMPTY: State = { version: 1, settings: DEFAULT_SETTINGS, readers: [], tags: [] };
function load(): State {
  try { const p = JSON.parse(localStorage.getItem(KEY) || 'null') as State | null; return p?.version === 1 ? { ...EMPTY, ...p, settings: { ...DEFAULT_SETTINGS, ...p.settings } } : EMPTY; } catch { return EMPTY; }
}
let state = load();
const listeners = new Set<() => void>();
function emit(): boolean { let ok = true; try { localStorage.setItem(KEY, JSON.stringify(state)); } catch { ok = false; } listeners.forEach((l) => l()); return ok; }
if (typeof window !== 'undefined') window.addEventListener('storage', (e) => { if (e.key === KEY) { state = load(); listeners.forEach((l) => l()); } });
export function useRfid(): State { return useSyncExternalStore((l) => { listeners.add(l); return () => { listeners.delete(l); }; }, () => state); }
export const saveSettings = (s: RfidSettings) => { state = { ...state, settings: s }; return emit(); };
let seq = 0;
export const newReaderId = () => `rd${Date.now().toString(36)}${(seq++).toString(36)}`;
export const upsertReader = (r: RfidReader) => { state = { ...state, readers: state.readers.some((x) => x.id === r.id) ? state.readers.map((x) => (x.id === r.id ? r : x)) : [...state.readers, r] }; return emit(); };
export const removeReader = (id: string) => { state = { ...state, readers: state.readers.filter((r) => r.id !== id) }; return emit(); };
/** Adds tags; returns how many were new / already registered to the same row / taken by another row. */
export function addTags(tags: RfidTag[]) {
  const byEpc = new Map(state.tags.map((t) => [t.epc, t]));
  let added = 0, same = 0, taken = 0;
  for (const t of tags) { const cur = byEpc.get(t.epc); if (!cur) { byEpc.set(t.epc, t); added += 1; } else if (cur.bgId === t.bgId) same += 1; else taken += 1; }
  state = { ...state, tags: [...byEpc.values()] }; const ok = emit();
  return { added, same, taken, ok };
}
export const removeTags = (epcs: string[]) => { const gone = new Set(epcs); state = { ...state, tags: state.tags.filter((t) => !gone.has(t.epc)) }; return emit(); };

// ── pure helpers ──
/** EPC as stored: uppercase hex, no spaces / dashes. */
export const normEpc = (raw: string) => raw.replace(/[\s:-]/g, '').toUpperCase();
/** UHF EPC Gen2 memory is 96 bits (24 hex) or 128 bits (32 hex); NFC UIDs are 4, 7 or 10 bytes (8, 14, 20 hex). */
export function isValidEpc(epc: string, standard: TagStandard): boolean {
  if (!/^[0-9A-F]+$/.test(epc)) return false;
  return standard === 'uhf' ? epc.length === 24 || epc.length === 32 : [8, 14, 20].includes(epc.length);
}
/** Deterministic 96-bit EPC: prefix + stock-row id (8 hex) + unit serial (rest), left-padded. Unique per row + unit. */
export function makeEpc(prefix: string, bgId: number, unitNo: number): string {
  const p = normEpc(prefix).replace(/[^0-9A-F]/g, '').slice(0, 8);
  const row = bgId.toString(16).toUpperCase().padStart(8, '0').slice(-8);
  const serialLen = 24 - p.length - 8;
  return `${p}${row}${unitNo.toString(16).toUpperCase().padStart(serialLen, '0').slice(-serialLen)}`;
}
/** Parses a reader / handheld export: one EPC per line, or CSV with an EPC column (+ optional RSSI and time). */
export interface RawRead { epc: string; rssi: number | null; at: number | null }
export function parseReads(text: string): RawRead[] {
  const lines = text.replace(/^﻿/, '').split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  if (!lines.length) return [];
  const sep = lines[0].includes(';') ? ';' : lines[0].includes('\t') ? '\t' : ',';
  const head = lines[0].split(sep).map((h) => h.trim().toLowerCase());
  const epcCol = head.findIndex((h) => /^(epc|tag|tag ?id|uid)$/.test(h));
  const rssiCol = head.findIndex((h) => /rssi/.test(h));
  const timeCol = head.findIndex((h) => /^(time|timestamp|read ?at|date)$/.test(h));
  const rows = epcCol >= 0 ? lines.slice(1) : lines;
  return rows.map((l) => {
    const c = l.split(sep).map((x) => x.trim().replace(/^"|"$/g, ''));
    const epc = normEpc(epcCol >= 0 ? c[epcCol] ?? '' : c[0] ?? '');
    const rssi = rssiCol >= 0 && c[rssiCol] !== undefined && c[rssiCol] !== '' ? Number(c[rssiCol]) : null;
    const t = timeCol >= 0 ? Date.parse(c[timeCol] ?? '') : NaN;
    return { epc, rssi: Number.isFinite(rssi as number) ? rssi : null, at: Number.isFinite(t) ? t : null };
  }).filter((r) => r.epc);
}
/** Drops weak reads and repeats of the same tag inside the dedupe window (reads without time collapse to one). */
export function dedupeReads(reads: RawRead[], minRssi: number, windowSec: number) {
  const weak = reads.filter((r) => r.rssi !== null && r.rssi < minRssi).length;
  const last = new Map<string, number | null>(); const kept: RawRead[] = []; let repeats = 0;
  for (const r of reads) {
    if (r.rssi !== null && r.rssi < minRssi) continue;
    if (!last.has(r.epc)) { last.set(r.epc, r.at); kept.push(r); continue; }
    const prev = last.get(r.epc) ?? null;
    if (r.at !== null && prev !== null && (r.at - prev) / 1000 > windowSec) { last.set(r.epc, r.at); kept.push(r); } else repeats += 1;
  }
  return { kept, weak, repeats };
}
/** What a set of reads means: per stock row, how many distinct units were seen; plus unknown and invalid tags. */
export function resolveReads(reads: RawRead[], tags: RfidTag[], standard: TagStandard) {
  const byEpc = new Map(tags.map((t) => [t.epc, t]));
  const rows = new Map<number, { bgId: number; itemName: string; warehouse: string; units: Set<string> }>();
  const unknown = new Set<string>(); const invalid = new Set<string>();
  for (const r of reads) {
    if (!isValidEpc(r.epc, standard)) { invalid.add(r.epc); continue; }
    const t = byEpc.get(r.epc); if (!t) { unknown.add(r.epc); continue; }
    const row = rows.get(t.bgId) ?? { bgId: t.bgId, itemName: t.itemName, warehouse: t.warehouse, units: new Set<string>() };
    row.units.add(r.epc); rows.set(t.bgId, row);
  }
  return { rows: [...rows.values()].map((r) => ({ bgId: r.bgId, itemName: r.itemName, warehouse: r.warehouse, count: r.units.size })).sort((a, b) => a.itemName.localeCompare(b.itemName)), unknown: [...unknown], invalid: [...invalid] };
}
/** Tag coverage of a stock row: tagged units vs stock (unit mode) or tagged yes/no (line mode). */
export function coverage(stock: number, tagged: number, mode: TagMode) {
  if (mode === 'line') return { pct: tagged > 0 ? 100 : 0, missing: tagged > 0 ? 0 : 1 };
  const s = Math.max(0, stock);
  return { pct: s === 0 ? (tagged ? 100 : 0) : Math.min(100, Math.round((tagged / s) * 100)), missing: Math.max(0, s - tagged) };
}
