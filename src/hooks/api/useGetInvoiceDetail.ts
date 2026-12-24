import { useQuery } from 'react-query';
import type { APIResponse } from '../../interfaces/BaseApiResponse';
import type { FinanceInvoice } from '../../interfaces/EventFinanceApi';
import ax from '../../service/axios';
export default function useGetInvoiceDetail(id?: number) { return useQuery(['useGetInvoiceDetail', id], async () => { const { data } = await ax.get<APIResponse<FinanceInvoice>>(`/v1/invoices/${id}`); if (!data.success) throw new Error(data.message); return data.data; }, { enabled: !!id }); }
