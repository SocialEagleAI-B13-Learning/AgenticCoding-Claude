import { Box, type BoxProps } from '@chakra-ui/react'
import type { MotionSafeProps } from '../../lib/motion'
import { motion } from 'framer-motion'
import type { ReactNode } from 'react'

const MotionBox = motion.create(Box)

interface GlassCardProps extends MotionSafeProps<BoxProps> {
  children: ReactNode
}

export function GlassCard({ children, ...rest }: GlassCardProps) {
  return (
    <MotionBox
      bg="whiteAlpha.800"
      backdropFilter="blur(12px)"
      borderWidth="1px"
      borderColor="whiteAlpha.600"
      borderRadius="2xl"
      boxShadow="lg"
      p={6}
      whileHover={{ y: -4, boxShadow: '0 20px 40px rgba(79, 70, 229, 0.15)' }}
      transition={{ type: 'spring', stiffness: 300, damping: 20 }}
      {...rest}
    >
      {children}
    </MotionBox>
  )
}
