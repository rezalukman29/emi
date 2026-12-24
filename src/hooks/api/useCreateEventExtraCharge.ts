import { useMutation, useQueryClient } from 'react-query';
import type { APIResponse } from '../../interfaces/BaseApiResponse';
import ax from '../../service/axios';
import { eventFinanceKey } from './useGetEventFinance';
export default function useCreateEventExtraCharge(eventId: number) {
  const queryClient = useQueryClient();
  return useMutation(async (payload: { type: string; description: string; amount: number }) => {
    const { data } = await ax.post<APIResponse<unknown>>(`/v1/events/${eventId}/finance/extra-charges`, payload);
    if (!data.success) throw new Error(data.message);
    return data;
  }, { onSuccess: () => { queryClient.invalidateQueries(eventFinanceKey(eventId)); queryClient.invalidateQueries(['useGetProjectFinance']); queryClient.invalidateQueries(['useGetInvoiceDetail']); } });
}
