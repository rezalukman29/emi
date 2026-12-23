import { useMutation } from 'react-query';
import ax from '../../service/axios';
import type { APIResponse } from '../../interfaces/BaseApiResponse';
import type { LayoutPhoto } from './warehouseLayoutContract';
import { layoutResponse } from './warehouseLayoutResponse';
export async function postWarehouseLayoutPhoto({ warehouseId, file, purpose }: { warehouseId: number; file: File; purpose: 'OBJECT' | 'FLOOR_PLAN' }): Promise<APIResponse<LayoutPhoto>> {
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type) || file.size > 2 * 1024 * 1024) throw new Error('Invalid layout photo');
  const body = new FormData(); body.append('file', file); body.append('purpose', purpose);
  return layoutResponse((await ax.post(`/v1/gudang/${warehouseId}/layout/photos`, body)).data);
}
export default function usePostWarehouseLayoutPhoto() { return useMutation(postWarehouseLayoutPhoto); }
