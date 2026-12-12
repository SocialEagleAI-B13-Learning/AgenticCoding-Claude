import { Box, Heading, Stack, Text } from '@chakra-ui/react'
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { CHART_COLORS } from '../../lib/chartColors'
import type { GroupStat } from '../../types'
import { GlassCard } from '../ui'
import { GroupTable } from './GroupTable'

export function CityBreakdown({ groups }: { groups: GroupStat[] }) {
  const data = groups.map((g) => ({ name: g.group, average: g.overall_average ?? 0 }))
  return (
    <GlassCard>
      <Heading size="md" mb={1}>
        By city
      </Heading>
      <Text fontSize="xs" color="gray.500" mb={4}>
        Cities with fewer than 3 submissions are grouped as "Other".
      </Text>
      {groups.length === 0 ? (
        <Text color="gray.500">No data.</Text>
      ) : (
        <Stack gap={6}>
          <Box h="260px">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data}>
                <CartesianGrid strokeDasharray="3 3" stroke={CHART_COLORS.grid} />
                <XAxis dataKey="name" stroke={CHART_COLORS.axis} />
                <YAxis domain={[0, 5]} stroke={CHART_COLORS.axis} />
                <Tooltip />
                <Bar dataKey="average" fill={CHART_COLORS.secondary} radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </Box>
          <GroupTable groups={groups} label="City" />
        </Stack>
      )}
    </GlassCard>
  )
}
