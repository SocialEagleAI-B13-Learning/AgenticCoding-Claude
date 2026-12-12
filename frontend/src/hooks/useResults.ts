import { useEffect, useState } from 'react'
import * as svc from '../services/resultsService'
import type {
  CrossResults,
  GroupStat,
  Paginated,
  ResultsFilters,
  ResultsSummary,
  Submission,
} from '../types'

export interface AggregateData {
  summary: ResultsSummary
  byCity: GroupStat[]
  byGender: GroupStat[]
  cross: CrossResults
}

interface AsyncState<T> {
  data: T | null
  loading: boolean
  error: string | null
}

function message(err: unknown): string {
  return err instanceof Error ? err.message : 'Something went wrong'
}

/** `filtersKey` is a stable serialization so filter changes refetch exactly once. */
export function useAggregates(id: string, filters: ResultsFilters, filtersKey: string): AsyncState<AggregateData> {
  const [state, setState] = useState<AsyncState<AggregateData>>({ data: null, loading: true, error: null })
  useEffect(() => {
    let cancelled = false
    setState((s) => ({ ...s, loading: true, error: null }))
    Promise.all([
      svc.getSummary(id, filters),
      svc.getByCity(id, filters),
      svc.getByGender(id, filters),
      svc.getCross(id, filters),
    ])
      .then(([summary, byCity, byGender, cross]) => {
        if (!cancelled) setState({ data: { summary, byCity, byGender, cross }, loading: false, error: null })
      })
      .catch((err: unknown) => {
        if (!cancelled) setState({ data: null, loading: false, error: message(err) })
      })
    return () => {
      cancelled = true
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, filtersKey])
  return state
}

export function useSubmissions(
  id: string,
  filters: ResultsFilters,
  filtersKey: string,
  page: number,
  pageSize: number,
): AsyncState<Paginated<Submission>> {
  const [state, setState] = useState<AsyncState<Paginated<Submission>>>({ data: null, loading: true, error: null })
  useEffect(() => {
    let cancelled = false
    setState((s) => ({ ...s, loading: true, error: null }))
    svc
      .getSubmissions(id, filters, page, pageSize)
      .then((data) => {
        if (!cancelled) setState({ data, loading: false, error: null })
      })
      .catch((err: unknown) => {
        if (!cancelled) setState({ data: null, loading: false, error: message(err) })
      })
    return () => {
      cancelled = true
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, filtersKey, page, pageSize])
  return state
}
