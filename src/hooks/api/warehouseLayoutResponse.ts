import type { APIResponse } from '../../interfaces/BaseApiResponse';
export function layoutResponse<T>(response: APIResponse<T>): APIResponse<T> {
  if (response.success === false) throw new Error(response.message);
  return response;
}
export const warehouseLayoutKey = (id: number) => ['useGetWarehouseLayout', id];
