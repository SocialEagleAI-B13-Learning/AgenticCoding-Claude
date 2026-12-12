import { Box, Button, Container, Flex, HStack, Heading } from '@chakra-ui/react'
import { Link as RouterLink, Outlet, useNavigate } from 'react-router-dom'
import { useAuth } from '../../hooks/useAuth'

export function AppLayout() {
  const { logout } = useAuth()
  const navigate = useNavigate()
  const handleLogout = async (): Promise<void> => {
    await logout()
    navigate('/login', { replace: true })
  }

  return (
    <Box minH="100vh" bg="gray.50">
      <Flex
        as="nav"
        align="center"
        justify="space-between"
        px={{ base: 4, md: 8 }}
        py={3}
        bg="whiteAlpha.900"
        backdropFilter="blur(12px)"
        borderBottomWidth="1px"
        position="sticky"
        top={0}
        zIndex="sticky"
      >
        <RouterLink to="/questionnaires">
          <Heading size="md" color="brand.600">
            FeedbackQR
          </Heading>
        </RouterLink>
        <HStack gap={2}>
          <Button asChild variant="ghost" size="sm">
            <RouterLink to="/questionnaires">My questionnaires</RouterLink>
          </Button>
          <Button variant="outline" size="sm" onClick={() => void handleLogout()}>
            Log out
          </Button>
        </HStack>
      </Flex>
      <Container maxW="6xl" py={8}>
        <Outlet />
      </Container>
    </Box>
  )
}
