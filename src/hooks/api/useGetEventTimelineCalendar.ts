import { useQuery } from 'react-query';
import type { EventTimelineItem, TimelineParams } from '../../interfaces/EventTimeline';
import type { APIResponse } from '../../interfaces/BaseApiResponse';
import ax from '../../service/axios';

export default function useGetEventTimelineCalendar(eventId: number, params: TimelineParams & { month: string }, enabled = true) {
  return useQuery(['useGetEventTimelineCalendar', eventId, params], async () => {
    const { data } = await ax.get<APIResponse<{ event_id: number; month: string; days: { date: string; events: EventTimelineItem[] }[] }>>(`/v1/events/${eventId}/timeline/calendar`, { params });
    if (!data.success) throw new Error(data.message);
    return data.data;
  }, { enabled: enabled && eventId > 0 });
}
