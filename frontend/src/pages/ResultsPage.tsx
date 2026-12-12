import { Heading, HStack, SimpleGrid, Skeleton, Stack, Text } from '@chakra-ui/react'
import { useCallback, useMemo, useState } from 'react'
import { useParams, useSearchParams } from 'react-router-dom'
import { PageWrapper } from '../components/layout/PageWrapper'
import {
  CityBreakdown,
  CityGenderTable,
  ExportButton,
  FilterBar,
  GenderBreakdown,
  QuestionAverageBars,
  RatingDistributionChart,
  ReviewsList,
  SummaryCards,
} from '../components/results'
import { GlassCard } from '../components/ui'
import { useAggregates, useSubmissions } from '../hooks/useResults'
import { GENDER_OPTIONS, type Gender, type ResultsFilters } from '../types'

const PAGE_SIZE = 10
const KEYS = ['city', 'gender', 'min_rating', 'max_rating', 'date_from', 'date_to'] as const

function parseRating(raw: string | null): number | undefined {
  const n = Number(raw)
  return raw !== null && Number.isInteger(n) && n >= 1 && n <= 5 ? n : undefined
}

function parseFilters(p: URLSearchParams): ResultsFilters {
  const f: ResultsFilters = {}
  const city = p.get('city')
  if (city) f.city = city
  const gender = p.get('gender')
  if (gender && GENDER_OPTIONS.some((g) => g.value === gender)) f.gender = gender as Gender
  const min = parseRating(p.get('min_rating'))
  if (min !== undefined) f.min_rating = min
  const max = parseRating(p.get('max_rating'))
  if (max !== undefined) f.max_rating = max
  const from = p.get('date_from')
  if (from) f.date_from = from
  const to = p.get('date_to')
  if (to) f.date_to = to
  return f
}

export default function ResultsPage() {
  const { id = '' } = useParams<{ id: string }>()
  const [params, setParams] = useSearchParams()
  const [page, setPage] = useState(1)

  const paramString = params.toString()
  const filters = useMemo(() => parseFilters(new URLSearchParams(paramString)), [paramString])
  const filtersKey = JSON.stringify(filters)

  const agg = useAggregates(id, filters, filtersKey)
  const subs = useSubmissions(id, filters, filtersKey, page, PAGE_SIZE)

  const apply = useCallback(
    (next: ResultsFilters) => {
      const sp = new URLSearchParams()
      for (const k of KEYS) {
        const v = next[k]
        if (v !== undefined && v !== '') sp.set(k, String(v))
      }
      setPage(1)
      setParams(sp)
    },
    [setParams],
  )
  const reset = useCallback(() => {
    setPage(1)
    setParams(new URLSearchParams())
  }, [setParams])

  const hasFilters = Object.keys(filters).length > 0
  const empty = agg.data !== null && agg.data.summary.total_submissions === 0

  return (
    <PageWrapper>
      <Stack gap={6}>
        <HStack justify="space-between" wrap="wrap">
          <Heading size="lg">Results</Heading>
          <ExportButton id={id} filters={filters} />
        </HStack>

        <GlassCard>
          <FilterBar key={filtersKey} value={filters} onApply={apply} onReset={reset} />
        </GlassCard>

        {agg.error ? (
          <GlassCard>
            <Text color="red.600" role="alert">
              Could not load results: {agg.error}
            </Text>
          </GlassCard>
        ) : agg.loading && !agg.data ? (
          <Stack gap={4} aria-busy="true">
            <SimpleGrid columns={{ base: 1, sm: 2 }} gap={4}>
              <Skeleton h="100px" borderRadius="2xl" />
              <Skeleton h="100px" borderRadius="2xl" />
            </SimpleGrid>
            <Skeleton h="260px" borderRadius="2xl" />
            <Skeleton h="260px" borderRadius="2xl" />
          </Stack>
        ) : empty ? (
          <GlassCard>
            <Text textAlign="center" color="gray.600">
              {hasFilters ? 'No feedback matches these filters.' : 'No feedback yet - share your QR code'}
            </Text>
          </GlassCard>
        ) : agg.data ? (
          <Stack gap={6} opacity={agg.loading ? 0.6 : 1}>
            <SummaryCards summary={agg.data.summary} />
            <SimpleGrid columns={{ base: 1, lg: 2 }} gap={6}>
              <QuestionAverageBars questions={agg.data.summary.question_averages} />
              <RatingDistributionChart distribution={agg.data.summary.distribution} />
            </SimpleGrid>
            <CityBreakdown groups={agg.data.byCity} />
            <GenderBreakdown groups={agg.data.byGender} />
            <CityGenderTable cross={agg.data.cross} />
          </Stack>
        ) : null}

        {!empty && <ReviewsList data={subs.data} loading={subs.loading} error={subs.error} onPage={setPage} />}
      </Stack>
    </PageWrapper>
  )
}
