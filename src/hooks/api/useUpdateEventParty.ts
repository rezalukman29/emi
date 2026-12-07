import { useMutation, useQueryClient } from 'react-query';
import type { APIResponse } from '../../interfaces/BaseApiResponse';
import type { PartyInput } from '../../lib/eventParties';
import ax from '../../service/axios';
import { partyKey } from './useGetEventParties';

const toApi = (p: PartyInput) => ({ name: p.name, role: p.role.toUpperCase(), role_detail: p.roleNote, company: p.company, phone: p.phone, email: p.email, note: p.note, is_main: p.main });


export async function updateEventParty({ id, party }: { id: string; party: PartyInput }) {
  const { data } = await ax.put<APIResponse<unknown>>(`/v1/parties/${id}`, toApi(party));
  if (!data.success) throw new Error(data.message);
  return data;
}

export default function useUpdateEventParty(eventId: number) {
  const queryClient = useQueryClient();
  return useMutation(updateEventParty, { onSuccess: () => queryClient.invalidateQueries(partyKey(eventId)) });
}
