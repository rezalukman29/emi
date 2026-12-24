import { useQuery, type UseQueryOptions } from 'react-query';
import type { APIResponse } from '../../interfaces/BaseApiResponse';
import type { Party, PartyRole } from '../../lib/eventParties';
import ax from '../../service/axios';

interface ApiParty { id: number; event_id: number; name: string; role: string; role_detail: string; company: string; phone: string; email: string; note: string; is_main: boolean; created_at: string; updated_at: string }
interface PartyList { items: ApiParty[]; total: number; counts_by_role: Record<string, number>; missing_key_roles: string[]; event_id: number }
export const partyKey = (eventId: number) => ['useGetEventParties', eventId];
const fromApi = (p: ApiParty): Party => ({ id: String(p.id), eventId: p.event_id, name: p.name ?? '', role: p.role.toLowerCase() as PartyRole, roleNote: p.role_detail ?? '', company: p.company ?? '', phone: p.phone ?? '', email: p.email ?? '', note: p.note ?? '', main: p.is_main, createdAt: p.created_at ?? '', updatedAt: p.updated_at ?? '' });

export async function getEventParties(eventId: number): Promise<Party[]> {
  const { data } = await ax.get<APIResponse<PartyList>>(`/v1/events/${eventId}/parties`);
  if (!data.success) throw new Error(data.message);
  return (data.data.items ?? []).map(fromApi);
}

export default function useGetEventParties(eventId: number, options?: UseQueryOptions<Party[]>) {
  return useQuery<Party[]>(partyKey(eventId), () => getEventParties(eventId), { ...options, enabled: eventId > 0 && (options?.enabled ?? true) });
}

