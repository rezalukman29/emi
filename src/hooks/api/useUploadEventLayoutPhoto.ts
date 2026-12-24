import { useMutation } from 'react-query';
import type { APIResponse } from '../../interfaces/BaseApiResponse';
import type { LayoutPhoto } from '../../interfaces/EventLayoutApi';
import ax from '../../service/axios';
export default function useUploadEventLayoutPhoto(eventId: number) {
  return useMutation(async (file: File) => {
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type) || file.size > 10 * 1024 * 1024) throw new Error('evLayout.api.photoValidation');
    const form = new FormData(); form.append('file', file);
    const { data } = await ax.post<APIResponse<LayoutPhoto>>(`/v1/events/${eventId}/layout/photos`, form);
    if (!data.success) throw new Error(data.message);
    return data.data;
  });
}
