import { useMutation } from 'react-query';
import type { APIResponse } from '../../interfaces/BaseApiResponse';
import ax from '../../service/axios';
export default function useDeleteEventLayoutPhoto(eventId: number) {
  return useMutation(async (photoId: number) => {
    const { data } = await ax.delete<APIResponse<unknown>>(`/v1/events/${eventId}/layout/photos/${photoId}`);
    if (!data.success) throw new Error(data.message);
  });
}
