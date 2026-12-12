import { Box, Button, Field, HStack, Input, NativeSelect, SimpleGrid } from '@chakra-ui/react'
import { useState, type FormEvent } from 'react'
import { GENDER_OPTIONS, type Gender, type ResultsFilters } from '../../types'
import { GradientButton } from '../ui'

interface FilterBarProps {
  value: ResultsFilters
  onApply: (filters: ResultsFilters) => void
  onReset: () => void
}

const RATINGS = [1, 2, 3, 4, 5]

interface RatingSelectProps {
  label: string
  value: number | undefined
  onChange: (v: number | undefined) => void
}

function RatingSelect({ label, value, onChange }: RatingSelectProps) {
  return (
    <Field.Root>
      <Field.Label>{label}</Field.Label>
      <NativeSelect.Root>
        <NativeSelect.Field
          aria-label={label}
          value={value ?? ''}
          onChange={(e) => onChange(e.target.value === '' ? undefined : Number(e.target.value))}
        >
          <option value="">Any</option>
          {RATINGS.map((r) => (
            <option key={r} value={r}>
              {r}
            </option>
          ))}
        </NativeSelect.Field>
        <NativeSelect.Indicator />
      </NativeSelect.Root>
    </Field.Root>
  )
}

export function FilterBar({ value, onApply, onReset }: FilterBarProps) {
  const [draft, setDraft] = useState<ResultsFilters>(value)
  const patch = (p: Partial<ResultsFilters>) => setDraft((d) => ({ ...d, ...p }))

  const submit = (e: FormEvent) => {
    e.preventDefault()
    onApply({ ...draft, city: draft.city?.trim() || undefined })
  }
  const reset = () => {
    setDraft({})
    onReset()
  }

  return (
    <Box as="form" onSubmit={submit} aria-label="Filters">
      <SimpleGrid columns={{ base: 1, sm: 2, lg: 4, xl: 7 }} gap={3} alignItems="end">
        <Field.Root>
          <Field.Label>City</Field.Label>
          <Input
            placeholder="Any city"
            value={draft.city ?? ''}
            onChange={(e) => patch({ city: e.target.value || undefined })}
          />
        </Field.Root>
        <Field.Root>
          <Field.Label>Gender</Field.Label>
          <NativeSelect.Root>
            <NativeSelect.Field
              aria-label="Gender"
              value={draft.gender ?? ''}
              onChange={(e) => patch({ gender: (e.target.value || undefined) as Gender | undefined })}
            >
              <option value="">Any</option>
              {GENDER_OPTIONS.map((g) => (
                <option key={g.value} value={g.value}>
                  {g.label}
                </option>
              ))}
            </NativeSelect.Field>
            <NativeSelect.Indicator />
          </NativeSelect.Root>
        </Field.Root>
        <RatingSelect label="Min rating" value={draft.min_rating} onChange={(v) => patch({ min_rating: v })} />
        <RatingSelect label="Max rating" value={draft.max_rating} onChange={(v) => patch({ max_rating: v })} />
        <Field.Root>
          <Field.Label>From</Field.Label>
          <Input
            type="date"
            aria-label="From date"
            value={draft.date_from ?? ''}
            onChange={(e) => patch({ date_from: e.target.value || undefined })}
          />
        </Field.Root>
        <Field.Root>
          <Field.Label>To</Field.Label>
          <Input
            type="date"
            aria-label="To date"
            value={draft.date_to ?? ''}
            onChange={(e) => patch({ date_to: e.target.value || undefined })}
          />
        </Field.Root>
        <HStack gap={2}>
          <GradientButton type="submit">Apply</GradientButton>
          <Button type="button" variant="outline" borderRadius="xl" onClick={reset}>
            Reset
          </Button>
        </HStack>
      </SimpleGrid>
    </Box>
  )
}
