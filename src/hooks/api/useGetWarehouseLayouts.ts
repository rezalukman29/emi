import { useQuery, type UseQueryOptions } from 'react-query';
import ax from '../../service/axios';
import type { APIResponse } from '../../interfaces/BaseApiResponse';
import type { LayoutWarehouseList } from './warehouseLayoutContract';
import { layoutResponse } from './warehouseLayoutResponse';
// The picker needs every physical warehouse, not just the API's first 20 records.
export async function getWarehouseLayouts(): Promise<APIResponse<LayoutWarehouseList>> {
  const first = layoutResponse<LayoutWarehouseList>((await ax.get('/v1/warehouse-layouts', { params: { page: 1, limit: 100 } })).data);
  const rows = [...(first.data.data ?? [])];
  for (let page = 2; page <= first.data.total_pages; page++) {
    const result = layoutResponse<LayoutWarehouseList>((await ax.get('/v1/warehouse-layouts', { params: { page, limit: 100 } })).data);
    rows.push(...(result.data.data ?? []));
  }
  return { ...first, data: { ...first.data, data: rows } };
}
export default function useGetWarehouseLayouts({ options }: { options?: UseQueryOptions<APIResponse<LayoutWarehouseList>> } = {}) {
  return useQuery<APIResponse<LayoutWarehouseList>>(['useGetWarehouseLayouts'], getWarehouseLayouts, options);
}
