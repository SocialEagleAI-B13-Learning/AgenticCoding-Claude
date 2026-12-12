import { Box, Table, Text } from '@chakra-ui/react'
import type { GroupStat } from '../../types'

interface GroupTableProps {
  groups: GroupStat[]
  label: string
  formatGroup?: (key: string) => string
}

export function GroupTable({ groups, label, formatGroup }: GroupTableProps) {
  const questions = groups[0]?.question_averages ?? []
  return (
    <Box overflowX="auto">
      <Table.Root size="sm">
        <Table.Header>
          <Table.Row>
            <Table.ColumnHeader>{label}</Table.ColumnHeader>
            <Table.ColumnHeader textAlign="end">Count</Table.ColumnHeader>
            <Table.ColumnHeader textAlign="end">Avg</Table.ColumnHeader>
            {questions.map((q, i) => (
              <Table.ColumnHeader key={q.question_id} textAlign="end" title={q.text}>
                Q{i + 1}
              </Table.ColumnHeader>
            ))}
          </Table.Row>
        </Table.Header>
        <Table.Body>
          {groups.map((g) => (
            <Table.Row key={g.group}>
              <Table.Cell>
                <Text fontWeight="medium">{formatGroup ? formatGroup(g.group) : g.group}</Text>
              </Table.Cell>
              <Table.Cell textAlign="end">{g.count}</Table.Cell>
              <Table.Cell textAlign="end">{g.overall_average?.toFixed(2) ?? '-'}</Table.Cell>
              {g.question_averages.map((q) => (
                <Table.Cell key={q.question_id} textAlign="end">
                  {q.average.toFixed(2)}
                </Table.Cell>
              ))}
            </Table.Row>
          ))}
        </Table.Body>
      </Table.Root>
    </Box>
  )
}
