import { useMutation, useQueryClient } from 'react-query';
import ax from '../../service/axios';
import type { APIResponse } from '../../interfaces/BaseApiResponse';
import type { LayoutDetail } from './warehouseLayoutContract';
import { layoutResponse, warehouseLayoutKey } from './warehouseLayoutResponse';
export async function deleteWarehouseLayout({ warehouseId, version }: { warehouseId: number; version: number }): Promise<APIResponse<LayoutDetail>> {
  return layoutResponse((await ax.delete(`/v1/gudang/${warehouseId}/layout`, { data: { version } })).data);
}
export default function useDeleteWarehouseLayout() {
  const client = useQueryClient();
  return useMutation(deleteWarehouseLayout, { onSuccess: (data, { warehouseId }) => {
    client.setQueryData(warehouseLayoutKey(warehouseId), data);
    void client.invalidateQueries(['useGetWarehouseLayouts']);
    void client.invalidateQueries(['useGetWarehouseLayoutItems', warehouseId]);
  } });
}
