import { Alert, Box, Center, Image, Spinner } from '@chakra-ui/react'
import { useEffect, useState } from 'react'
import { fetchQrBlob, getErrorMessage } from '../../services/questionnaireService'

interface QRPreviewProps {
  questionnaireId: number
  size?: number
}

export function QRPreview({ questionnaireId, size = 280 }: QRPreviewProps) {
  const [src, setSrc] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let url: string | null = null
    let cancelled = false
    fetchQrBlob(questionnaireId, 'png')
      .then((blob) => {
        if (cancelled) return
        url = URL.createObjectURL(blob)
        setSrc(url)
      })
      .catch((e: unknown) => {
        if (!cancelled) setError(getErrorMessage(e, 'Could not load QR code.'))
      })
    return () => {
      cancelled = true
      if (url) URL.revokeObjectURL(url)
    }
  }, [questionnaireId])

  if (error) {
    return (
      <Alert.Root status="error">
        <Alert.Indicator />
        <Alert.Title>{error}</Alert.Title>
      </Alert.Root>
    )
  }
  if (!src) {
    return (
      <Center w={`${size}px`} h={`${size}px`}>
        <Spinner color="brand.500" />
      </Center>
    )
  }
  return (
    <Box bg="white" p={4} borderRadius="lg" borderWidth="1px" display="inline-block">
      <Image src={src} alt="QR code for the questionnaire" w={`${size}px`} h={`${size}px`} />
    </Box>
  )
}
