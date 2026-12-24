import { useMutation, useQueryClient } from 'react-query';
import type { APIResponse } from '../../interfaces/BaseApiResponse';
import ax from '../../service/axios';
import { eventFinanceKey } from './useGetEventFinance';
export default function useUpdateEventFinanceContract(eventId: number) {
  const queryClient = useQueryClient();
  return useMutation(async (payload: { client_name: string; value: number }) => {
    const { data } = await ax.put<APIResponse<unknown>>(`/v1/events/${eventId}/finance/contract`, payload);
    if (!data.success) throw new Error(data.message);
    return data;
  }, { onSuccess: () => { queryClient.invalidateQueries(eventFinanceKey(eventId)); queryClient.invalidateQueries(['useGetProjectFinance']); queryClient.invalidateQueries(['useGetInvoiceDetail']); } });
}
