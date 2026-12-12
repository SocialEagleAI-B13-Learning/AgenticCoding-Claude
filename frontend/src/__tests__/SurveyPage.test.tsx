import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Route, Routes } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import SurveyPage from '../pages/SurveyPage'
import * as pub from '../services/publicService'
import type { PublicQuestionnaire, SubmissionCreate } from '../types'
import { LocationDisplay, renderWithProviders } from './utils'

vi.mock('../services/publicService', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../services/publicService')>()
  return { ...actual, getPublicQuestionnaire: vi.fn(), submitSurvey: vi.fn() }
})

const survey: PublicQuestionnaire = {
  title: 'Tell us about your visit',
  description: 'Takes one minute',
  slug: 'abc',
  questions: [1, 2, 3, 4, 5].map((n) => ({ id: n * 10, text: `Question ${n}`, position: n })),
}

const renderPage = () =>
  renderWithProviders(
    <Routes>
      <Route path="/s/:slug" element={<SurveyPage />} />
      <Route path="*" element={<LocationDisplay />} />
    </Routes>,
    { route: '/s/abc' },
  )

async function fillForm(user: ReturnType<typeof userEvent.setup>, city = '  New   Delhi ') {
  await screen.findByText(survey.title)
  await user.type(screen.getByLabelText('Your city'), city)
  await user.click(screen.getByRole('radio', { name: 'Prefer not to say' }))
  for (const q of survey.questions) {
    const group = screen.getByRole('radiogroup', { name: q.text })
    await user.click(within(group).getByRole('radio', { name: `${q.position} out of 5 stars` }))
  }
}

describe('SurveyPage', () => {
  beforeEach(() => {
    localStorage.clear()
    vi.mocked(pub.getPublicQuestionnaire).mockReset()
    vi.mocked(pub.submitSurvey).mockReset()
  })

  it('shows the not-available page when the survey is 404 (null)', async () => {
    vi.mocked(pub.getPublicQuestionnaire).mockResolvedValue(null)
    renderPage()
    expect(await screen.findByText('Not available')).toBeInTheDocument()
  })

  it('shows the not-available page when loading fails', async () => {
    vi.mocked(pub.getPublicQuestionnaire).mockImplementation(() => Promise.reject(new Error('boom')))
    renderPage()
    expect(await screen.findByText('Not available')).toBeInTheDocument()
  })

  it('renders the survey title, description and 5 rating groups', async () => {
    vi.mocked(pub.getPublicQuestionnaire).mockResolvedValue(survey)
    renderPage()
    expect(await screen.findByText(survey.title)).toBeInTheDocument()
    expect(screen.getByText('Takes one minute')).toBeInTheDocument()
    expect(screen.getAllByRole('radiogroup')).toHaveLength(5 + 1) // 5 ratings + gender
  })

  it('shows a friendly note if the browser already submitted this survey', async () => {
    localStorage.setItem('survey_submitted_abc', '1')
    vi.mocked(pub.getPublicQuestionnaire).mockResolvedValue(survey)
    renderPage()
    expect(await screen.findByText(/already shared feedback/i)).toBeInTheDocument()
  })

  it('submits 5 ratings, trimmed city and gender, then navigates to thanks', async () => {
    vi.mocked(pub.getPublicQuestionnaire).mockResolvedValue(survey)
    vi.mocked(pub.submitSurvey).mockResolvedValue({ id: 1 })
    const user = userEvent.setup()
    renderPage()
    await fillForm(user)
    await user.type(screen.getByRole('textbox', { name: /anything else/i }), '  nice ')
    await user.click(screen.getByRole('button', { name: 'Submit' }))
    await waitFor(() => expect(screen.getByTestId('pathname')).toHaveTextContent('/s/abc/thanks'))
    expect(pub.submitSurvey).toHaveBeenCalledTimes(1)
    const [slug, payload] = vi.mocked(pub.submitSurvey).mock.calls[0] as [string, SubmissionCreate]
    expect(slug).toBe('abc')
    expect(payload.gender).toBe('prefer_not_to_say')
    expect(payload.city).toBe('New   Delhi') // trimmed ends; inner text kept as typed
    expect(payload.review_text).toBe('nice')
    expect(payload.ratings).toEqual(survey.questions.map((q) => ({ question_id: q.id, value: q.position })))
    expect(localStorage.getItem('survey_submitted_abc')).toBe('1')
  })

  it('guards against double submit while a request is in flight', async () => {
    vi.mocked(pub.getPublicQuestionnaire).mockResolvedValue(survey)
    let resolve: (v: { id: number }) => void = () => undefined
    vi.mocked(pub.submitSurvey).mockImplementation(
      () => new Promise<{ id: number }>((r) => {
        resolve = r
      }),
    )
    const user = userEvent.setup()
    renderPage()
    await fillForm(user, 'Pune')
    const submit = screen.getByRole('button', { name: 'Submit' })
    await user.click(submit)
    await user.click(submit)
    await user.keyboard('{Enter}')
    expect(pub.submitSurvey).toHaveBeenCalledTimes(1)
    resolve({ id: 1 })
    await waitFor(() => expect(screen.getByTestId('pathname')).toHaveTextContent('/s/abc/thanks'))
    expect(pub.submitSurvey).toHaveBeenCalledTimes(1)
  })

  it('shows a rate-limit message on 429 and allows retry', async () => {
    vi.mocked(pub.getPublicQuestionnaire).mockResolvedValue(survey)
    vi.mocked(pub.submitSurvey)
      .mockImplementationOnce(() => Promise.reject(new pub.SubmitError('rate_limited')))
      .mockResolvedValueOnce({ id: 2 })
    const user = userEvent.setup()
    renderPage()
    await fillForm(user, 'Pune')
    await user.click(screen.getByRole('button', { name: 'Submit' }))
    expect(await screen.findByText('Too many submissions. Please try again in a minute.')).toBeInTheDocument()
    expect(localStorage.getItem('survey_submitted_abc')).toBeNull()
    await user.click(screen.getByRole('button', { name: 'Submit' }))
    await waitFor(() => expect(screen.getByTestId('pathname')).toHaveTextContent('/s/abc/thanks'))
    expect(pub.submitSurvey).toHaveBeenCalledTimes(2)
  })

  it.each([
    ['invalid', 'Some answers look invalid. Please check the form and try again.'],
    ['not_found', 'This survey is no longer available.'],
    ['unknown', 'Something went wrong. Please try again.'],
  ] as const)('shows the %s message', async (kind, text) => {
    vi.mocked(pub.getPublicQuestionnaire).mockResolvedValue(survey)
    vi.mocked(pub.submitSurvey).mockImplementation(() => Promise.reject(new pub.SubmitError(kind)))
    const user = userEvent.setup()
    renderPage()
    await fillForm(user, 'Pune')
    await user.click(screen.getByRole('button', { name: 'Submit' }))
    expect(await screen.findByText(text)).toBeInTheDocument()
  })
})
