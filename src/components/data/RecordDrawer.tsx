import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import Drawer from '../Drawer';
import '../../dataKit.css';

// "Detail page" concept for every module (owner 2026-11-27): click a row → this panel shows all of the record's
// information, grouped, with related lists and actions. Modules that already have a full detail page keep it and add
// an "Open full page" action here.

export interface DetailField { label: string; value: ReactNode; wide?: boolean; mono?: boolean }
export interface DetailSection { title: string; fields?: DetailField[]; children?: ReactNode }

export default function RecordDrawer({ open, title, subtitle, badge, sections, actions, onClose }: {
  open: boolean; title: string; subtitle?: string; badge?: ReactNode; sections: DetailSection[]; actions?: ReactNode; onClose: () => void;
}) {
  const { t } = useTranslation();
  const empty = (v: ReactNode) => v === null || v === undefined || v === '' || (typeof v === 'number' && Number.isNaN(v));
  return (
    <Drawer open={open} onClose={onClose} title={title} subtitle={subtitle} footer={actions ? <div className="dk-actions">{actions}</div> : undefined}>
      <div className="dk-detail">
        {badge && <div className="dk-badge-row">{badge}</div>}
        {sections.map((s) => (
          <section key={s.title} className="dk-section">
            <h4>{s.title}</h4>
            {s.fields && <dl className="dk-dl">{s.fields.map((f) => <div key={f.label} className={f.wide ? 'wide' : ''}><dt>{f.label}</dt><dd className={f.mono ? 'mono' : ''}>{empty(f.value) ? <span className="dk-empty">{t('dataKit.detail.empty')}</span> : f.value}</dd></div>)}</dl>}
            {s.children}
          </section>
        ))}
      </div>
    </Drawer>
  );
}
