import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { cloneElement, type ReactElement } from 'react'
import { Route, Routes } from 'react-router-dom'
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { ReviewsList } from '../components/results/ReviewsList'
import ResultsPage from '../pages/ResultsPage'
import * as svc from '../services/resultsService'
import type { CrossResults, GroupStat, Paginated, ResultsSummary, Submission } from '../types'
import { makeSubmission } from './fixtures'
import { LocationDisplay, renderWithProviders } from './utils'

vi.mock('../services/resultsService', () => ({
  getSummary: vi.fn(),
  getByCity: vi.fn(),
  getByGender: vi.fn(),
  getCross: vi.fn(),
  getSubmissions: vi.fn(),
  exportCsv: vi.fn(),
}))

// jsdom has no layout, so give charts a fixed size to avoid zero-size warnings.
vi.mock('recharts', async (importOriginal) => {
  const actual = await importOriginal<typeof import('recharts')>()
  return {
    ...actual,
    ResponsiveContainer: ({ children }: { children: ReactElement<{ width?: number; height?: number }> }) =>
      cloneElement(children, { width: 400, height: 240 }),
  }
})

class ResizeObserverStub {
  observe(): void {}
  unobserve(): void {}
  disconnect(): void {}
}

const qa = (average: number) => [1, 2].map((n) => ({ question_id: n, text: `Q text ${n}`, position: n, average }))

const summary: ResultsSummary = {
  total_submissions: 12,
  overall_average: 4.25,
  question_averages: qa(4.25),
  distribution: [1, 2, 3, 4, 5].map((r) => ({ rating: r, count: r })),
}
const byCity: GroupStat[] = [
  { group: 'Pune', count: 7, overall_average: 4.5, question_averages: qa(4.5) },
  { group: 'Other', count: 5, overall_average: 3.9, question_averages: qa(3.9) },
]
const byGender: GroupStat[] = [{ group: 'female', count: 12, overall_average: 4.25, question_averages: qa(4.25) }]
const cross: CrossResults = {
  cities: ['Pune'],
  genders: ['female'],
  cells: [{ city: 'Pune', gender: 'female', count: 7, average: 4.11 }],
}

function page(items: Submission[], total: number, pageNo = 1): Paginated<Submission> {
  return { items, total, page: pageNo, page_size: 10 }
}

function mockData(overrides: { summary?: ResultsSummary } = {}) {
  vi.mocked(svc.getSummary).mockResolvedValue(overrides.summary ?? summary)
  vi.mocked(svc.getByCity).mockResolvedValue(byCity)
  vi.mocked(svc.getByGender).mockResolvedValue(byGender)
  vi.mocked(svc.getCross).mockResolvedValue(cross)
  vi.mocked(svc.getSubmissions).mockResolvedValue(page([makeSubmission()], 1))
}

const renderPage = (route = '/questionnaires/5/results') =>
  renderWithProviders(
    <>
      <Routes>
        <Route path="/questionnaires/:id/results" element={<ResultsPage />} />
      </Routes>
      <LocationDisplay />
    </>,
    { route },
  )

beforeAll(() => {
  vi.stubGlobal('ResizeObserver', ResizeObserverStub)
})

beforeEach(() => {
  for (const fn of Object.values(svc)) vi.mocked(fn).mockReset()
})

describe('ResultsPage', () => {
  it('shows the empty state when there are no submissions', async () => {
    mockData({ summary: { ...summary, total_submissions: 0, overall_average: null } })
    renderPage()
    expect(await screen.findByText(/No feedback yet/)).toBeInTheDocument()
    expect(screen.queryByText('Reviews')).not.toBeInTheDocument()
  })

  it('shows a filtered empty message when filters are active', async () => {
    mockData({ summary: { ...summary, total_submissions: 0, overall_average: null } })
    renderPage('/questionnaires/5/results?city=Nowhere')
    expect(await screen.findByText('No feedback matches these filters.')).toBeInTheDocument()
  })

  it('shows an error state when aggregates fail', async () => {
    mockData()
    vi.mocked(svc.getSummary).mockImplementation(() => Promise.reject(new Error('kaput')))
    renderPage()
    expect(await screen.findByText('Could not load results: kaput')).toBeInTheDocument()
  })

  it('shows loading skeletons first', () => {
    vi.mocked(svc.getSummary).mockImplementation(() => new Promise(() => undefined))
    vi.mocked(svc.getByCity).mockImplementation(() => new Promise(() => undefined))
    vi.mocked(svc.getByGender).mockImplementation(() => new Promise(() => undefined))
    vi.mocked(svc.getCross).mockImplementation(() => new Promise(() => undefined))
    vi.mocked(svc.getSubmissions).mockImplementation(() => new Promise(() => undefined))
    const { container } = renderPage()
    expect(container.querySelector('[aria-busy="true"]')).toBeInTheDocument()
  })

  it('renders summary, by-city, by-gender and cross tables from data', async () => {
    mockData()
    renderPage()
    expect(await screen.findByText('Total submissions')).toBeInTheDocument()
    expect(screen.getByText('Total submissions').parentElement).toHaveTextContent('12')
    expect(screen.getByText('4.25 / 5')).toBeInTheDocument()

    expect(screen.getByRole('heading', { name: 'By city' })).toBeInTheDocument()
    const tables = screen.getAllByRole('table')
    expect(tables).toHaveLength(3)
    const [cityTable, genderTable] = tables
    expect(within(cityTable).getByText('Pune')).toBeInTheDocument()
    expect(within(cityTable).getByText('Other')).toBeInTheDocument()
    expect(within(cityTable).getAllByText('4.50').length).toBeGreaterThan(0)
    expect(screen.getByRole('heading', { name: 'By gender' })).toBeInTheDocument()
    expect(within(genderTable).getByText('Female')).toBeInTheDocument()

    const crossTable = screen.getByRole('table', { name: 'City by gender averages' })
    expect(within(crossTable).getByText('4.11 (7)')).toBeInTheDocument()
  })

  it('reads filters from URL params and passes them to the services', async () => {
    mockData()
    renderPage('/questionnaires/5/results?city=Pune&gender=female&min_rating=3&max_rating=9&gender_x=1')
    await screen.findByText('Total submissions')
    // max_rating=9 is out of range and must be dropped
    const expected = { city: 'Pune', gender: 'female', min_rating: 3 }
    expect(svc.getSummary).toHaveBeenCalledWith('5', expected)
    expect(svc.getByCity).toHaveBeenCalledWith('5', expected)
    expect(svc.getSubmissions).toHaveBeenCalledWith('5', expected, 1, 10)
    expect(screen.getByPlaceholderText('Any city')).toHaveValue('Pune')
  })

  it('ignores an invalid gender param', async () => {
    mockData()
    renderPage('/questionnaires/5/results?gender=robot')
    await screen.findByText('Total submissions')
    expect(svc.getSummary).toHaveBeenCalledWith('5', {})
  })

  it('applying filters updates the URL and refetches; reset clears them', async () => {
    mockData()
    const user = userEvent.setup()
    renderPage()
    await screen.findByText('Total submissions')
    await user.type(screen.getByPlaceholderText('Any city'), 'Paris')
    await user.selectOptions(screen.getByLabelText('Min rating'), '2')
    await user.click(screen.getByRole('button', { name: 'Apply' }))
    await waitFor(() => expect(screen.getByTestId('search')).toHaveTextContent('city=Paris'))
    expect(screen.getByTestId('search').textContent).toContain('min_rating=2')
    await waitFor(() =>
      expect(svc.getSummary).toHaveBeenLastCalledWith('5', { city: 'Paris', min_rating: 2 }),
    )
    await user.click(screen.getByRole('button', { name: 'Reset' }))
    await waitFor(() => expect(screen.getByTestId('search')).toHaveTextContent(/^$/))
    await waitFor(() => expect(svc.getSummary).toHaveBeenLastCalledWith('5', {}))
  })

  it('paginates reviews', async () => {
    mockData()
    vi.mocked(svc.getSubmissions).mockImplementation((_id, _f, p) =>
      Promise.resolve(page([makeSubmission({ id: p, review_text: `Review on page ${p}` })], 25, p)),
    )
    const user = userEvent.setup()
    renderPage()
    expect(await screen.findByText('Review on page 1')).toBeInTheDocument()
    expect(screen.getByText('Page 1 of 3')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Previous' })).toBeDisabled()
    await user.click(screen.getByRole('button', { name: 'Next' }))
    expect(await screen.findByText('Review on page 2')).toBeInTheDocument()
    expect(svc.getSubmissions).toHaveBeenLastCalledWith('5', {}, 2, 10)
  })

  it('export button calls the export service and downloads a file', async () => {
    mockData()
    vi.mocked(svc.exportCsv).mockResolvedValue(new Blob(['a,b']))
    Object.defineProperty(URL, 'createObjectURL', { configurable: true, writable: true, value: vi.fn(() => 'blob:csv') })
    Object.defineProperty(URL, 'revokeObjectURL', { configurable: true, writable: true, value: vi.fn() })
    const names: string[] = []
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (this: HTMLAnchorElement) {
      names.push(this.download)
    })
    const user = userEvent.setup()
    renderPage('/questionnaires/5/results?city=Pune')
    await user.click(await screen.findByRole('button', { name: 'Export CSV' }))
    await waitFor(() => expect(svc.exportCsv).toHaveBeenCalledWith('5', { city: 'Pune' }))
    await waitFor(() => expect(names).toEqual(['questionnaire-5-submissions.csv']))
    click.mockRestore()
  })

  it('shows an error when export fails', async () => {
    mockData()
    vi.mocked(svc.exportCsv).mockImplementation(() => Promise.reject(new Error('x')))
    const user = userEvent.setup()
    renderPage()
    await user.click(await screen.findByRole('button', { name: 'Export CSV' }))
    expect(await screen.findByText('Export failed. Please try again.')).toBeInTheDocument()
  })
})

describe('ReviewsList', () => {
  const noop = () => undefined

  it('renders review text as plain text, never as HTML', () => {
    const xss = '<img src=x onerror=alert(1)>'
    const { container } = renderWithProviders(
      <ReviewsList data={page([makeSubmission({ review_text: xss })], 1)} loading={false} error={null} onPage={noop} />,
    )
    expect(screen.getByText(xss)).toBeInTheDocument()
    expect(container.querySelector('img')).toBeNull()
  })

  it('renders city and gender labels', () => {
    renderWithProviders(
      <ReviewsList data={page([makeSubmission({ city: '<b>Pune</b>', gender: 'prefer_not_to_say' })], 1)} loading={false} error={null} onPage={noop} />,
    )
    expect(screen.getByText('<b>Pune</b> · Prefer not to say')).toBeInTheDocument()
  })

  it('shows the empty message', () => {
    renderWithProviders(<ReviewsList data={page([], 0)} loading={false} error={null} onPage={noop} />)
    expect(screen.getByText('No reviews match these filters.')).toBeInTheDocument()
  })

  it('shows an error', () => {
    renderWithProviders(<ReviewsList data={null} loading={false} error="bad" onPage={noop} />)
    expect(screen.getByRole('alert')).toHaveTextContent('bad')
  })

  it('omits the review paragraph when review_text is null', () => {
    renderWithProviders(
      <ReviewsList data={page([makeSubmission({ review_text: null })], 1)} loading={false} error={null} onPage={noop} />,
    )
    expect(screen.queryByText('Great service')).not.toBeInTheDocument()
    expect(screen.getByText('Page 1 of 1')).toBeInTheDocument()
  })
})
