import { Alert, Button, Center, Flex, Grid, Heading, Spinner, Text } from '@chakra-ui/react'
import { Link as RouterLink } from 'react-router-dom'
import { QuestionnaireCard } from '../components/questionnaire/QuestionnaireCard'
import { PageWrapper } from '../components/layout/PageWrapper'
import { GlassCard } from '../components/ui/GlassCard'
import { GradientButton } from '../components/ui/GradientButton'
import { useQuestionnaires } from '../hooks/useQuestionnaires'

export default function QuestionnaireListPage() {
  const { items, loading, error, reload, toggleActive, remove } = useQuestionnaires()

  return (
    <PageWrapper>
      <Flex justify="space-between" align="center" mb={6} wrap="wrap" gap={3}>
        <Heading size="lg">My questionnaires</Heading>
        <GradientButton asChild>
          <RouterLink to="/questionnaires/new">New questionnaire</RouterLink>
        </GradientButton>
      </Flex>
      {loading && (
        <Center minH="30vh">
          <Spinner size="lg" color="brand.500" />
        </Center>
      )}
      {!loading && error && (
        <Alert.Root status="error">
          <Alert.Indicator />
          <Alert.Title>{error}</Alert.Title>
          <Button size="sm" ml="auto" onClick={() => void reload()}>
            Retry
          </Button>
        </Alert.Root>
      )}
      {!loading && !error && items.length === 0 && (
        <GlassCard textAlign="center">
          <Heading size="md" mb={2}>
            No questionnaires yet
          </Heading>
          <Text color="gray.600" mb={4}>
            Create your first questionnaire to start collecting customer feedback.
          </Text>
          <GradientButton asChild>
            <RouterLink to="/questionnaires/new">Create questionnaire</RouterLink>
          </GradientButton>
        </GlassCard>
      )}
      {!loading && !error && items.length > 0 && (
        <Grid templateColumns={{ base: '1fr', md: 'repeat(2, 1fr)', lg: 'repeat(3, 1fr)' }} gap={5}>
          {items.map((q) => (
            <QuestionnaireCard key={q.id} questionnaire={q} onToggle={toggleActive} onDelete={remove} />
          ))}
        </Grid>
      )}
    </PageWrapper>
  )
}
