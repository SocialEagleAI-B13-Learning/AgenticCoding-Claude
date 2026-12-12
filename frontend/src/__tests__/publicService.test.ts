import { beforeEach, describe, expect, it, vi } from 'vitest'
import api from '../services/api'
import { getPublicQuestionnaire, submitSurvey, SubmitError } from '../services/publicService'
import type { SubmissionCreate } from '../types'
import { makeAxiosError } from './utils'

vi.mock('../services/api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../services/api')>()
  return { ...actual, default: { get: vi.fn(), post: vi.fn() } }
})

const payload: SubmissionCreate = { city: 'Pune', gender: 'male', ratings: [{ question_id: 1, value: 5 }] }

describe('publicService', () => {
  beforeEach(() => {
    vi.mocked(api.get).mockReset()
    vi.mocked(api.post).mockReset()
  })

  it('returns null on 404', async () => {
    vi.mocked(api.get).mockImplementation(() => Promise.reject(makeAxiosError(404)))
    expect(await getPublicQuestionnaire('x')).toBeNull()
  })

  it('rethrows other errors and encodes the slug', async () => {
    vi.mocked(api.get).mockImplementation(() => Promise.reject(makeAxiosError(500)))
    await expect(getPublicQuestionnaire('a b')).rejects.toMatchObject({ response: { status: 500 } })
    expect(vi.mocked(api.get).mock.calls[0][0]).toBe('/public/questionnaires/a%20b')
  })

  it.each([
    [429, 'rate_limited'],
    [422, 'invalid'],
    [404, 'not_found'],
    [500, 'unknown'],
  ] as const)('maps status %s to %s', async (status, kind) => {
    vi.mocked(api.post).mockImplementation(() => Promise.reject(makeAxiosError(status)))
    await expect(submitSurvey('x', payload)).rejects.toMatchObject({ kind })
  })

  it('maps non-http errors to unknown', async () => {
    vi.mocked(api.post).mockImplementation(() => Promise.reject(new Error('x')))
    await expect(submitSurvey('x', payload)).rejects.toBeInstanceOf(SubmitError)
  })

  it('returns the created id on success', async () => {
    vi.mocked(api.post).mockResolvedValue({ data: { id: 9 } })
    expect(await submitSurvey('x', payload)).toEqual({ id: 9 })
  })
})
