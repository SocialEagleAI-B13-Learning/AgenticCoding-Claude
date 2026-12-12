import { GENDER_OPTIONS } from '../types'

/** Human-readable label for a gender key as returned by the results API. */
export function genderLabel(key: string): string {
  if (key === 'other_group') return 'Other (small groups)'
  const match = GENDER_OPTIONS.find((g) => g.value === key)
  return match ? match.label : key
}
