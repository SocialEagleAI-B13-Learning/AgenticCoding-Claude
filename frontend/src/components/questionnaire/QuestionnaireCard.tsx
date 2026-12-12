import { Badge, Button, HStack, Heading, Stack, Text } from '@chakra-ui/react'
import { useState } from 'react'
import { Link as RouterLink } from 'react-router-dom'
import type { Questionnaire } from '../../types'
import { GlassCard } from '../ui/GlassCard'
import { ActiveToggle } from './ActiveToggle'

interface QuestionnaireCardProps {
  questionnaire: Questionnaire
  onToggle: (id: number, isActive: boolean) => Promise<void>
  onDelete: (id: number) => Promise<void>
}

export function QuestionnaireCard({ questionnaire, onToggle, onDelete }: QuestionnaireCardProps) {
  const [confirming, setConfirming] = useState<boolean>(false)
  const [deleting, setDeleting] = useState<boolean>(false)
  const [deleteError, setDeleteError] = useState<string | null>(null)
  const { id, title, is_active, submission_count } = questionnaire

  const handleDelete = async (): Promise<void> => {
    setDeleting(true)
    setDeleteError(null)
    try {
      await onDelete(id)
    } catch {
      setDeleteError('Could not delete. Please try again.')
      setDeleting(false)
    }
  }

  return (
    <GlassCard>
      <Stack gap={3}>
        <HStack justify="space-between" align="start">
          <Heading size="md">{title}</Heading>
          <Badge colorPalette={is_active ? 'green' : 'gray'}>
            {submission_count ?? 0} responses
          </Badge>
        </HStack>
        <ActiveToggle isActive={is_active} onChange={(next) => onToggle(id, next)} />
        <HStack wrap="wrap" gap={2}>
          <Button asChild size="sm" colorPalette="brand">
            <RouterLink to={`/questionnaires/${id}/share`}>Share</RouterLink>
          </Button>
          <Button asChild size="sm" variant="outline">
            <RouterLink to={`/questionnaires/${id}/results`}>Results</RouterLink>
          </Button>
          <Button asChild size="sm" variant="outline">
            <RouterLink to={`/questionnaires/${id}/edit`}>Edit</RouterLink>
          </Button>
          {!confirming && (
            <Button size="sm" variant="ghost" colorPalette="red" onClick={() => setConfirming(true)}>
              Delete
            </Button>
          )}
        </HStack>
        {confirming && (
          <Stack gap={2} role="alertdialog" aria-label="Confirm delete">
            <Text fontSize="sm" color="red.600">
              Delete this questionnaire and all its responses? This cannot be undone.
            </Text>
            <HStack gap={2}>
              <Button
                size="sm"
                colorPalette="red"
                loading={deleting}
                onClick={() => void handleDelete()}
              >
                Confirm delete
              </Button>
              <Button size="sm" variant="outline" disabled={deleting} onClick={() => setConfirming(false)}>
                Cancel
              </Button>
            </HStack>
            {deleteError && (
              <Text fontSize="sm" color="red.600">
                {deleteError}
              </Text>
            )}
          </Stack>
        )}
      </Stack>
    </GlassCard>
  )
}
