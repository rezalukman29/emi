import { useMutation } from 'react-query';
import ax from '../../service/axios';
import type { ProjectFinanceParams } from './projectFinanceContract';
export async function getProjectFinanceExport(params: Omit<ProjectFinanceParams, 'page' | 'limit'>): Promise<Blob> {
  const { data } = await ax.get('/v1/project-finance/export', { params, responseType: 'blob' });
  if (data.type?.includes('json')) throw new Error('Invalid CSV response');
  return data;
}
// A user-triggered GET download uses a mutation to avoid fetching/exporting on mount.
export default function useGetProjectFinanceExport() { return useMutation(getProjectFinanceExport); }
