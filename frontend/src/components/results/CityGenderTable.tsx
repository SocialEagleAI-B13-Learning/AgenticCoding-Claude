import { Box, Heading, Table, Text } from '@chakra-ui/react'
import { genderLabel } from '../../lib/labels'
import type { CrossResults } from '../../types'
import { GlassCard } from '../ui'

/** Maps an average (1-5) to a brand shade token. */
function shade(avg: number): string {
  if (avg >= 4.5) return 'brand.600'
  if (avg >= 3.5) return 'brand.400'
  if (avg >= 2.5) return 'brand.200'
  if (avg >= 1.5) return 'brand.100'
  return 'brand.50'
}

export function CityGenderTable({ cross }: { cross: CrossResults }) {
  const lookup = new Map(cross.cells.map((c) => [`${c.city}|${c.gender}`, c]))
  return (
    <GlassCard>
      <Heading size="md" mb={4}>
        City x Gender
      </Heading>
      {cross.cities.length === 0 ? (
        <Text color="gray.500">No data.</Text>
      ) : (
        <Box overflowX="auto">
          <Table.Root size="sm" aria-label="City by gender averages">
            <Table.Header>
              <Table.Row>
                <Table.ColumnHeader>City</Table.ColumnHeader>
                {cross.genders.map((g) => (
                  <Table.ColumnHeader key={g} textAlign="center">
                    {genderLabel(g)}
                  </Table.ColumnHeader>
                ))}
              </Table.Row>
            </Table.Header>
            <Table.Body>
              {cross.cities.map((city) => (
                <Table.Row key={city}>
                  <Table.Cell fontWeight="medium">{city}</Table.Cell>
                  {cross.genders.map((g) => {
                    const cell = lookup.get(`${city}|${g}`)
                    const avg = cell?.average ?? null
                    return (
                      <Table.Cell
                        key={g}
                        textAlign="center"
                        bg={avg === null ? undefined : shade(avg)}
                        color={avg !== null && avg >= 4.5 ? 'white' : undefined}
                      >
                        {avg === null ? '-' : `${avg.toFixed(2)} (${cell?.count ?? 0})`}
                      </Table.Cell>
                    )
                  })}
                </Table.Row>
              ))}
            </Table.Body>
          </Table.Root>
        </Box>
      )}
    </GlassCard>
  )
}
