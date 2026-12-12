import { Button, type ButtonProps } from '@chakra-ui/react'
import type { MotionSafeProps } from '../../lib/motion'
import { motion } from 'framer-motion'

const MotionButton = motion.create(Button)

export type GradientButtonProps = MotionSafeProps<ButtonProps>

export function GradientButton({ children, ...rest }: GradientButtonProps) {
  return (
    <MotionButton
      bgGradient="to-r"
      gradientFrom="brand.500"
      gradientTo="purple.500"
      color="white"
      borderRadius="xl"
      px={6}
      _hover={{ opacity: 0.92 }}
      whileHover={{ scale: 1.03 }}
      whileTap={{ scale: 0.97 }}
      {...rest}
    >
      {children}
    </MotionButton>
  )
}
