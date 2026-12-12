import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import QuestionnaireListPage from '../pages/QuestionnaireListPage'
import * as svc from '../services/questionnaireService'
import { makeQuestionnaire } from './fixtures'
import { makeAxiosError, renderWithProviders } from './utils'

vi.mock('../services/questionnaireService', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../services/questionnaireService')>()
  return {
    ...actual,
    listQuestionnaires: vi.fn(),
    setQuestionnaireActive: vi.fn(),
    deleteQuestionnaire: vi.fn(),
  }
})

describe('QuestionnaireListPage', () => {
  beforeEach(() => {
    vi.mocked(svc.listQuestionnaires).mockReset()
    vi.mocked(svc.setQuestionnaireActive).mockReset()
    vi.mocked(svc.deleteQuestionnaire).mockReset()
  })

  it('shows a spinner while loading', () => {
    vi.mocked(svc.listQuestionnaires).mockImplementation(() => new Promise(() => undefined))
    const { container } = renderWithProviders(<QuestionnaireListPage />)
    expect(container.querySelector('.chakra-spinner')).toBeInTheDocument()
  })

  it('shows the empty state', async () => {
    vi.mocked(svc.listQuestionnaires).mockResolvedValue([])
    renderWithProviders(<QuestionnaireListPage />)
    expect(await screen.findByText('No questionnaires yet')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Create questionnaire' })).toHaveAttribute('href', '/questionnaires/new')
  })

  it('shows the error state with retry', async () => {
    vi.mocked(svc.listQuestionnaires)
      .mockImplementationOnce(() => Promise.reject(makeAxiosError(500, { detail: 'DB down' })))
      .mockResolvedValueOnce([makeQuestionnaire()])
    const user = userEvent.setup()
    renderWithProviders(<QuestionnaireListPage />)
    expect(await screen.findByText('DB down')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Retry' }))
    expect(await screen.findByText('Spring feedback')).toBeInTheDocument()
  })

  it('lists questionnaires with links and response counts', async () => {
    vi.mocked(svc.listQuestionnaires).mockResolvedValue([
      makeQuestionnaire({ id: 1, title: 'One', submission_count: 7 }),
      makeQuestionnaire({ id: 2, title: 'Two', is_active: false, submission_count: 0 }),
    ])
    renderWithProviders(<QuestionnaireListPage />)
    expect(await screen.findByText('One')).toBeInTheDocument()
    expect(screen.getByText('Two')).toBeInTheDocument()
    expect(screen.getByText('7 responses')).toBeInTheDocument()
    expect(screen.getAllByRole('link', { name: 'Results' })[0]).toHaveAttribute('href', '/questionnaires/1/results')
    expect(screen.getByText('Paused')).toBeInTheDocument()
    expect(screen.getByText('Collecting')).toBeInTheDocument()
  })

  it('toggles active and reflects the server response', async () => {
    vi.mocked(svc.listQuestionnaires).mockResolvedValue([makeQuestionnaire({ is_active: true })])
    vi.mocked(svc.setQuestionnaireActive).mockResolvedValue(makeQuestionnaire({ is_active: false }))
    const user = userEvent.setup()
    renderWithProviders(<QuestionnaireListPage />)
    await user.click(await screen.findByText('Collecting'))
    await waitFor(() => expect(svc.setQuestionnaireActive).toHaveBeenCalledWith(1, false))
    expect(await screen.findByText('Paused')).toBeInTheDocument()
  })

  it('keeps state unchanged when the toggle request fails', async () => {
    vi.mocked(svc.listQuestionnaires).mockResolvedValue([makeQuestionnaire({ is_active: true })])
    vi.mocked(svc.setQuestionnaireActive).mockImplementation(() => Promise.reject(makeAxiosError(500)))
    const user = userEvent.setup()
    renderWithProviders(<QuestionnaireListPage />)
    await user.click(await screen.findByText('Collecting'))
    await waitFor(() => expect(svc.setQuestionnaireActive).toHaveBeenCalled())
    expect(await screen.findByText('Collecting')).toBeInTheDocument()
  })

  it('requires confirmation before deleting, then removes the card', async () => {
    vi.mocked(svc.listQuestionnaires).mockResolvedValue([makeQuestionnaire({ title: 'Doomed' })])
    vi.mocked(svc.deleteQuestionnaire).mockResolvedValue(undefined)
    const user = userEvent.setup()
    renderWithProviders(<QuestionnaireListPage />)
    await user.click(await screen.findByRole('button', { name: 'Delete' }))
    expect(svc.deleteQuestionnaire).not.toHaveBeenCalled()
    const dialog = screen.getByRole('alertdialog', { name: 'Confirm delete' })
    expect(within(dialog).getByText(/cannot be undone/i)).toBeInTheDocument()
    await user.click(within(dialog).getByRole('button', { name: 'Confirm delete' }))
    await waitFor(() => expect(svc.deleteQuestionnaire).toHaveBeenCalledWith(1))
    await waitFor(() => expect(screen.queryByText('Doomed')).not.toBeInTheDocument())
  })

  it('cancel closes the confirmation without deleting', async () => {
    vi.mocked(svc.listQuestionnaires).mockResolvedValue([makeQuestionnaire()])
    const user = userEvent.setup()
    renderWithProviders(<QuestionnaireListPage />)
    await user.click(await screen.findByRole('button', { name: 'Delete' }))
    await user.click(screen.getByRole('button', { name: 'Cancel' }))
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument()
    expect(svc.deleteQuestionnaire).not.toHaveBeenCalled()
  })

  it('shows an error when delete fails and keeps the card', async () => {
    vi.mocked(svc.listQuestionnaires).mockResolvedValue([makeQuestionnaire()])
    vi.mocked(svc.deleteQuestionnaire).mockImplementation(() => Promise.reject(makeAxiosError(500)))
    const user = userEvent.setup()
    renderWithProviders(<QuestionnaireListPage />)
    await user.click(await screen.findByRole('button', { name: 'Delete' }))
    await user.click(screen.getByRole('button', { name: 'Confirm delete' }))
    expect(await screen.findByText('Could not delete. Please try again.')).toBeInTheDocument()
    expect(screen.getByText('Spring feedback')).toBeInTheDocument()
  })
})
