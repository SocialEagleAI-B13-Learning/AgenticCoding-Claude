import { Heading, Text } from '@chakra-ui/react'
import { Navigate } from 'react-router-dom'
import { RegisterForm } from '../components/auth/RegisterForm'
import { PageWrapper } from '../components/layout/PageWrapper'
import { GlassCard } from '../components/ui/GlassCard'
import { useAuth } from '../hooks/useAuth'

export default function RegisterPage() {
  const { isAuthenticated } = useAuth()
  if (isAuthenticated) return <Navigate to="/questionnaires/new" replace />
  return (
    <PageWrapper>
      <GlassCard>
        <Heading size="lg" mb={1}>
          Create your account
        </Heading>
        <Text color="gray.600" mb={6}>
          Start collecting customer feedback in minutes.
        </Text>
        <RegisterForm />
      </GlassCard>
    </PageWrapper>
  )
}
