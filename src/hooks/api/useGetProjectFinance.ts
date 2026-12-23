import { useQuery, type UseQueryOptions } from 'react-query';
import type { APIResponse } from '../../interfaces/BaseApiResponse';
import type { ProjectFinanceList, ProjectFinanceParams } from './projectFinanceContract';
import ax from '../../service/axios';
export async function getProjectFinance(params: ProjectFinanceParams): Promise<APIResponse<ProjectFinanceList>> {
  const { data } = await ax.get('/v1/project-finance', { params });
  if (data.success === false) throw new Error(data.message);
  return data;
}
export default function useGetProjectFinance({ params, options }: { params: ProjectFinanceParams; options?: UseQueryOptions<APIResponse<ProjectFinanceList>> }) {
  return useQuery<APIResponse<ProjectFinanceList>>(['useGetProjectFinance', params], () => getProjectFinance(params), options);
}
