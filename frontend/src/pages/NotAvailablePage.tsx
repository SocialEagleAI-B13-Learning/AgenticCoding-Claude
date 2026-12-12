import { Heading, Text } from '@chakra-ui/react'
import { GlassCard } from '../components/ui/GlassCard'
import { PageWrapper } from '../components/layout/PageWrapper'

export default function NotAvailablePage() {
  return (
    <PageWrapper>
      <GlassCard textAlign="center">
        <Text fontSize="sm" color="gray.500" mb={1}>
          Not available
        </Text>
        <Heading size="lg" mb={2}>
          This survey isn't available
        </Heading>
        <Text color="gray.600">
          The link may have changed or the survey may be closed. Please check with the business that
          shared it.
        </Text>
      </GlassCard>
    </PageWrapper>
  )
}
