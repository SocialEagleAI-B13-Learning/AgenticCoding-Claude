import { SimpleGrid, Stat } from '@chakra-ui/react'
import type { ResultsSummary } from '../../types'
import { GlassCard } from '../ui'

export function SummaryCards({ summary }: { summary: ResultsSummary }) {
  return (
    <SimpleGrid columns={{ base: 1, sm: 2 }} gap={4}>
      <GlassCard>
        <Stat.Root>
          <Stat.Label>Total submissions</Stat.Label>
          <Stat.ValueText fontSize="3xl">{summary.total_submissions}</Stat.ValueText>
        </Stat.Root>
      </GlassCard>
      <GlassCard>
        <Stat.Root>
          <Stat.Label>Overall average</Stat.Label>
          <Stat.ValueText fontSize="3xl">
            {summary.overall_average === null ? '-' : `${summary.overall_average.toFixed(2)} / 5`}
          </Stat.ValueText>
        </Stat.Root>
      </GlassCard>
    </SimpleGrid>
  )
}
