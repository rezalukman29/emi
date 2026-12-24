import { useQuery } from 'react-query';
import type { APIResponse } from '../../interfaces/BaseApiResponse';
import type { FinanceData } from '../../interfaces/EventFinanceApi';
import ax from '../../service/axios';
export const eventFinanceKey = (id: number) => ['useGetEventFinance', id];
export async function getEventFinance(id: number) { const { data } = await ax.get<APIResponse<FinanceData>>(`/v1/events/${id}/finance`); if (!data.success) throw new Error(data.message); return data.data; }
export default function useGetEventFinance(id: number) { return useQuery(eventFinanceKey(id), () => getEventFinance(id), { enabled: id > 0 }); }
