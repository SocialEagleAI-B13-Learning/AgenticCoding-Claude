import { Box, Heading } from '@chakra-ui/react'
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { CHART_COLORS } from '../../lib/chartColors'
import type { RatingDistributionBucket } from '../../types'
import { GlassCard } from '../ui'

export function RatingDistributionChart({ distribution }: { distribution: RatingDistributionBucket[] }) {
  const data = [1, 2, 3, 4, 5].map((r) => ({
    rating: `${r}`,
    count: distribution.find((d) => d.rating === r)?.count ?? 0,
  }))
  return (
    <GlassCard>
      <Heading size="md" mb={4}>
        Rating distribution
      </Heading>
      <Box h="260px">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data}>
            <CartesianGrid strokeDasharray="3 3" stroke={CHART_COLORS.grid} />
            <XAxis dataKey="rating" stroke={CHART_COLORS.axis} />
            <YAxis allowDecimals={false} stroke={CHART_COLORS.axis} />
            <Tooltip />
            <Bar dataKey="count" fill={CHART_COLORS.primary} radius={[6, 6, 0, 0]} />
          </BarChart>
        </ResponsiveContainer>
      </Box>
    </GlassCard>
  )
}
