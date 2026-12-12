import { Alert, Center, Heading, Spinner } from '@chakra-ui/react'
import { useNavigate, useParams } from 'react-router-dom'
import { PageWrapper } from '../components/layout/PageWrapper'
import { QuestionnaireForm } from '../components/questionnaire/QuestionnaireForm'
import { GlassCard } from '../components/ui/GlassCard'
import { useQuestionnaire } from '../hooks/useQuestionnaires'
import { getErrorMessage, updateQuestionnaire } from '../services/questionnaireService'
import type { QuestionnaireCreate } from '../types'

export default function QuestionnaireEditPage() {
  const { id } = useParams<{ id: string }>()
  const numericId = id !== undefined && Number.isInteger(Number(id)) ? Number(id) : null
  const navigate = useNavigate()
  const { questionnaire, loading, error } = useQuestionnaire(numericId)

  const handleSubmit = async (payload: QuestionnaireCreate): Promise<void> => {
    if (numericId === null) return
    try {
      await updateQuestionnaire(numericId, payload)
      navigate('/questionnaires')
    } catch (e: unknown) {
      throw new Error(getErrorMessage(e, 'Could not save changes.'))
    }
  }

  return (
    <PageWrapper maxW="3xl" mx="auto">
      {loading && (
        <Center minH="30vh">
          <Spinner size="lg" color="brand.500" />
        </Center>
      )}
      {!loading && error && (
        <Alert.Root status="error">
          <Alert.Indicator />
          <Alert.Title>{error}</Alert.Title>
        </Alert.Root>
      )}
      {questionnaire && (
        <GlassCard>
          <Heading size="lg" mb={5}>
            Edit questionnaire
          </Heading>
          <QuestionnaireForm
            initialTitle={questionnaire.title}
            initialDescription={questionnaire.description ?? ''}
            initialQuestions={[...questionnaire.questions]
              .sort((a, b) => a.position - b.position)
              .map((q) => q.text)}
            submitLabel="Save changes"
            onSubmit={handleSubmit}
          />
        </GlassCard>
      )}
    </PageWrapper>
  )
}
