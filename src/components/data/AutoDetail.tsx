import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import RecordDrawer, { type DetailField } from './RecordDrawer';
import { formatValue, humanize } from '../../lib/dataKit';

// Generic detail panel built from a row object: main fields first, then lists / nested objects, then system fields
// (ids, created / updated). Modules pass readable labels, the title field, extra sections and actions.

const SYSTEM = /(^id$|_id$|^created|^updated|^deleted|^no$|_at$)/;
const HIDE = /^(password|token|user_token|photo_base64)$/i;

export default function AutoDetail({ row, title, subtitle, labels = {}, hide = [], extra, actions, badge, onClose }: {
  row: Record<string, any> | null; title?: string; subtitle?: string; labels?: Record<string, string>; hide?: string[];
  extra?: ReactNode; actions?: ReactNode; badge?: ReactNode; onClose: () => void;
}) {
  const { t } = useTranslation();
  if (!row) return <RecordDrawer open={false} title="" sections={[]} onClose={onClose} />;
  const label = (k: string) => labels[k] ?? humanize(k);
  const main: DetailField[] = []; const system: DetailField[] = []; const nested: Array<{ k: string; v: any }> = [];
  for (const [k, v] of Object.entries(row)) {
    if (HIDE.test(k) || hide.includes(k)) continue;
    if (Array.isArray(v)) { if (v.length) nested.push({ k, v }); continue; }
    if (v && typeof v === 'object' && !('Valid' in v)) { nested.push({ k, v }); continue; }
    const text = formatValue(v);
    const f: DetailField = { label: label(k), value: text, wide: text.length > 40, mono: /code|kode|sku|^id$|_id$/i.test(k) };
    (SYSTEM.test(k) ? system : main).push(f);
  }
  const nestedSection = nested.length ? [{ title: t('dataKit.detail.related'), children: (
    <div className="dk-nested">{nested.map(({ k, v }) => (
      <div key={k} className="dk-nest">
        <b>{label(k)}{Array.isArray(v) ? ` (${v.length})` : ''}</b>
        <ul className="dk-list">{(Array.isArray(v) ? v.slice(0, 20) : [v]).map((x, i) => (
          <li key={i}>{typeof x === 'object' && x ? Object.entries(x).filter(([, y]) => y !== null && y !== '' && typeof y !== 'object').slice(0, 4).map(([kk, y]) => `${humanize(kk)}: ${formatValue(y)}`).join(' · ') : formatValue(x)}</li>
        ))}</ul>
      </div>
    ))}</div>
  ) }] : [];
  return (
    <RecordDrawer open title={title ?? String(row.nama ?? row.name ?? row.nama_barang ?? row.fullname ?? `#${row.id ?? ''}`)} subtitle={subtitle} badge={badge} onClose={onClose} actions={actions}
      sections={[{ title: t('dataKit.detail.general'), fields: main }, ...(extra ? [{ title: t('dataKit.detail.activity'), children: extra }] : []), ...nestedSection, ...(system.length ? [{ title: t('dataKit.detail.system'), fields: system }] : [])]} />
  );
}

/** Open the detail when a row is clicked, but not when a button / link / input inside the row was clicked. */
export const rowClick = (open: () => void) => (e: React.MouseEvent) => {
  if ((e.target as HTMLElement).closest('button, a, input, select, label, textarea, [role="button"]')) return;
  open();
};
