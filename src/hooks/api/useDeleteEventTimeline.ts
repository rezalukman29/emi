import { useMutation, useQueryClient } from 'react-query';
import type { APIResponse } from '../../interfaces/BaseApiResponse';
import ax from '../../service/axios';

export default function useDeleteEventTimeline(eventId: number) {
  const client = useQueryClient();
  return useMutation(async (id: string) => {
    const { data } = await ax.delete<APIResponse<unknown>>(`/v1/event-timeline/${id}`);
    if (!data.success) throw new Error(data.message);
    return data;
  }, { onSuccess: async () => { await Promise.all([client.invalidateQueries(['useGetEventTimeline', eventId]), client.invalidateQueries(['useGetEventTimelineCalendar', eventId])]); } });
}
