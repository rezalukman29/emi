import { useQuery, type UseQueryOptions } from 'react-query';
import ax from '../../service/axios';
import type { APIResponse } from '../../interfaces/BaseApiResponse';
import type { LayoutCatalog } from './warehouseLayoutContract';
import { layoutResponse } from './warehouseLayoutResponse';
export async function getWarehouseLayoutItems(warehouseId: number): Promise<APIResponse<LayoutCatalog>> {
  const path = `/v1/gudang/${warehouseId}/layout/items`;
  const first = layoutResponse<LayoutCatalog>((await ax.get(path, { params: { page: 1, limit: 100 } })).data);
  const rows = [...(first.data.data ?? [])];
  for (let page = 2; page <= first.data.total_pages; page++) {
    const result = layoutResponse<LayoutCatalog>((await ax.get(path, { params: { page, limit: 100 } })).data);
    rows.push(...(result.data.data ?? []));
  }
  return { ...first, data: { ...first.data, data: rows } };
}
export default function useGetWarehouseLayoutItems({ warehouseId, options }: { warehouseId: number; options?: UseQueryOptions<APIResponse<LayoutCatalog>> }) {
  return useQuery<APIResponse<LayoutCatalog>>(['useGetWarehouseLayoutItems', warehouseId], () => getWarehouseLayoutItems(warehouseId), { enabled: warehouseId > 0, ...options });
}
