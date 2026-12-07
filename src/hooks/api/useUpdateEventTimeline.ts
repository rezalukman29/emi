import { useMutation, useQueryClient } from 'react-query';
import type { TimelinePayload } from '../../interfaces/EventTimeline';
import type { APIResponse } from '../../interfaces/BaseApiResponse';
import ax from '../../service/axios';

export default function useUpdateEventTimeline(eventId: number) {
  const client = useQueryClient();
  return useMutation(async ({ id, payload }: { id: string; payload: Partial<TimelinePayload> }) => {
    const { data } = await ax.put<APIResponse<unknown>>(`/v1/event-timeline/${id}`, payload);
    if (!data.success) throw new Error(data.message);
    return data;
  }, { onSuccess: async () => { await Promise.all([client.invalidateQueries(['useGetEventTimeline', eventId]), client.invalidateQueries(['useGetEventTimelineCalendar', eventId])]); } });
}
