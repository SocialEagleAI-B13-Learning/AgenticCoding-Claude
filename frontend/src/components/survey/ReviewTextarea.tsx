import { Box, chakra, Text, Textarea } from '@chakra-ui/react'

export const REVIEW_MAX = 1000

interface ReviewTextareaProps {
  value: string
  onChange: (value: string) => void
}

export function ReviewTextarea({ value, onChange }: ReviewTextareaProps) {
  return (
    <Box>
      <chakra.label htmlFor="survey-review" fontWeight="semibold" display="block" mb={2}>
        Anything else you'd like to share? (optional)
      </chakra.label>
      <Textarea
        id="survey-review"
        value={value}
        rows={4}
        maxLength={REVIEW_MAX}
        size="lg"
        onChange={(e) => onChange(e.target.value)}
      />
      <Text fontSize="sm" color="gray.500" textAlign="right" mt={1}>
        {value.length}/{REVIEW_MAX}
      </Text>
    </Box>
  )
}
