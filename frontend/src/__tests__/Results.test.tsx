import { ChakraProvider } from '@chakra-ui/react'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { ReactNode } from 'react'
import { describe, expect, it, vi } from 'vitest'
import { CityGenderTable } from '../components/results/CityGenderTable'
import { FilterBar } from '../components/results/FilterBar'
import { system } from '../lib/theme'
import type { CrossResults } from '../types'

const wrap = (ui: ReactNode) => render(<ChakraProvider value={system}>{ui}</ChakraProvider>)

describe('FilterBar', () => {
  it('applies entered filters', async () => {
    const onApply = vi.fn()
    wrap(<FilterBar value={{}} onApply={onApply} onReset={vi.fn()} />)
    await userEvent.type(screen.getByPlaceholderText('Any city'), 'Paris')
    await userEvent.selectOptions(screen.getByLabelText('Gender'), 'female')
    await userEvent.click(screen.getByRole('button', { name: 'Apply' }))
    expect(onApply).toHaveBeenCalledWith(expect.objectContaining({ city: 'Paris', gender: 'female' }))
  })

  it('resets filters', async () => {
    const onReset = vi.fn()
    wrap(<FilterBar value={{ city: 'Rome' }} onApply={vi.fn()} onReset={onReset} />)
    await userEvent.click(screen.getByRole('button', { name: 'Reset' }))
    expect(onReset).toHaveBeenCalled()
    expect(screen.getByPlaceholderText('Any city')).toHaveValue('')
  })
})

describe('CityGenderTable', () => {
  it('renders matrix cells and blanks', () => {
    const cross: CrossResults = {
      cities: ['Paris', 'Rome'],
      genders: ['female', 'male'],
      cells: [{ city: 'Paris', gender: 'female', count: 4, average: 4.25 }],
    }
    wrap(<CityGenderTable cross={cross} />)
    expect(screen.getByText('4.25 (4)')).toBeInTheDocument()
    expect(screen.getByText('Rome')).toBeInTheDocument()
    expect(screen.getAllByText('-').length).toBe(3)
  })
})
