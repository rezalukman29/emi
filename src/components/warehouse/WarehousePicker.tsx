import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useTranslation } from 'react-i18next';
import type { Warehouse } from '../../lib/warehouseHub';

// Owner 2026-12-15: the native <select> (OS menu, same names three times, labels mixed with places) is replaced by a
// popover with search, location + item count per warehouse (so "Gudang C9" ×3 can be told apart) and labels folded away.
export default function WarehousePicker({ warehouses, value, onChange }: { warehouses: Warehouse[]; value: number; onChange: (id: number) => void }) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState('');
  const [showLabels, setShowLabels] = useState(false);
  const [cursor, setCursor] = useState(0);
  const root = useRef<HTMLDivElement>(null);
  const search = useRef<HTMLInputElement>(null);
  const pop = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const [pos, setPos] = useState<{ top: number; left: number; width: number } | null>(null);
  // the hero card clips its content, so the panel is drawn on <body> at the trigger's position
  useLayoutEffect(() => {
    if (!open) return;
    const place = () => { const r = trigger.current?.getBoundingClientRect(); if (!r) return; const width = Math.min(360, window.innerWidth - 32); setPos({ top: r.bottom + 6, left: Math.max(16, Math.min(r.right - width, window.innerWidth - width - 16)), width }); };
    place(); window.addEventListener('resize', place); window.addEventListener('scroll', place, true);
    return () => { window.removeEventListener('resize', place); window.removeEventListener('scroll', place, true); };
  }, [open]);
  const current = warehouses.find((w) => w.id === value);
  const dup = useMemo(() => { const c: Record<string, number> = {}; warehouses.forEach((w) => { const k = w.name.trim().toLowerCase(); c[k] = (c[k] ?? 0) + 1; }); return c; }, [warehouses]);
  const match = (w: Warehouse) => !q.trim() || `${w.name} ${w.location} ${w.id}`.toLowerCase().includes(q.trim().toLowerCase());
  const physical = warehouses.filter((w) => !w.virtual && match(w));
  const labels = warehouses.filter((w) => w.virtual && match(w));
  const labelsShown = showLabels || (q.trim() !== '' && labels.length > 0) || Boolean(current?.virtual);
  const options = [...(q.trim() ? [] : [0]), ...physical.map((w) => w.id), ...(labelsShown ? labels.map((w) => w.id) : [])];

  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => { if (!root.current?.contains(e.target as Node) && !pop.current?.contains(e.target as Node)) setOpen(false); };
    document.addEventListener('mousedown', close);
    setTimeout(() => search.current?.focus(), 0);
    return () => document.removeEventListener('mousedown', close);
  }, [open]);
  useEffect(() => { setCursor(0); }, [q, open]);

  const pick = (id: number) => { onChange(id); setOpen(false); setQ(''); };
  const sub = (w: Warehouse) => [w.location, dup[w.name.trim().toLowerCase()] > 1 ? `#${w.id}` : ''].filter(Boolean).join(' · ');
  const row = (w: Warehouse) => {
    const i = options.indexOf(w.id);
    return (
      <li key={w.id} role="option" aria-selected={w.id === value} className={`whp-opt${w.id === value ? ' on' : ''}${i === cursor ? ' cur' : ''}`} onMouseEnter={() => setCursor(i)} onClick={() => pick(w.id)}>
        <span className="whp-name"><b>{w.name}</b>{sub(w) && <small>{sub(w)}</small>}</span>
        {!w.virtual && <span className={`whp-count${w.totalItems ? '' : ' zero'}`}>{w.totalItems ? t('whPick.items', { count: w.totalItems }) : t('whPick.empty')}</span>}
        {w.id === value && <span className="whp-check" aria-hidden="true">✓</span>}
      </li>
    );
  };

  return (
    <div className="whp" ref={root}>
      <span className="whp-label">{t('whHub.activeWarehouse')}</span>
      <button ref={trigger} type="button" id="wh-active" className="whp-trigger" aria-haspopup="listbox" aria-expanded={open} onClick={() => setOpen((o) => !o)}>
        <span className="whp-ico" aria-hidden="true">{current?.virtual ? '🏷' : '🏬'}</span>
        <span className="whp-cur"><b>{current ? current.name : t('whHub.allPhysical')}</b><small>{current ? (sub(current) || (current.virtual ? t('whPick.label') : t('whPick.items', { count: current.totalItems }))) : t('whPick.allSub', { count: warehouses.filter((w) => !w.virtual).length })}</small></span>
        <span className="whp-caret" aria-hidden="true">▾</span>
      </button>
      {open && pos && createPortal(
        <div ref={pop} className="whp-pop" style={{ top: pos.top, left: pos.left, width: pos.width }} role="dialog" aria-label={t('whHub.activeWarehouse')}
          onKeyDown={(e) => {
            if (e.key === 'Escape') setOpen(false);
            else if (e.key === 'ArrowDown') { e.preventDefault(); setCursor((c) => Math.min(options.length - 1, c + 1)); }
            else if (e.key === 'ArrowUp') { e.preventDefault(); setCursor((c) => Math.max(0, c - 1)); }
            else if (e.key === 'Enter' && options[cursor] !== undefined) { e.preventDefault(); pick(options[cursor]); }
          }}>
          <input ref={search} className="whp-search" type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={t('whPick.search')} aria-label={t('whPick.search')} />
          <ul className="whp-list" role="listbox">
            {!q.trim() && (
              <li role="option" aria-selected={value === 0} className={`whp-opt all${value === 0 ? ' on' : ''}${cursor === 0 ? ' cur' : ''}`} onMouseEnter={() => setCursor(0)} onClick={() => pick(0)}>
                <span className="whp-name"><b>{t('whHub.allPhysical')}</b><small>{t('whPick.allSub', { count: warehouses.filter((w) => !w.virtual).length })}</small></span>
                {value === 0 && <span className="whp-check" aria-hidden="true">✓</span>}
              </li>
            )}
            {physical.length > 0 && <li className="whp-group" role="presentation">{t('whHub.physical')}</li>}
            {physical.map(row)}
            {labels.length > 0 && (labelsShown ? <>
              <li className="whp-group" role="presentation">{t('whHub.virtualGroup')}<small>{t('whPick.labelHint')}</small></li>
              {labels.map(row)}
            </> : <li role="presentation"><button type="button" className="whp-more" onClick={() => setShowLabels(true)}>{t('whPick.showLabels', { count: labels.length })}</button></li>)}
            {physical.length === 0 && labels.length === 0 && <li className="whp-none" role="presentation">{t('whPick.none')}</li>}
          </ul>
        </div>, document.body,
      )}
    </div>
  );
}
