import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { describe, expect, it } from 'vitest'
import { StarRating } from '../components/survey/StarRating'
import { renderWithProviders } from './utils'

function Harness({ initial = 0 }: { initial?: number }) {
  const [value, setValue] = useState(initial)
  return <StarRating label="Quality" value={value} onChange={setValue} />
}

describe('StarRating accessibility', () => {
  it('exposes a labelled radiogroup with 5 radios', () => {
    renderWithProviders(<Harness />)
    const group = screen.getByRole('radiogroup', { name: 'Quality' })
    expect(group).toBeInTheDocument()
    expect(screen.getAllByRole('radio')).toHaveLength(5)
    expect(screen.getByRole('radio', { name: '3 out of 5 stars' })).toHaveAttribute('aria-checked', 'false')
  })

  it('uses roving tabindex: only one radio is tabbable', () => {
    renderWithProviders(<Harness />)
    const tabbable = screen.getAllByRole('radio').filter((r) => r.getAttribute('tabindex') === '0')
    expect(tabbable).toHaveLength(1)
    expect(tabbable[0]).toHaveAccessibleName('1 out of 5 stars')
  })

  it('click selects a star', async () => {
    const user = userEvent.setup()
    renderWithProviders(<Harness />)
    await user.click(screen.getByRole('radio', { name: '4 out of 5 stars' }))
    expect(screen.getByRole('radio', { name: '4 out of 5 stars' })).toBeChecked()
  })

  it('arrow keys move selection and focus, clamped to 1..5', async () => {
    const user = userEvent.setup()
    renderWithProviders(<Harness initial={4} />)
    screen.getByRole('radio', { name: '4 out of 5 stars' }).focus()
    await user.keyboard('{ArrowRight}')
    expect(screen.getByRole('radio', { name: '5 out of 5 stars' })).toBeChecked()
    expect(screen.getByRole('radio', { name: '5 out of 5 stars' })).toHaveFocus()
    await user.keyboard('{ArrowUp}')
    expect(screen.getByRole('radio', { name: '5 out of 5 stars' })).toBeChecked()
    await user.keyboard('{ArrowLeft}{ArrowLeft}')
    expect(screen.getByRole('radio', { name: '3 out of 5 stars' })).toBeChecked()
    await user.keyboard('{ArrowDown}{ArrowDown}{ArrowDown}{ArrowDown}')
    expect(screen.getByRole('radio', { name: '1 out of 5 stars' })).toBeChecked()
  })

  it('arrow right from unset selects star 1', async () => {
    const user = userEvent.setup()
    renderWithProviders(<Harness />)
    screen.getByRole('radio', { name: '1 out of 5 stars' }).focus()
    await user.keyboard('{ArrowRight}')
    expect(screen.getByRole('radio', { name: '1 out of 5 stars' })).toBeChecked()
  })
})
