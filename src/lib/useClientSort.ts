import { useMemo, useState } from 'react';
import { sortRows, type SortDir } from './dataKit';

/** Sort loaded rows by a column (for pages whose API has no sort param). Use with <SortTh sortCol sortAsc onSort>. */
export function useClientSort<T>(rows: T[], getters: Record<string, (r: T) => unknown>, initial?: { key: string; dir: SortDir }) {
  const [key, setKey] = useState<string | null>(initial?.key ?? null);
  const [dir, setDir] = useState<SortDir>(initial?.dir ?? 'asc');
  const sorted = useMemo(() => (key ? sortRows(rows, getters[key], dir) : rows), [rows, key, dir, getters]);
  const onSort = (k: string) => { if (k === key) setDir((d) => (d === 'asc' ? 'desc' : 'asc')); else { setKey(k); setDir('asc'); } };
  return { sorted, sortCol: key, sortAsc: dir === 'asc', onSort };
}
