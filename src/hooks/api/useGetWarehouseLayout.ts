import { useQuery, type UseQueryOptions } from 'react-query';
import ax from '../../service/axios';
import type { APIResponse } from '../../interfaces/BaseApiResponse';
import type { LayoutDetail } from './warehouseLayoutContract';
import { layoutResponse, warehouseLayoutKey } from './warehouseLayoutResponse';
export async function getWarehouseLayout(warehouseId: number): Promise<APIResponse<LayoutDetail>> {
  const { data } = await ax.get(`/v1/gudang/${warehouseId}/layout`);
  return layoutResponse(data);
}
export default function useGetWarehouseLayout({ warehouseId, options }: { warehouseId: number; options?: UseQueryOptions<APIResponse<LayoutDetail>> }) {
  return useQuery<APIResponse<LayoutDetail>>(warehouseLayoutKey(warehouseId), () => getWarehouseLayout(warehouseId), { enabled: warehouseId > 0, ...options });
}
