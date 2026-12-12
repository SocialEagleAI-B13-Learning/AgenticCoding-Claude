import { Heading, Text } from '@chakra-ui/react'
import { GlassCard } from '../components/ui/GlassCard'
import { PageWrapper } from '../components/layout/PageWrapper'

export default function ThanksPage() {
  return (
    <PageWrapper>
      <GlassCard textAlign="center">
        <Heading size="lg" mb={2}>
          Thank you!
        </Heading>
        <Text color="gray.600">Your feedback has been received. We really appreciate your time.</Text>
      </GlassCard>
    </PageWrapper>
  )
}
