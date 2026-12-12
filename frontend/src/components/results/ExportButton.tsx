import { Button, Text } from '@chakra-ui/react'
import { useState } from 'react'
import { exportCsv } from '../../services/resultsService'
import type { ResultsFilters } from '../../types'

export function ExportButton({ id, filters }: { id: string; filters: ResultsFilters }) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const download = async () => {
    setBusy(true)
    setError(null)
    try {
      const blob = await exportCsv(id, filters)
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = `questionnaire-${id}-submissions.csv`
      document.body.appendChild(a)
      a.click()
      a.remove()
      URL.revokeObjectURL(url)
    } catch {
      setError('Export failed. Please try again.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      <Button variant="outline" borderRadius="xl" loading={busy} onClick={download}>
        Export CSV
      </Button>
      {error ? (
        <Text color="red.600" fontSize="sm" role="alert">
          {error}
        </Text>
      ) : null}
    </>
  )
}
