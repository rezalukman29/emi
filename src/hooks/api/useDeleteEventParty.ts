import { useMutation, useQueryClient } from 'react-query';
import type { APIResponse } from '../../interfaces/BaseApiResponse';
import ax from '../../service/axios';
import { partyKey } from './useGetEventParties';

export async function deleteEventParty(id: string) {
  const { data } = await ax.delete<APIResponse<unknown>>(`/v1/parties/${id}`);
  if (!data.success) throw new Error(data.message);
  return data;
}


export default function useDeleteEventParty(eventId: number) {
  const queryClient = useQueryClient();
  return useMutation(deleteEventParty, { onSuccess: () => queryClient.invalidateQueries(partyKey(eventId)) });
}
