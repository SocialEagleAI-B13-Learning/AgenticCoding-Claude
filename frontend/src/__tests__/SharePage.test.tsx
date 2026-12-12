import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Route, Routes } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { CopyLinkButton } from '../components/questionnaire/CopyLinkButton'
import SharePage from '../pages/SharePage'
import * as svc from '../services/questionnaireService'
import { makeQuestionnaire } from './fixtures'
import { makeAxiosError, renderWithProviders } from './utils'

vi.mock('../services/questionnaireService', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../services/questionnaireService')>()
  return { ...actual, getQuestionnaire: vi.fn(), fetchQrBlob: vi.fn() }
})

const createObjectURL = vi.fn<(b: Blob) => string>()
const revokeObjectURL = vi.fn<(u: string) => void>()

beforeEach(() => {
  vi.mocked(svc.getQuestionnaire).mockReset()
  vi.mocked(svc.fetchQrBlob).mockReset()
  createObjectURL.mockReset().mockReturnValue('blob:qr-1')
  revokeObjectURL.mockReset()
  Object.defineProperty(URL, 'createObjectURL', { configurable: true, writable: true, value: createObjectURL })
  Object.defineProperty(URL, 'revokeObjectURL', { configurable: true, writable: true, value: revokeObjectURL })
})

describe('CopyLinkButton', () => {
  afterEach(() => vi.restoreAllMocks())

  it('shows success label after copying', async () => {
    const user = userEvent.setup()
    renderWithProviders(<CopyLinkButton link="http://x/s/abc" />)
    const spy = vi.spyOn(navigator.clipboard, 'writeText').mockResolvedValue(undefined)
    await user.click(screen.getByRole('button', { name: 'Copy link' }))
    expect(spy).toHaveBeenCalledWith('http://x/s/abc')
    expect(await screen.findByRole('button', { name: 'Link copied!' })).toBeInTheDocument()
  })

  it('shows failure label when the clipboard rejects', async () => {
    const user = userEvent.setup()
    renderWithProviders(<CopyLinkButton link="http://x/s/abc" />)
    vi.spyOn(navigator.clipboard, 'writeText').mockImplementation(() => Promise.reject(new Error('denied')))
    await user.click(screen.getByRole('button', { name: 'Copy link' }))
    expect(await screen.findByRole('button', { name: 'Copy failed' })).toBeInTheDocument()
  })

  it('reverts to the idle label after a delay', async () => {
    const user = userEvent.setup()
    renderWithProviders(<CopyLinkButton link="l" />)
    vi.spyOn(navigator.clipboard, 'writeText').mockResolvedValue(undefined)
    await user.click(screen.getByRole('button', { name: 'Copy link' }))
    await screen.findByRole('button', { name: 'Link copied!' })
    expect(await screen.findByRole('button', { name: 'Copy link' }, { timeout: 4000 })).toBeInTheDocument()
  })
})

describe('SharePage', () => {
  const renderPage = (id = '1') =>
    renderWithProviders(
      <Routes>
        <Route path="/questionnaires/:id/share" element={<SharePage />} />
      </Routes>,
      { route: `/questionnaires/${id}/share` },
    )

  it('shows an error for an invalid id', async () => {
    renderPage('abc')
    expect(await screen.findByText('Invalid questionnaire id.')).toBeInTheDocument()
  })

  it('shows an error when the questionnaire fails to load', async () => {
    vi.mocked(svc.getQuestionnaire).mockImplementation(() => Promise.reject(makeAxiosError(404, { detail: 'Not found' })))
    renderPage()
    expect(await screen.findByText('Not found')).toBeInTheDocument()
  })

  it('fetches the QR blob, creates an object URL and revokes it on unmount', async () => {
    vi.mocked(svc.getQuestionnaire).mockResolvedValue(makeQuestionnaire({ slug: 'abc123' }))
    const blob = new Blob(['png'], { type: 'image/png' })
    vi.mocked(svc.fetchQrBlob).mockResolvedValue(blob)
    const { unmount } = renderPage()
    const img = await screen.findAllByAltText('QR code for the questionnaire')
    expect(img.length).toBeGreaterThan(0)
    expect(img[0]).toHaveAttribute('src', 'blob:qr-1')
    expect(svc.fetchQrBlob).toHaveBeenCalledWith(1, 'png')
    expect(createObjectURL).toHaveBeenCalledWith(blob)
    expect(screen.getAllByText(`${window.location.origin}/s/abc123`).length).toBeGreaterThan(0)
    unmount()
    expect(revokeObjectURL).toHaveBeenCalledWith('blob:qr-1')
  })

  it('shows a paused warning for inactive questionnaires', async () => {
    vi.mocked(svc.getQuestionnaire).mockResolvedValue(makeQuestionnaire({ is_active: false }))
    vi.mocked(svc.fetchQrBlob).mockResolvedValue(new Blob(['x']))
    renderPage()
    expect(await screen.findByText(/This questionnaire is paused/)).toBeInTheDocument()
  })

  it('shows a QR error when the QR fetch fails', async () => {
    vi.mocked(svc.getQuestionnaire).mockResolvedValue(makeQuestionnaire())
    vi.mocked(svc.fetchQrBlob).mockImplementation(() => Promise.reject(makeAxiosError(500)))
    renderPage()
    expect((await screen.findAllByText('Could not load QR code.')).length).toBeGreaterThan(0)
  })

  it.each([
    ['Download PNG', 'png', 'qr-abc123.png'],
    ['Download SVG', 'svg', 'qr-abc123.svg'],
  ] as const)('%s fetches the blob and triggers a download', async (label, format, filename) => {
    vi.mocked(svc.getQuestionnaire).mockResolvedValue(makeQuestionnaire({ slug: 'abc123' }))
    vi.mocked(svc.fetchQrBlob).mockResolvedValue(new Blob(['data']))
    const clicks: string[] = []
    const clickSpy = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (this: HTMLAnchorElement) {
      clicks.push(this.download)
    })
    const user = userEvent.setup()
    renderPage()
    await user.click(await screen.findByRole('button', { name: label }))
    await waitFor(() => expect(clicks).toEqual([filename]))
    expect(svc.fetchQrBlob).toHaveBeenCalledWith(1, format)
    expect(revokeObjectURL).toHaveBeenCalled()
    clickSpy.mockRestore()
  })

  it('shows a download error when the request fails', async () => {
    vi.mocked(svc.getQuestionnaire).mockResolvedValue(makeQuestionnaire())
    vi.mocked(svc.fetchQrBlob)
      .mockResolvedValueOnce(new Blob(['x']))
      .mockResolvedValueOnce(new Blob(['x']))
      .mockImplementation(() => Promise.reject(makeAxiosError(500)))
    const user = userEvent.setup()
    renderPage()
    await screen.findAllByAltText('QR code for the questionnaire')
    await user.click(screen.getByRole('button', { name: 'Download SVG' }))
    expect(await screen.findByText('Download failed.')).toBeInTheDocument()
  })

  it('print button calls window.print', async () => {
    vi.mocked(svc.getQuestionnaire).mockResolvedValue(makeQuestionnaire())
    vi.mocked(svc.fetchQrBlob).mockResolvedValue(new Blob(['x']))
    const print = vi.spyOn(window, 'print').mockImplementation(() => undefined)
    const user = userEvent.setup()
    renderPage()
    await user.click(await screen.findByRole('button', { name: 'Print' }))
    expect(print).toHaveBeenCalled()
    print.mockRestore()
  })
})
