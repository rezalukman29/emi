import { useMutation, useQueryClient } from 'react-query';
import type { APIResponse } from '../../interfaces/BaseApiResponse';
import ax from '../../service/axios';
import { eventFinanceKey } from './useGetEventFinance';
export default function useInvoiceEventExtraCharges(eventId: number) {
  const queryClient = useQueryClient();
  return useMutation(async (payload: { extra_charge_ids: number[]; due_date: string; apply_tax: boolean }) => {
    const { data } = await ax.post<APIResponse<unknown>>(`/v1/events/${eventId}/finance/extra-charges/invoice`, payload);
    if (!data.success) throw new Error(data.message);
    return data;
  }, { onSuccess: () => { queryClient.invalidateQueries(eventFinanceKey(eventId)); queryClient.invalidateQueries(['useGetProjectFinance']); queryClient.invalidateQueries(['useGetInvoiceDetail']); } });
}
