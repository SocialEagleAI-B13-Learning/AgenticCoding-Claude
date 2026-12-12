import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { QuestionnaireForm } from '../components/questionnaire/QuestionnaireForm'
import type { QuestionnaireCreate } from '../types'
import { renderWithProviders } from './utils'

type SubmitFn = (p: QuestionnaireCreate) => Promise<void>

describe('QuestionnaireForm', () => {
  it('renders title, description and exactly 5 prefilled question inputs on create', () => {
    renderWithProviders(<QuestionnaireForm submitLabel="Create" onSubmit={vi.fn<SubmitFn>()} />)
    const questionInputs = screen.getAllByLabelText(/^Question \d/)
    expect(questionInputs).toHaveLength(5)
    for (const input of questionInputs) {
      expect((input as HTMLInputElement).value.trim().length).toBeGreaterThan(0)
    }
    expect(screen.getByLabelText(/^Title/)).toHaveValue('')
    expect(screen.queryByLabelText('Question 6')).not.toBeInTheDocument()
  })

  it('blocks an empty title', async () => {
    const onSubmit = vi.fn<SubmitFn>()
    const user = userEvent.setup()
    renderWithProviders(<QuestionnaireForm submitLabel="Create" onSubmit={onSubmit} />)
    await user.click(screen.getByRole('button', { name: 'Create' }))
    expect(await screen.findByText('Please enter a title.')).toBeInTheDocument()
    expect(onSubmit).not.toHaveBeenCalled()
  })

  it('blocks an empty or whitespace-only question', async () => {
    const onSubmit = vi.fn<SubmitFn>()
    const user = userEvent.setup()
    renderWithProviders(<QuestionnaireForm submitLabel="Create" onSubmit={onSubmit} />)
    await user.type(screen.getByLabelText(/^Title/), 'My survey')
    const q3 = screen.getByLabelText(/^Question 3/)
    await user.clear(q3)
    await user.type(q3, '   ')
    await user.click(screen.getByRole('button', { name: 'Create' }))
    expect(await screen.findByText('All 5 questions must have text.')).toBeInTheDocument()
    expect(onSubmit).not.toHaveBeenCalled()
  })

  it('submits a trimmed payload with 5 positioned questions', async () => {
    const onSubmit = vi.fn<SubmitFn>().mockResolvedValue(undefined)
    const user = userEvent.setup()
    renderWithProviders(<QuestionnaireForm submitLabel="Create" onSubmit={onSubmit} />)
    await user.type(screen.getByLabelText(/^Title/), '  My survey ')
    await user.click(screen.getByRole('button', { name: 'Create' }))
    expect(onSubmit).toHaveBeenCalledTimes(1)
    const payload = onSubmit.mock.calls[0][0]
    expect(payload.title).toBe('My survey')
    expect(payload.description).toBeNull()
    expect(payload.questions).toHaveLength(5)
    expect(payload.questions.map((q) => q.position)).toEqual([1, 2, 3, 4, 5])
  })

  it('shows the error message when saving fails', async () => {
    const onSubmit = vi.fn<SubmitFn>().mockImplementation(() => Promise.reject(new Error('Server said no')))
    const user = userEvent.setup()
    renderWithProviders(<QuestionnaireForm submitLabel="Create" onSubmit={onSubmit} />)
    await user.type(screen.getByLabelText(/^Title/), 'T')
    await user.click(screen.getByRole('button', { name: 'Create' }))
    expect(await screen.findByText('Server said no')).toBeInTheDocument()
  })

  it('uses provided initial values when editing', () => {
    renderWithProviders(
      <QuestionnaireForm
        submitLabel="Save"
        initialTitle="Existing"
        initialDescription="Desc"
        initialQuestions={['a', 'b', 'c', 'd', 'e']}
        onSubmit={vi.fn<SubmitFn>()}
      />,
    )
    expect(screen.getByLabelText(/^Title/)).toHaveValue('Existing')
    expect(screen.getByLabelText(/^Question 5/)).toHaveValue('e')
  })
})
