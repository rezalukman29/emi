import { useEffect, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import Drawer from '../Drawer';
import { ItemHistoryTimeline } from '../warehouse/ItemHistoryDrawer';
import '../../itemPanel.css';

// One item panel for the whole app (owner 2026-12-15): master item (Inventory), stock row (Warehouse Inventory) and
// booked line (Event Inventory) all open this. Same order everywhere: who/where → key numbers → details → history log.
// Raw database fields (IDs, flags) are folded under "Technical details" instead of being the main content.

export type Tone = 'ok' | 'warn' | 'bad' | 'info' | 'muted';
export interface PanelChip { label: string; tone?: Tone }
export interface PanelStat { label: string; value: ReactNode; hint?: string; tone?: Tone }
export interface PanelFact { label: string; value: ReactNode; wide?: boolean }
export interface ItemPanelProps {
  open: boolean; onClose: () => void;
  kind: 'master' | 'stock' | 'event';
  name: string; photo?: string; code?: string;
  chips?: PanelChip[];
  stats: PanelStat[];
  flow?: { total: number; out: number; back: number };
  facts: PanelFact[];
  tech?: PanelFact[];
  history?: { bgIds: number[]; gudangId?: number; unit?: string };
  note?: string;
  actions?: ReactNode;
  initialTab?: 'overview' | 'history';
}

const blank = (v: ReactNode) => v === null || v === undefined || v === '' || v === '-' || (typeof v === 'number' && Number.isNaN(v));

export default function ItemDetailPanel(p: ItemPanelProps) {
  const { t } = useTranslation();
  const [tab, setTab] = useState<'overview' | 'history'>('overview');
  const [imgOk, setImgOk] = useState(true);
  useEffect(() => { setTab(p.initialTab ?? 'overview'); setImgOk(true); }, [p.name, p.open, p.initialTab]);
  const facts = p.facts.filter((f) => !blank(f.value));
  const initials = p.name.trim().split(/\s+/).slice(0, 2).map((w) => w[0]).join('').toUpperCase() || '?';
  const flowPct = (n: number) => (p.flow && p.flow.total > 0 ? Math.min(100, (n / p.flow.total) * 100) : 0);

  return (
    <Drawer open={p.open} onClose={p.onClose} title={t(`itemPanel.kind.${p.kind}`)} footer={p.actions ? <div className="ip-actions">{p.actions}</div> : undefined}>
      <div className="ip">
        <header className="ip-hero">
          <div className="ip-photo">{p.photo && imgOk ? <img src={p.photo} alt="" onError={() => setImgOk(false)} /> : <span>{initials}</span>}</div>
          <div className="ip-head">
            <h3>{p.name || '—'}</h3>
            {p.code && <span className="ip-code">{p.code}</span>}
            {p.chips && p.chips.length > 0 && <div className="ip-chips">{p.chips.filter((c) => c.label).map((c, i) => <span key={i} className={`ip-chip ${c.tone ?? 'muted'}`}>{c.label}</span>)}</div>}
          </div>
        </header>

        <div className="ip-tabs" role="tablist">
          <button type="button" role="tab" aria-selected={tab === 'overview'} className={tab === 'overview' ? 'on' : ''} onClick={() => setTab('overview')}>{t('itemPanel.overview')}</button>
          {p.history && <button type="button" role="tab" aria-selected={tab === 'history'} className={tab === 'history' ? 'on' : ''} onClick={() => setTab('history')}>{t('itemPanel.history')}</button>}
        </div>

        {tab === 'overview' ? (
          <>
            <div className="ip-stats">{p.stats.map((s) => <div key={s.label} className={`ip-stat ${s.tone ?? ''}`}><span>{s.label}</span><b>{blank(s.value) ? '—' : s.value}</b>{s.hint && <small>{s.hint}</small>}</div>)}</div>
            {p.flow && p.flow.total > 0 && (
              <div className="ip-flow" aria-label={t('itemPanel.flow')}>
                <div className="ip-flow-row"><span>{t('itemPanel.out')}</span><i><em style={{ width: `${flowPct(p.flow.out)}%` }} /></i><b>{p.flow.out}/{p.flow.total}</b></div>
                <div className="ip-flow-row back"><span>{t('itemPanel.back')}</span><i><em style={{ width: `${flowPct(p.flow.back)}%` }} /></i><b>{p.flow.back}/{p.flow.total}</b></div>
                {p.flow.out > p.flow.back && <p className="ip-flow-note">{t('itemPanel.stillOut', { count: p.flow.out - p.flow.back })}</p>}
              </div>
            )}
            {p.note && <p className="ip-note">{p.note}</p>}
            {facts.length > 0 && (
              <section className="ip-sec"><h4>{t('itemPanel.details')}</h4>
                <dl className="ip-facts">{facts.map((f) => <div key={f.label} className={f.wide ? 'wide' : ''}><dt>{f.label}</dt><dd>{f.value}</dd></div>)}</dl>
              </section>
            )}
            {p.history && (
              <section className="ip-sec"><h4>{t('itemPanel.recent')}</h4>
                <div className="ih"><ItemHistoryTimeline bgIds={p.history.bgIds} name={p.name} gudangId={p.history.gudangId} unit={p.history.unit} compact={3} onShowAll={() => setTab('history')} /></div>
              </section>
            )}
            {p.tech && p.tech.length > 0 && (
              <details className="ip-tech"><summary>{t('itemPanel.tech')}</summary>
                <dl className="ip-facts mono">{p.tech.filter((f) => !blank(f.value)).map((f) => <div key={f.label}><dt>{f.label}</dt><dd>{f.value}</dd></div>)}</dl>
              </details>
            )}
          </>
        ) : p.history && (
          <ItemHistoryTimeline bgIds={p.history.bgIds} name={p.name} gudangId={p.history.gudangId} unit={p.history.unit} />
        )}
      </div>
    </Drawer>
  );
}
