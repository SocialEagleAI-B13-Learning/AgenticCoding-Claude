import { Box, Heading, Stack, Text } from '@chakra-ui/react'
import { Cell, Legend, Pie, PieChart, ResponsiveContainer, Tooltip } from 'recharts'
import { CHART_COLORS } from '../../lib/chartColors'
import type { GroupStat } from '../../types'
import { genderLabel } from '../../lib/labels'
import { GlassCard } from '../ui'
import { GroupTable } from './GroupTable'

export function GenderBreakdown({ groups }: { groups: GroupStat[] }) {
  const data = groups.map((g) => ({ name: genderLabel(g.group), value: g.count }))
  return (
    <GlassCard>
      <Heading size="md" mb={4}>
        By gender
      </Heading>
      {groups.length === 0 ? (
        <Text color="gray.500">No data.</Text>
      ) : (
        <Stack gap={6}>
          <Box h="240px">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie data={data} dataKey="value" nameKey="name" innerRadius="55%" outerRadius="80%">
                  {data.map((d, i) => (
                    <Cell key={d.name} fill={CHART_COLORS.series[i % CHART_COLORS.series.length]} />
                  ))}
                </Pie>
                <Tooltip />
                <Legend />
              </PieChart>
            </ResponsiveContainer>
          </Box>
          <GroupTable groups={groups} label="Gender" formatGroup={genderLabel} />
        </Stack>
      )}
    </GlassCard>
  )
}
