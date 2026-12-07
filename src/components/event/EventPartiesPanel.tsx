import { useMemo, useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'react-toastify';
import Drawer from '../Drawer';
import { PARTY_ROLES, groupParties, missingKeyRoles, validEmail, waLink, type Party, type PartyRole } from '../../lib/eventParties';
import useGetEventParties from '../../hooks/api/useGetEventParties';
import useCreateEventParty from '../../hooks/api/useCreateEventParty';
import useUpdateEventParty from '../../hooks/api/useUpdateEventParty';
import useDeleteEventParty from '../../hooks/api/useDeleteEventParty';
import '../../eventParties.css';

// Event → Parties tab (owner 2026-12-03): who is involved in this event and what they do.

type Draft = Omit<Party, 'id' | 'eventId' | 'createdAt' | 'updatedAt'>;
const EMPTY: Draft = { name: '', role: 'client', roleNote: '', company: '', phone: '', email: '', note: '', main: false };
const initials = (n: string) => n.trim().split(/\s+/).slice(0, 2).map((w) => w[0]?.toUpperCase() ?? '').join('') || '?';

export default function EventPartiesPanel({ eventId, eventName }: { eventId: number; eventName: string }) {
  const { t } = useTranslation();
  const partiesQuery = useGetEventParties(eventId);
  const createParty = useCreateEventParty(eventId);
  const updateParty = useUpdateEventParty(eventId);
  const deleteParty = useDeleteEventParty(eventId);
  const list = partiesQuery.data ?? [];
  const [saving, setSaving] = useState(false);
  const [q, setQ] = useState('');
  const [role, setRole] = useState<PartyRole | 'all'>('all');
  const [editing, setEditing] = useState<Party | null>(null);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [tried, setTried] = useState(false);

  const shown = useMemo(() => {
    const n = q.trim().toLowerCase();
    return list.filter((p) => (role === 'all' || p.role === role) && (!n || [p.name, p.company, p.roleNote, p.phone, p.email].some((v) => v.toLowerCase().includes(n))));
  }, [list, q, role]);
  const groups = groupParties(shown);
  const missing = missingKeyRoles(list);

  const open = (p: Party | null, preset?: PartyRole) => { setEditing(p); setDraft(p ? { name: p.name, role: p.role, roleNote: p.roleNote, company: p.company, phone: p.phone, email: p.email, note: p.note, main: p.main } : { ...EMPTY, role: preset ?? 'client' }); setTried(false); };
  const close = () => { setDraft(null); setEditing(null); };
  const errors = draft ? { name: !draft.name.trim(), email: !validEmail(draft.email) } : { name: false, email: false };
  const save = async (e?: FormEvent) => {
    e?.preventDefault(); if (!draft) return; setTried(true);
    if (errors.name || errors.email) return;
    const clean = { ...draft, name: draft.name.trim(), email: draft.email.trim(), phone: draft.phone.trim() };
    if (saving) return;
    setSaving(true);
    try {
      if (editing) await updateParty.mutateAsync({ id: editing.id, party: clean }); else await createParty.mutateAsync({ eventId, party: clean });
      toast.success(t(editing ? 'parties.updated' : 'parties.added', { name: clean.name }));
      close();
    } catch { toast.error(t('recovery.saveFailed')); } finally { setSaving(false); }
  };
  const remove = async (p: Party) => {
    if (saving || !window.confirm(t('parties.delete') + '?')) return;
    setSaving(true);
    try { await deleteParty.mutateAsync(p.id); close(); toast.success(t('parties.removed', { name: p.name })); }
    catch { toast.error(t('recovery.saveFailed')); } finally { setSaving(false); }
  };

  return (
    <section className="pt-panel" aria-label={t('parties.title')}>
      <header className="pt-head">
        <div>
          <h2>{t('parties.title')}</h2>
          <p>{t('parties.subtitle', { name: eventName })}</p>
        </div>
        <button type="button" className="btn btn-primary" onClick={() => open(null)}>+ {t('parties.add')}</button>
      </header>

      {list.length > 0 && (
        <div className="pt-tools">
          <input className="pt-search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={t('parties.search')} aria-label={t('parties.search')} />
          <div className="pt-chips" role="group" aria-label={t('parties.filterRole')}>
            <button type="button" className={role === 'all' ? 'on' : ''} aria-pressed={role === 'all'} onClick={() => setRole('all')}>{t('parties.all')} <b>{list.length}</b></button>
            {PARTY_ROLES.filter((r) => list.some((p) => p.role === r)).map((r) => (
              <button key={r} type="button" className={role === r ? 'on' : ''} aria-pressed={role === r} onClick={() => setRole(r)}>{t(`parties.roles.${r}`)} <b>{list.filter((p) => p.role === r).length}</b></button>
            ))}
          </div>
        </div>
      )}

      {partiesQuery.isError && <p role="alert">{t('recovery.loadFailed')} <button type="button" onClick={() => partiesQuery.refetch()}>{t('recovery.retry')}</button></p>}
      {!partiesQuery.isLoading && !partiesQuery.isError && missing.length > 0 && (
        <div className="pt-missing">
          <span>{t('parties.missing')}</span>
          {missing.map((r) => <button key={r} type="button" onClick={() => open(null, r)}>+ {t(`parties.roles.${r}`)}</button>)}
        </div>
      )}

      {partiesQuery.isLoading ? <p>{t('wording.loading')}</p> : partiesQuery.isError ? null : list.length === 0 ? (
        <div className="pt-empty">
          <div className="pt-empty-art" aria-hidden="true"><span>WO</span><span>CL</span><span>VN</span></div>
          <h3>{t('parties.emptyTitle')}</h3>
          <p>{t('parties.emptyBody')}</p>
          <button type="button" className="btn btn-primary" onClick={() => open(null)}>+ {t('parties.add')}</button>
        </div>
      ) : groups.length === 0 ? (
        <p className="pt-none">{t('parties.noMatch')}</p>
      ) : (
        <div className="pt-groups">
          {groups.map((g) => (
            <div key={g.role} className="pt-group">
              <h3><i className={`pt-dot r-${g.role}`} />{t(`parties.roles.${g.role}`)} <small>{g.people.length}</small></h3>
              <ul>
                {g.people.map((p) => (
                  <li key={p.id} className="pt-card">
                    <button type="button" className="pt-card-main" onClick={() => open(p)} aria-label={t('parties.edit', { name: p.name })}>
                      <span className={`pt-avatar r-${p.role}`}>{initials(p.name)}</span>
                      <span className="pt-who">
                        <b>{p.name}{p.main && <em className="pt-main">{t('parties.main')}</em>}</b>
                        <small>{[p.roleNote, p.company].filter(Boolean).join(' · ') || t(`parties.roles.${p.role}`)}</small>
                        {p.note && <small className="pt-note">{p.note}</small>}
                      </span>
                    </button>
                    <span className="pt-actions">
                      {p.phone && <a href={`tel:${p.phone}`} title={t('parties.call')} aria-label={t('parties.call')}>☎</a>}
                      {p.phone && waLink(p.phone) && <a href={waLink(p.phone)} target="_blank" rel="noreferrer" title="WhatsApp" aria-label="WhatsApp">WA</a>}
                      {p.email && <a href={`mailto:${p.email}`} title={t('parties.email')} aria-label={t('parties.email')}>@</a>}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      )}

      <Drawer open={Boolean(draft)} title={editing ? t('parties.editTitle') : t('parties.addTitle')} subtitle={eventName} onClose={close}
        footer={<>
          {editing ? <button type="button" className="btn btn-ghost pt-del" disabled={saving} onClick={() => remove(editing)}>{t('parties.delete')}</button> : <span />}
          <span className="pt-foot-right">
            <button type="button" className="btn-cancel-modal" onClick={close}>{t('parties.cancel')}</button>
            <button type="button" className="btn-save-modal" disabled={saving} onClick={() => save()}>{t('parties.save')}</button>
          </span>
        </>}>
        {draft && (
          <form className="pt-form" onSubmit={save}>
            <label>{t('parties.f.name')} <span className="pt-req">*</span>
              <input autoFocus value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} aria-invalid={tried && errors.name} placeholder={t('parties.f.namePh')} />
              {tried && errors.name && <span className="pt-err">{t('parties.f.nameReq')}</span>}
            </label>
            <fieldset className="pt-roles"><legend>{t('parties.f.role')}</legend>
              {PARTY_ROLES.map((r) => <button key={r} type="button" className={draft.role === r ? 'on' : ''} aria-pressed={draft.role === r} onClick={() => setDraft({ ...draft, role: r })}><i className={`pt-dot r-${r}`} />{t(`parties.roles.${r}`)}</button>)}
            </fieldset>
            <label>{t('parties.f.roleNote')}<input value={draft.roleNote} onChange={(e) => setDraft({ ...draft, roleNote: e.target.value })} placeholder={t('parties.f.roleNotePh')} /></label>
            <label>{t('parties.f.company')}<input value={draft.company} onChange={(e) => setDraft({ ...draft, company: e.target.value })} /></label>
            <div className="pt-row">
              <label>{t('parties.f.phone')}<input type="tel" inputMode="tel" value={draft.phone} onChange={(e) => setDraft({ ...draft, phone: e.target.value })} placeholder="0812…" /></label>
              <label>{t('parties.f.email')}<input type="email" value={draft.email} onChange={(e) => setDraft({ ...draft, email: e.target.value })} aria-invalid={tried && errors.email} />
                {tried && errors.email && <span className="pt-err">{t('parties.f.emailBad')}</span>}</label>
            </div>
            <label className="pt-check"><input type="checkbox" checked={draft.main} onChange={(e) => setDraft({ ...draft, main: e.target.checked })} />{t('parties.f.main')}</label>
            <label>{t('parties.f.note')}<textarea rows={3} value={draft.note} onChange={(e) => setDraft({ ...draft, note: e.target.value })} placeholder={t('parties.f.notePh')} /></label>
            <button type="submit" hidden />
          </form>
        )}
      </Drawer>
    </section>
  );
}
