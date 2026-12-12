import api from './api'
import type {
  CrossResults,
  GroupStat,
  Paginated,
  ResultsFilters,
  ResultsSummary,
  Submission,
} from '../types'

const base = (id: number | string): string => `/questionnaires/${id}`

export async function getSummary(id: number | string, filters: ResultsFilters): Promise<ResultsSummary> {
  const { data } = await api.get<ResultsSummary>(`${base(id)}/results`, { params: filters })
  return data
}

export async function getByCity(id: number | string, filters: ResultsFilters): Promise<GroupStat[]> {
  const { data } = await api.get<GroupStat[]>(`${base(id)}/results/by-city`, { params: filters })
  return data
}

export async function getByGender(id: number | string, filters: ResultsFilters): Promise<GroupStat[]> {
  const { data } = await api.get<GroupStat[]>(`${base(id)}/results/by-gender`, { params: filters })
  return data
}

export async function getCross(id: number | string, filters: ResultsFilters): Promise<CrossResults> {
  const { data } = await api.get<CrossResults>(`${base(id)}/results/cross`, { params: filters })
  return data
}

export async function getSubmissions(
  id: number | string,
  filters: ResultsFilters,
  page: number,
  pageSize: number,
): Promise<Paginated<Submission>> {
  const { data } = await api.get<Paginated<Submission>>(`${base(id)}/submissions`, {
    params: { ...filters, page, page_size: pageSize },
  })
  return data
}

export async function exportCsv(id: number | string, filters: ResultsFilters): Promise<Blob> {
  const { data } = await api.get<Blob>(`${base(id)}/submissions/export`, {
    params: filters,
    responseType: 'blob',
  })
  return data
}
