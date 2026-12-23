import { useMutation } from 'react-query';
import ax from '../../service/axios';
import { layoutResponse } from './warehouseLayoutResponse';
export async function deleteWarehouseLayoutPhoto({ warehouseId, photoId }: { warehouseId: number; photoId: number }): Promise<unknown> {
  return layoutResponse((await ax.delete(`/v1/gudang/${warehouseId}/layout/photos/${photoId}`)).data);
}
export default function useDeleteWarehouseLayoutPhoto() { return useMutation(deleteWarehouseLayoutPhoto); }
