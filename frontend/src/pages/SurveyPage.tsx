import { Center, Heading, Spinner, Text } from '@chakra-ui/react'
import { useEffect, useRef, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { PageWrapper } from '../components/layout/PageWrapper'
import { SurveyForm } from '../components/survey/SurveyForm'
import { GlassCard } from '../components/ui/GlassCard'
import { getPublicQuestionnaire, submitSurvey, SubmitError } from '../services/publicService'
import type { PublicQuestionnaire, SubmissionCreate } from '../types'
import NotAvailablePage from './NotAvailablePage'

const submittedKey = (slug: string): string => `survey_submitted_${slug}`

const ERROR_TEXT: Record<SubmitError['kind'], string> = {
  rate_limited: 'Too many submissions. Please try again in a minute.',
  invalid: 'Some answers look invalid. Please check the form and try again.',
  not_found: 'This survey is no longer available.',
  unknown: 'Something went wrong. Please try again.',
}

export default function SurveyPage() {
  const { slug = '' } = useParams<{ slug: string }>()
  const navigate = useNavigate()
  const [survey, setSurvey] = useState<PublicQuestionnaire | null>(null)
  const [status, setStatus] = useState<'loading' | 'ready' | 'unavailable'>('loading')
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const inFlight = useRef(false)
  const [alreadySubmitted] = useState<boolean>(() => {
    try {
      return localStorage.getItem(submittedKey(slug)) === '1'
    } catch {
      return false
    }
  })

  useEffect(() => {
    let cancelled = false
    getPublicQuestionnaire(slug)
      .then((data) => {
        if (cancelled) return
        setSurvey(data)
        setStatus(data ? 'ready' : 'unavailable')
      })
      .catch(() => {
        if (!cancelled) setStatus('unavailable')
      })
    return () => {
      cancelled = true
    }
  }, [slug])

  const handleSubmit = async (payload: SubmissionCreate) => {
    if (inFlight.current) return
    inFlight.current = true
    setSubmitting(true)
    setError(null)
    try {
      await submitSurvey(slug, payload)
      try {
        localStorage.setItem(submittedKey(slug), '1')
      } catch {
        // storage unavailable; ignore
      }
      navigate(`/s/${encodeURIComponent(slug)}/thanks`)
    } catch (err) {
      setError(ERROR_TEXT[err instanceof SubmitError ? err.kind : 'unknown'])
      inFlight.current = false
      setSubmitting(false)
    }
  }

  if (status === 'loading') {
    return (
      <Center minH="40vh">
        <Spinner size="xl" color="brand.500" />
      </Center>
    )
  }
  if (status === 'unavailable' || !survey) return <NotAvailablePage />

  return (
    <PageWrapper>
      <GlassCard>
        <Heading size="xl" mb={2}>
          {survey.title}
        </Heading>
        {survey.description && (
          <Text color="gray.600" mb={4}>
            {survey.description}
          </Text>
        )}
        {alreadySubmitted && (
          <Text color="brand.600" fontSize="sm" mb={4}>
            Thanks again! It looks like you've already shared feedback, but you're welcome to send
            more.
          </Text>
        )}
        <SurveyForm
          questions={survey.questions}
          submitting={submitting}
          errorMessage={error}
          onSubmit={(p) => void handleSubmit(p)}
        />
      </GlassCard>
    </PageWrapper>
  )
}
