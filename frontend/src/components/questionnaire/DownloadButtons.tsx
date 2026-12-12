import { Button, HStack, Text } from '@chakra-ui/react'
import { useState } from 'react'
import {
  fetchQrBlob,
  getErrorMessage,
  type QrFormat,
} from '../../services/questionnaireService'

interface DownloadButtonsProps {
  questionnaireId: number
  slug: string
}

export function DownloadButtons({ questionnaireId, slug }: DownloadButtonsProps) {
  const [busy, setBusy] = useState<QrFormat | null>(null)
  const [error, setError] = useState<string | null>(null)

  const download = async (format: QrFormat): Promise<void> => {
    setBusy(format)
    setError(null)
    try {
      const blob = await fetchQrBlob(questionnaireId, format)
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = `qr-${slug}.${format}`
      document.body.appendChild(a)
      a.click()
      a.remove()
      URL.revokeObjectURL(url)
    } catch (e: unknown) {
      setError(getErrorMessage(e, 'Download failed.'))
    } finally {
      setBusy(null)
    }
  }

  return (
    <>
      <HStack gap={2}>
        <Button variant="outline" loading={busy === 'png'} onClick={() => void download('png')}>
          Download PNG
        </Button>
        <Button variant="outline" loading={busy === 'svg'} onClick={() => void download('svg')}>
          Download SVG
        </Button>
      </HStack>
      {error && (
        <Text fontSize="sm" color="red.600" role="alert">
          {error}
        </Text>
      )}
    </>
  )
}
