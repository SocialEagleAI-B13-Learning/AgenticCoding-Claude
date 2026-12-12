import { Alert, Box, Button, Center, Code, Heading, HStack, Spinner, Stack, Text } from '@chakra-ui/react'
import { Link as RouterLink, useParams } from 'react-router-dom'
import { PageWrapper } from '../components/layout/PageWrapper'
import { CopyLinkButton } from '../components/questionnaire/CopyLinkButton'
import { DownloadButtons } from '../components/questionnaire/DownloadButtons'
import { QRPreview } from '../components/questionnaire/QRPreview'
import { GlassCard } from '../components/ui/GlassCard'
import { useQuestionnaire } from '../hooks/useQuestionnaires'
import { buildShareLink } from '../services/questionnaireService'

export default function SharePage() {
  const { id } = useParams<{ id: string }>()
  const numericId = id !== undefined && Number.isInteger(Number(id)) ? Number(id) : null
  const { questionnaire, loading, error } = useQuestionnaire(numericId)

  if (loading) {
    return (
      <Center minH="40vh">
        <Spinner size="lg" color="brand.500" />
      </Center>
    )
  }
  if (error || !questionnaire) {
    return (
      <PageWrapper>
        <Alert.Root status="error">
          <Alert.Indicator />
          <Alert.Title>{error ?? 'Questionnaire not found.'}</Alert.Title>
        </Alert.Root>
      </PageWrapper>
    )
  }

  const link = buildShareLink(questionnaire.slug)

  return (
    <PageWrapper>
      {/* Screen view */}
      <Box _print={{ display: 'none' }} maxW="2xl" mx="auto">
        <GlassCard>
          <Stack gap={5} align="center" textAlign="center">
            <Heading size="lg">Share: {questionnaire.title}</Heading>
            {!questionnaire.is_active && (
              <Alert.Root status="warning">
                <Alert.Indicator />
                <Alert.Title>
                  This questionnaire is paused. Customers will see an unavailable page.
                </Alert.Title>
              </Alert.Root>
            )}
            <QRPreview questionnaireId={questionnaire.id} />
            <Code wordBreak="break-all">{link}</Code>
            <HStack wrap="wrap" justify="center" gap={2}>
              <CopyLinkButton link={link} />
              <Button variant="outline" onClick={() => window.print()}>
                Print
              </Button>
            </HStack>
            <DownloadButtons questionnaireId={questionnaire.id} slug={questionnaire.slug} />
            <Button asChild variant="ghost" size="sm">
              <RouterLink to="/questionnaires">Back to questionnaires</RouterLink>
            </Button>
          </Stack>
        </GlassCard>
      </Box>

      {/* Print-only view */}
      <Box display="none" _print={{ display: 'block' }} textAlign="center" pt={10}>
        <Heading size="2xl" mb={4}>
          {questionnaire.title}
        </Heading>
        <Text fontSize="xl" mb={6}>
          Scan to share your feedback
        </Text>
        <QRPreview questionnaireId={questionnaire.id} size={400} />
        <Text mt={6} fontSize="md">
          {link}
        </Text>
      </Box>
    </PageWrapper>
  )
}
