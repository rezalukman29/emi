import { useMutation, useQueryClient } from 'react-query';
import type { TimelinePayload } from '../../interfaces/EventTimeline';
import type { APIResponse } from '../../interfaces/BaseApiResponse';
import ax from '../../service/axios';

export default function useCreateEventTimeline(eventId: number) {
  const client = useQueryClient();
  return useMutation(async (payload: TimelinePayload) => {
    const { data } = await ax.post<APIResponse<unknown>>('/v1/event-timeline', payload);
    if (!data.success) throw new Error(data.message);
    return data;
  }, { onSuccess: async () => { await Promise.all([client.invalidateQueries(['useGetEventTimeline', eventId]), client.invalidateQueries(['useGetEventTimelineCalendar', eventId])]); } });
}
