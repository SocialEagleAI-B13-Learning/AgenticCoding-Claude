import { Box, Heading, HStack, Progress, Stack, Text } from '@chakra-ui/react'
import type { QuestionAverage } from '../../types'
import { GlassCard } from '../ui'

export function QuestionAverageBars({ questions }: { questions: QuestionAverage[] }) {
  const sorted = [...questions].sort((a, b) => a.position - b.position)
  return (
    <GlassCard>
      <Heading size="md" mb={4}>
        Average per question
      </Heading>
      <Stack gap={4}>
        {sorted.map((q) => (
          <Box key={q.question_id}>
            <HStack justify="space-between" mb={1} gap={3} align="start">
              <Text fontSize="sm">{q.text}</Text>
              <Text fontWeight="bold" fontSize="sm">
                {q.average.toFixed(2)}
              </Text>
            </HStack>
            <Progress.Root value={(q.average / 5) * 100} colorPalette="brand" size="md" aria-label={q.text}>
              <Progress.Track borderRadius="full">
                <Progress.Range />
              </Progress.Track>
            </Progress.Root>
          </Box>
        ))}
      </Stack>
    </GlassCard>
  )
}
