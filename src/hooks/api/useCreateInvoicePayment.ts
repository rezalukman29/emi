import { useMutation, useQueryClient } from 'react-query';
import type { APIResponse } from '../../interfaces/BaseApiResponse';
import ax from '../../service/axios';
import { eventFinanceKey } from './useGetEventFinance';
export default function useCreateInvoicePayment(eventId: number) {
  const queryClient = useQueryClient();
  return useMutation(async (payload: { id: number; amount: number; date: string; method: string; note: string }) => {
    const { data } = await ax.post<APIResponse<unknown>>(`/v1/invoices/${payload.id}/payments`, { amount: payload.amount, date: payload.date, method: payload.method, note: payload.note });
    if (!data.success) throw new Error(data.message);
    return data;
  }, { onSuccess: () => { queryClient.invalidateQueries(eventFinanceKey(eventId)); queryClient.invalidateQueries(['useGetProjectFinance']); queryClient.invalidateQueries(['useGetInvoiceDetail']); } });
}
