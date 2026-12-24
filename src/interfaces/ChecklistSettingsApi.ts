export interface ChecklistSettingsDTO {
  photos_enabled: boolean;
  max_photos_per_task: number;
  allow_gallery_upload: boolean;
  notes_enabled: boolean;
  require_note_for_exception: boolean;
  not_applicable_enabled: boolean;
  issues_enabled: boolean;
  sign_off_enabled: boolean;
  sign_off_signer: 'supervisor' | 'client' | 'both';
  require_signature: boolean;
  lock_after_sign_off: boolean;
  notify_admins_enabled: boolean;
  notify_admins_when: 'all' | 'required';
  due_dates_enabled: boolean;
  assignees_enabled: boolean;
  allow_extra_tasks: boolean;
  delete_permission: 'everyone' | 'admin' | 'nobody';
}

export interface ChecklistSettingsData {
  settings: ChecklistSettingsDTO;
  notification_recipients?: Array<{ user_id: number; name: string; email: string }> | null;
  notification_recipients_total?: number;
  updated_at: string | null;
  updated_by: { id: number; name: string } | null;
}
