import { useQuery } from 'react-query';
import type { EventTimelineItem, TimelineParams } from '../../interfaces/EventTimeline';
import type { APIResponse } from '../../interfaces/BaseApiResponse';
import ax from '../../service/axios';

export default function useGetEventTimeline(eventId: number, params: TimelineParams, enabled = true) {
  return useQuery(['useGetEventTimeline', eventId, params], async () => {
    const { data } = await ax.get<APIResponse<{ event_id: number; items: EventTimelineItem[] }>>(`/v1/events/${eventId}/timeline`, { params });
    if (!data.success) throw new Error(data.message);
    return data.data;
  }, { enabled: enabled && eventId > 0 });
}
