import { isAxiosError } from 'axios'
import api from './api'
import type { PublicQuestionnaire, SubmissionCreate } from '../types'

export type SubmitFailure = 'rate_limited' | 'invalid' | 'not_found' | 'unknown'

export class SubmitError extends Error {
  readonly kind: SubmitFailure

  constructor(kind: SubmitFailure) {
    super(kind)
    this.kind = kind
  }
}

export async function getPublicQuestionnaire(slug: string): Promise<PublicQuestionnaire | null> {
  try {
    const { data } = await api.get<PublicQuestionnaire>(
      `/public/questionnaires/${encodeURIComponent(slug)}`,
    )
    return data
  } catch (err) {
    if (isAxiosError(err) && err.response?.status === 404) return null
    throw err
  }
}

export async function submitSurvey(slug: string, payload: SubmissionCreate): Promise<{ id: number }> {
  try {
    const { data } = await api.post<{ id: number }>(
      `/public/questionnaires/${encodeURIComponent(slug)}/submissions`,
      payload,
    )
    return data
  } catch (err) {
    if (isAxiosError(err)) {
      const status = err.response?.status
      if (status === 429) throw new SubmitError('rate_limited')
      if (status === 422) throw new SubmitError('invalid')
      if (status === 404) throw new SubmitError('not_found')
    }
    throw new SubmitError('unknown')
  }
}
