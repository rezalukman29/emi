import { useQuery, type UseQueryOptions } from 'react-query';
import type { APIResponse } from '../../interfaces/BaseApiResponse';
import type { ChecklistSettingsData } from '../../interfaces/ChecklistSettingsApi';
import { checklistSettingsFromApi } from '../../lib/checklistSettingsApi';
import { currentUserId } from '../../lib/tenantUser';
import ax from '../../service/axios';

export const checklistSettingsKey = (userId: number | null) => ['useGetChecklistSettings', userId];

export async function getChecklistSettings(): Promise<APIResponse<ChecklistSettingsData>> {
  const { data } = await ax.get<APIResponse<ChecklistSettingsData>>('/v1/event-checklist-settings');
  if (!data.success) throw new Error(data.message);
  checklistSettingsFromApi(data.data?.settings);
  return data;
}

export default function useGetChecklistSettings({ options }: {
  options?: UseQueryOptions<APIResponse<ChecklistSettingsData>>;
} = {}) {
  const userId = currentUserId();
  return useQuery<APIResponse<ChecklistSettingsData>>(
    checklistSettingsKey(userId), getChecklistSettings,
    { staleTime: 60_000, ...options, enabled: userId !== null && options?.enabled !== false },
  );
}
