import { useMutation, useQueryClient } from 'react-query';
import type { APIResponse } from '../../interfaces/BaseApiResponse';
import ax from '../../service/axios';
import { eventFinanceKey } from './useGetEventFinance';
export default function useUpdateInvoiceStatus(eventId: number) {
  const queryClient = useQueryClient();
  return useMutation(async (payload: { id: number; status: string }) => {
    const { data } = await ax.patch<APIResponse<unknown>>(`/v1/invoices/${payload.id}`, { status: payload.status });
    if (!data.success) throw new Error(data.message);
    return data;
  }, { onSuccess: () => { queryClient.invalidateQueries(eventFinanceKey(eventId)); queryClient.invalidateQueries(['useGetProjectFinance']); queryClient.invalidateQueries(['useGetInvoiceDetail']); } });
}
