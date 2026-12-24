import { useMutation, useQueryClient } from 'react-query';
import type { APIResponse } from '../../interfaces/BaseApiResponse';
import ax from '../../service/axios';
import { eventFinanceKey } from './useGetEventFinance';
export default function useCreateEventInvoiceSchedule(eventId: number) {
  const queryClient = useQueryClient();
  return useMutation(async (payload: { dp_percentage: number; dp_due_date: string; final_days_before_event: number; apply_tax: boolean }) => {
    const { data } = await ax.post<APIResponse<unknown>>(`/v1/events/${eventId}/finance/invoice-schedule`, payload);
    if (!data.success) throw new Error(data.message);
    return data;
  }, { onSuccess: () => { queryClient.invalidateQueries(eventFinanceKey(eventId)); queryClient.invalidateQueries(['useGetProjectFinance']); queryClient.invalidateQueries(['useGetInvoiceDetail']); } });
}
