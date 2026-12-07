import { useMutation, useQueryClient } from 'react-query';
import type { APIResponse } from '../../interfaces/BaseApiResponse';
import ax from '../../service/axios';
import { eventLayoutKey } from './useGetEventLayout';
export default function useDeleteEventLayout(eventId: number) {
  const queryClient = useQueryClient();
  return useMutation(async () => {
    const { data } = await ax.delete<APIResponse<unknown>>(`/v1/events/${eventId}/layout`);
    if (!data.success) throw new Error(data.message);
  }, { onSuccess: () => { queryClient.setQueryData(eventLayoutKey(eventId), null); return queryClient.invalidateQueries(eventLayoutKey(eventId)); } });
}
