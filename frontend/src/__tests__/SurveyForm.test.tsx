import { ChakraProvider } from '@chakra-ui/react'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { SurveyForm } from '../components/survey/SurveyForm'
import { system } from '../lib/theme'
import type { PublicQuestion, SubmissionCreate } from '../types'

const questions: PublicQuestion[] = [1, 2, 3, 4, 5].map((n) => ({
  id: n,
  text: `Question ${n}`,
  position: n,
}))

function setup(onSubmit: (p: SubmissionCreate) => void = vi.fn()) {
  render(
    <ChakraProvider value={system}>
      <SurveyForm questions={questions} submitting={false} onSubmit={onSubmit} />
    </ChakraProvider>,
  )
  return onSubmit
}

describe('SurveyForm', () => {
  it('disables submit until all required fields are filled', async () => {
    const user = userEvent.setup()
    setup()
    const submit = screen.getByRole('button', { name: 'Submit' })
    expect(submit).toBeDisabled()
    await user.type(screen.getByLabelText('Your city'), 'Pune')
    await user.click(screen.getByRole('radio', { name: 'Female' }))
    expect(submit).toBeDisabled()
    for (const q of questions) {
      const group = screen.getByRole('radiogroup', { name: q.text })
      await user.click(within(group).getByRole('radio', { name: '4 out of 5 stars' }))
    }
    expect(submit).toBeEnabled()
  })

  it('shows the review character counter', async () => {
    const user = userEvent.setup()
    setup()
    await user.type(screen.getByRole('textbox', { name: /anything else/i }), 'hello')
    expect(screen.getByText('5/1000')).toBeInTheDocument()
  })

  it('supports arrow keys on star ratings and submits a valid payload', async () => {
    const user = userEvent.setup()
    const onSubmit = vi.fn()
    setup(onSubmit)
    await user.type(screen.getByLabelText('Your city'), '  Pune ')
    await user.click(screen.getByRole('radio', { name: 'Other' }))
    for (const q of questions) {
      const group = screen.getByRole('radiogroup', { name: q.text })
      await user.click(within(group).getByRole('radio', { name: '1 out of 5 stars' }))
    }
    const first = screen.getByRole('radiogroup', { name: 'Question 1' })
    within(first).getByRole('radio', { name: '1 out of 5 stars' }).focus()
    await user.keyboard('{ArrowRight}')
    expect(within(first).getByRole('radio', { name: '2 out of 5 stars' })).toBeChecked()
    await user.click(screen.getByRole('button', { name: 'Submit' }))
    expect(onSubmit).toHaveBeenCalledTimes(1)
    const payload = onSubmit.mock.calls[0][0] as SubmissionCreate
    expect(payload.city).toBe('Pune')
    expect(payload.gender).toBe('other')
    expect(payload.ratings).toHaveLength(5)
    expect(payload.ratings[0]).toEqual({ question_id: 1, value: 2 })
  })
})
