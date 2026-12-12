import { Box, chakra, Heading, Stack, Text } from '@chakra-ui/react'
import { useState, type FormEvent } from 'react'
import type { Gender, PublicQuestion, SubmissionCreate } from '../../types'
import { GradientButton } from '../ui/GradientButton'
import { CityInput } from './CityInput'
import { GenderSelect } from './GenderSelect'
import { ReviewTextarea } from './ReviewTextarea'
import { StarRating } from './StarRating'

interface SurveyFormProps {
  questions: PublicQuestion[]
  submitting: boolean
  errorMessage?: string | null
  onSubmit: (payload: SubmissionCreate) => void
}

export function SurveyForm({ questions, submitting, errorMessage, onSubmit }: SurveyFormProps) {
  const [city, setCity] = useState('')
  const [gender, setGender] = useState<Gender | null>(null)
  const [ratings, setRatings] = useState<Record<number, number>>({})
  const [review, setReview] = useState('')
  const [touched, setTouched] = useState(false)

  const sorted = [...questions].sort((a, b) => a.position - b.position)
  const trimmedCity = city.trim()
  const cityError = trimmedCity.length === 0 ? 'Please tell us your city.' : undefined
  const genderError = gender === null ? 'Please choose an option.' : undefined
  const allRated = sorted.every((q) => (ratings[q.id] ?? 0) >= 1)
  const valid = !cityError && !genderError && allRated

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault()
    setTouched(true)
    if (!valid || submitting || gender === null) return
    const trimmedReview = review.trim()
    onSubmit({
      city: trimmedCity,
      gender,
      ratings: sorted.map((q) => ({ question_id: q.id, value: ratings[q.id] })),
      review_text: trimmedReview.length > 0 ? trimmedReview : null,
    })
  }

  return (
    <chakra.form onSubmit={handleSubmit} noValidate aria-label="Survey form">
      <Stack gap={6}>
        <CityInput value={city} onChange={setCity} error={touched ? cityError : undefined} />
        <GenderSelect value={gender} onChange={setGender} error={touched ? genderError : undefined} />
        <Stack gap={4}>
          {sorted.map((q) => (
            <Box key={q.id}>
              <Heading as="h3" size="sm" mb={2}>
                {q.text}
              </Heading>
              <StarRating
                label={q.text}
                value={ratings[q.id] ?? 0}
                onChange={(v) => setRatings((prev) => ({ ...prev, [q.id]: v }))}
              />
              {touched && (ratings[q.id] ?? 0) < 1 && (
                <Text role="alert" color="red.600" fontSize="sm" mt={1}>
                  Please rate this question.
                </Text>
              )}
            </Box>
          ))}
        </Stack>
        <ReviewTextarea value={review} onChange={setReview} />
        {errorMessage && (
          <Text role="alert" color="red.600" fontSize="sm">
            {errorMessage}
          </Text>
        )}
        <GradientButton
          type="submit"
          size="lg"
          minH="52px"
          disabled={!valid || submitting}
          loading={submitting}
        >
          Submit
        </GradientButton>
      </Stack>
    </chakra.form>
  )
}
