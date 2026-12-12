import { Box, type BoxProps } from '@chakra-ui/react'
import type { MotionSafeProps } from '../../lib/motion'
import { motion } from 'framer-motion'
import type { ReactNode } from 'react'

const MotionBox = motion.create(Box)

interface PageWrapperProps extends MotionSafeProps<BoxProps> {
  children: ReactNode
}

export function PageWrapper({ children, ...rest }: PageWrapperProps) {
  return (
    <MotionBox
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -16 }}
      transition={{ duration: 0.3, ease: 'easeOut' }}
      {...rest}
    >
      {children}
    </MotionBox>
  )
}
