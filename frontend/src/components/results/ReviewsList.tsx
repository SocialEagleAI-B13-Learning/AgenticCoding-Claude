import { Box, Button, Heading, HStack, Skeleton, Stack, Text } from '@chakra-ui/react'
import type { Paginated, Submission } from '../../types'
import { GENDER_OPTIONS } from '../../types'
import { GlassCard } from '../ui'

interface ReviewsListProps {
  data: Paginated<Submission> | null
  loading: boolean
  error: string | null
  onPage: (page: number) => void
}

const genderLabel = (g: string): string => GENDER_OPTIONS.find((o) => o.value === g)?.label ?? g

function Stars({ value }: { value: number }) {
  const full = Math.round(value)
  return (
    <Text as="span" color="yellow.500" aria-label={`${value.toFixed(1)} out of 5`}>
      {'★'.repeat(full)}
      {'☆'.repeat(5 - full)}
    </Text>
  )
}

export function ReviewsList({ data, loading, error, onPage }: ReviewsListProps) {
  const pages = data ? Math.max(1, Math.ceil(data.total / data.page_size)) : 1
  const page = data?.page ?? 1
  return (
    <GlassCard>
      <Heading size="md" mb={4}>
        Reviews
      </Heading>
      {error ? (
        <Text color="red.600" role="alert">
          {error}
        </Text>
      ) : loading && !data ? (
        <Stack>
          <Skeleton h="70px" />
          <Skeleton h="70px" />
        </Stack>
      ) : data && data.items.length === 0 ? (
        <Text color="gray.500">No reviews match these filters.</Text>
      ) : (
        <Stack gap={3}>
          {data?.items.map((s) => (
            <Box key={s.id} borderWidth="1px" borderRadius="xl" p={3}>
              <HStack justify="space-between" wrap="wrap" gap={2}>
                <HStack>
                  <Stars value={s.average_rating} />
                  <Text fontWeight="bold">{s.average_rating.toFixed(2)}</Text>
                </HStack>
                <Text fontSize="xs" color="gray.500">
                  {new Date(s.submitted_at).toLocaleDateString()}
                </Text>
              </HStack>
              <Text fontSize="sm" color="gray.600">
                {s.city} · {genderLabel(s.gender)}
              </Text>
              {s.review_text ? <Text mt={1}>{s.review_text}</Text> : null}
            </Box>
          ))}
          <HStack justify="space-between">
            <Button size="sm" variant="outline" disabled={page <= 1 || loading} onClick={() => onPage(page - 1)}>
              Previous
            </Button>
            <Text fontSize="sm">
              Page {page} of {pages}
            </Text>
            <Button size="sm" variant="outline" disabled={page >= pages || loading} onClick={() => onPage(page + 1)}>
              Next
            </Button>
          </HStack>
        </Stack>
      )}
    </GlassCard>
  )
}
