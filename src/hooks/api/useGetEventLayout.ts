import { useQuery } from 'react-query';
import type { APIResponse } from '../../interfaces/BaseApiResponse';
import type { EventLayoutDto } from '../../interfaces/EventLayoutApi';
import ax from '../../service/axios';
export const eventLayoutKey = (eventId: number) => ['useGetEventLayout', eventId];
export async function getEventLayout(eventId: number) {
  const { data } = await ax.get<APIResponse<EventLayoutDto | null>>(`/v1/events/${eventId}/layout`);
  if (!data.success) throw new Error(data.message);
  return data.data;
}
export default function useGetEventLayout(eventId: number) {
  return useQuery(eventLayoutKey(eventId), () => getEventLayout(eventId), { enabled: eventId > 0, refetchOnWindowFocus: false });
}
