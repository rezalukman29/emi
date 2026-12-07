import { useMutation, useQueryClient } from 'react-query';
import type { APIResponse } from '../../interfaces/BaseApiResponse';
import type { EventLayoutDto, SaveEventLayoutInput } from '../../interfaces/EventLayoutApi';
import ax from '../../service/axios';
import { eventLayoutKey } from './useGetEventLayout';
export default function useUpdateEventLayout(eventId: number) {
  const queryClient = useQueryClient();
  return useMutation(async (payload: SaveEventLayoutInput) => {
    const { data } = await ax.put<APIResponse<EventLayoutDto>>(`/v1/events/${eventId}/layout`, payload);
    if (!data.success) throw new Error(data.message);
    return data.data;
  }, { onSuccess: data => { queryClient.setQueryData(eventLayoutKey(eventId), data); return queryClient.invalidateQueries(eventLayoutKey(eventId)); } });
}
