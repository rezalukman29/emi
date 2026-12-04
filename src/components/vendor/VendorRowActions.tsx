import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'react-toastify';
import { waLink } from '../../lib/eventParties';

// One action menu per vendor row (owner 2026-12-04: "every vendor should have actions").
// Same on Production, Rent and Outsource: open, edit, call / WhatsApp / copy number, new order, delete.
export default function VendorRowActions({ name, phone, onOpen, onEdit, onDelete, deleteDisabledReason, onNewOrder, newOrderLabel }: {
  name: string; phone?: string | null;
  onOpen: () => void; onEdit: () => void; onDelete: () => void;
  deleteDisabledReason?: string; onNewOrder?: () => void; newOrderLabel?: string;
}) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => { if (!ref.current?.contains(e.target as Node)) setOpen(false); };
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    window.addEventListener('mousedown', close); window.addEventListener('keydown', esc);
    return () => { window.removeEventListener('mousedown', close); window.removeEventListener('keydown', esc); };
  }, [open]);
  const tel = (phone ?? '').trim(); const wa = tel ? waLink(tel) : '';
  const run = (fn: () => void) => () => { setOpen(false); fn(); };
  return (
    <div className="vra" ref={ref} onClick={(e) => e.stopPropagation()} onKeyDown={(e) => e.stopPropagation()}>
      <button type="button" className="btn-icon edit" aria-label={t('wording.edit')} title={t('wording.edit')} onClick={onEdit}>✎</button>
      <button type="button" className="vra-more" aria-haspopup="menu" aria-expanded={open} aria-label={t('vendorActions.more', { name })} title={t('vendorActions.more', { name })} onClick={() => setOpen((o) => !o)}>⋯</button>
      {open && (
        <div className="vra-menu" role="menu">
          <button type="button" role="menuitem" onClick={run(onOpen)}>{t('vendorActions.open')}</button>
          {onNewOrder && <button type="button" role="menuitem" onClick={run(onNewOrder)}>{newOrderLabel ?? t('vendorActions.newOrder')}</button>}
          <div className="vra-sep" role="separator" />
          {tel ? <>
            <a role="menuitem" href={`tel:${tel}`} onClick={() => setOpen(false)}>{t('vendorActions.call')} <small>{tel}</small></a>
            {wa && <a role="menuitem" href={wa} target="_blank" rel="noreferrer" onClick={() => setOpen(false)}>{t('vendorActions.whatsapp')}</a>}
            <button type="button" role="menuitem" onClick={run(() => { void navigator.clipboard?.writeText(tel).then(() => toast.success(t('vendorActions.copied'))).catch(() => toast.error(tel)); })}>{t('vendorActions.copy')}</button>
          </> : <span className="vra-muted">{t('vendorActions.noPhone')}</span>}
          <div className="vra-sep" role="separator" />
          <button type="button" role="menuitem" className="danger" disabled={Boolean(deleteDisabledReason)} title={deleteDisabledReason} onClick={run(onDelete)}>{t('vendorActions.delete')}{deleteDisabledReason && <small>{deleteDisabledReason}</small>}</button>
        </div>
      )}
    </div>
  );
}
