import { useMemo } from 'react';
import useGetChecklistSettings from '../hooks/api/useGetChecklistSettings';
import { checklistSettingsFromApi } from './checklistSettingsApi';

// Event Checklist feature switches, edited on /event-checklist-settings.
// Shared server configuration; task/template data still uses the checklist preview store.

export type SignerRole = 'supervisor' | 'client';
export type SignerMode = SignerRole | 'both';
export type DeletePermission = 'everyone' | 'admin' | 'nobody';

export interface ChecklistSettings {
  photos: {
    enabled: boolean;
    /** Max photos per task. */
    maxPerTask: number;
    /** false = camera only on phones (no picking old photos from the gallery). */
    allowGallery: boolean;
  };
  notes: {
    enabled: boolean;
    /** Require a note when a task is marked Not applicable or Issue. */
    requireForException: boolean;
  };
  notApplicable: boolean;
  issues: boolean;
  signOff: {
    enabled: boolean;
    signer: SignerMode;
    requireSignature: boolean;
    lockAfterSignOff: boolean;
  };
  /** E-mail the admins when a task is ticked (sent by the backend; preview only lists it). */
  notifyAdmins: {
    enabled: boolean;
    /** 'all' = every ticked task, 'required' = only required tasks. */
    when: 'all' | 'required';
  };
  dueDates: boolean;
  assignees: boolean;
  extraTasks: boolean;
  deleteTasks: DeletePermission;
}

export const DEFAULT_CHECKLIST_SETTINGS: ChecklistSettings = {
  photos: { enabled: true, maxPerTask: 5, allowGallery: true },
  notes: { enabled: true, requireForException: true },
  notApplicable: true,
  issues: true,
  signOff: { enabled: true, signer: 'supervisor', requireSignature: true, lockAfterSignOff: true },
  notifyAdmins: { enabled: true, when: 'all' },
  dueDates: true,
  assignees: true,
  extraTasks: true,
  deleteTasks: 'admin',
};

export function useChecklistSettings() {
  const query = useGetChecklistSettings();
  return useMemo(() => query.data
    ? checklistSettingsFromApi(query.data.data.settings)
    : DEFAULT_CHECKLIST_SETTINGS, [query.data]);
}
