import { Heading, Text } from '@chakra-ui/react'
import { Navigate } from 'react-router-dom'
import { LoginForm } from '../components/auth/LoginForm'
import { PageWrapper } from '../components/layout/PageWrapper'
import { GlassCard } from '../components/ui/GlassCard'
import { useAuth } from '../hooks/useAuth'

export default function LoginPage() {
  const { isAuthenticated } = useAuth()
  if (isAuthenticated) return <Navigate to="/questionnaires" replace />
  return (
    <PageWrapper>
      <GlassCard>
        <Heading size="lg" mb={1}>
          Welcome back
        </Heading>
        <Text color="gray.600" mb={6}>
          Log in to manage your feedback surveys.
        </Text>
        <LoginForm />
      </GlassCard>
    </PageWrapper>
  )
}
