import type { ChecklistSettingsDTO } from '../interfaces/ChecklistSettingsApi';
import type { ChecklistSettings } from './checklistSettings';

/** Reject incomplete settings rather than silently replacing server flags with defaults. */
export function checklistSettingsFromApi(dto: ChecklistSettingsDTO): ChecklistSettings {
  const booleans = [
    'photos_enabled', 'allow_gallery_upload', 'notes_enabled', 'require_note_for_exception',
    'not_applicable_enabled', 'issues_enabled', 'sign_off_enabled', 'require_signature',
    'lock_after_sign_off', 'notify_admins_enabled', 'due_dates_enabled', 'assignees_enabled', 'allow_extra_tasks',
  ] as const;
  if (!dto || booleans.some(key => typeof dto[key] !== 'boolean')
    || !Number.isInteger(dto.max_photos_per_task) || dto.max_photos_per_task < 1 || dto.max_photos_per_task > 20
    || !['supervisor', 'client', 'both'].includes(dto.sign_off_signer)
    || !['all', 'required'].includes(dto.notify_admins_when)
    || !['everyone', 'admin', 'nobody'].includes(dto.delete_permission)) {
    throw new Error('checklistSettings.invalidResponse');
  }
  return {
    photos: { enabled: dto.photos_enabled, maxPerTask: dto.max_photos_per_task, allowGallery: dto.allow_gallery_upload },
    notes: { enabled: dto.notes_enabled, requireForException: dto.require_note_for_exception },
    notApplicable: dto.not_applicable_enabled,
    issues: dto.issues_enabled,
    signOff: { enabled: dto.sign_off_enabled, signer: dto.sign_off_signer, requireSignature: dto.require_signature, lockAfterSignOff: dto.lock_after_sign_off },
    notifyAdmins: { enabled: dto.notify_admins_enabled, when: dto.notify_admins_when },
    dueDates: dto.due_dates_enabled,
    assignees: dto.assignees_enabled,
    extraTasks: dto.allow_extra_tasks,
    deleteTasks: dto.delete_permission,
  };
}

/** PUT requires all 17 flat fields, including false values and hidden child options. */
export function checklistSettingsToApi(settings: ChecklistSettings): ChecklistSettingsDTO {
  const dto: ChecklistSettingsDTO = {
    photos_enabled: settings.photos.enabled,
    max_photos_per_task: settings.photos.maxPerTask,
    allow_gallery_upload: settings.photos.allowGallery,
    notes_enabled: settings.notes.enabled,
    require_note_for_exception: settings.notes.requireForException,
    not_applicable_enabled: settings.notApplicable,
    issues_enabled: settings.issues,
    sign_off_enabled: settings.signOff.enabled,
    sign_off_signer: settings.signOff.signer,
    require_signature: settings.signOff.requireSignature,
    lock_after_sign_off: settings.signOff.lockAfterSignOff,
    notify_admins_enabled: settings.notifyAdmins.enabled,
    notify_admins_when: settings.notifyAdmins.when,
    due_dates_enabled: settings.dueDates,
    assignees_enabled: settings.assignees,
    allow_extra_tasks: settings.extraTasks,
    delete_permission: settings.deleteTasks,
  };
  checklistSettingsFromApi(dto);
  return dto;
}
