import { Heading } from '@chakra-ui/react'
import { useNavigate } from 'react-router-dom'
import { PageWrapper } from '../components/layout/PageWrapper'
import { QuestionnaireForm } from '../components/questionnaire/QuestionnaireForm'
import { GlassCard } from '../components/ui/GlassCard'
import { createQuestionnaire, getErrorMessage } from '../services/questionnaireService'
import type { QuestionnaireCreate } from '../types'

export default function QuestionnaireCreatePage() {
  const navigate = useNavigate()

  const handleSubmit = async (payload: QuestionnaireCreate): Promise<void> => {
    try {
      const created = await createQuestionnaire(payload)
      navigate(`/questionnaires/${created.id}/share`)
    } catch (e: unknown) {
      throw new Error(getErrorMessage(e, 'Could not create questionnaire.'))
    }
  }

  return (
    <PageWrapper maxW="3xl" mx="auto">
      <GlassCard>
        <Heading size="lg" mb={5}>
          New questionnaire
        </Heading>
        <QuestionnaireForm submitLabel="Create questionnaire" onSubmit={handleSubmit} />
      </GlassCard>
    </PageWrapper>
  )
}
