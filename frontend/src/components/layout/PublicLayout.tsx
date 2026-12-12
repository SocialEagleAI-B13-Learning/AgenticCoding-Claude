import { Box, Container } from '@chakra-ui/react'
import { Outlet } from 'react-router-dom'

export function PublicLayout() {
  return (
    <Box minH="100vh" bgGradient="to-br" gradientFrom="brand.50" gradientTo="purple.50">
      <Container maxW="lg" py={{ base: 6, md: 12 }} px={4}>
        <Outlet />
      </Container>
    </Box>
  )
}
