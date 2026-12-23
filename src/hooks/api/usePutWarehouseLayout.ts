import { useMutation, useQueryClient } from 'react-query';
import ax from '../../service/axios';
import type { APIResponse } from '../../interfaces/BaseApiResponse';
import type { LayoutDetail, LayoutPutPayload } from './warehouseLayoutContract';
import { layoutResponse, warehouseLayoutKey } from './warehouseLayoutResponse';
export async function putWarehouseLayout({ warehouseId, payload }: { warehouseId: number; payload: LayoutPutPayload }): Promise<APIResponse<LayoutDetail>> {
  return layoutResponse((await ax.put(`/v1/gudang/${warehouseId}/layout`, payload)).data);
}
export default function usePutWarehouseLayout() {
  const client = useQueryClient();
  return useMutation(putWarehouseLayout, { onSuccess: (data, { warehouseId }) => {
    client.setQueryData(warehouseLayoutKey(warehouseId), data);
    void client.invalidateQueries(['useGetWarehouseLayouts']);
    void client.invalidateQueries(['useGetWarehouseLayoutItems', warehouseId]);
  } });
}
