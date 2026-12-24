import { useMutation, useQueryClient } from 'react-query';
import type { APIResponse } from '../../interfaces/BaseApiResponse';
import type { ChecklistSettingsData, ChecklistSettingsDTO } from '../../interfaces/ChecklistSettingsApi';
import { checklistSettingsFromApi } from '../../lib/checklistSettingsApi';
import { currentUserId } from '../../lib/tenantUser';
import ax from '../../service/axios';
import { checklistSettingsKey } from './useGetChecklistSettings';

export async function updateChecklistSettings(payload: ChecklistSettingsDTO): Promise<APIResponse<ChecklistSettingsData>> {
  const { data } = await ax.put<APIResponse<ChecklistSettingsData>>('/v1/event-checklist-settings', payload);
  if (!data.success) throw new Error(data.message);
  checklistSettingsFromApi(data.data?.settings);
  return data;
}

export default function useUpdateChecklistSettings() {
  const queryClient = useQueryClient();
  const key = checklistSettingsKey(currentUserId());
  return useMutation(updateChecklistSettings, {
    onSuccess: async data => {
      queryClient.setQueryData(key, data);
      await queryClient.invalidateQueries(key, { exact: true });
    },
  });
}
