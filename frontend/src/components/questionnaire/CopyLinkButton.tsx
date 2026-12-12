import { Button } from '@chakra-ui/react'
import { useEffect, useState } from 'react'

interface CopyLinkButtonProps {
  link: string
}

export function CopyLinkButton({ link }: CopyLinkButtonProps) {
  const [status, setStatus] = useState<'idle' | 'copied' | 'failed'>('idle')

  useEffect(() => {
    if (status === 'idle') return
    const t = window.setTimeout(() => setStatus('idle'), 2500)
    return () => window.clearTimeout(t)
  }, [status])

  const copy = async (): Promise<void> => {
    try {
      await navigator.clipboard.writeText(link)
      setStatus('copied')
    } catch {
      setStatus('failed')
    }
  }

  return (
    <Button
      variant="outline"
      colorPalette={status === 'copied' ? 'green' : status === 'failed' ? 'red' : undefined}
      aria-live="polite"
      onClick={() => void copy()}
    >
      {status === 'copied' ? 'Link copied!' : status === 'failed' ? 'Copy failed' : 'Copy link'}
    </Button>
  )
}
