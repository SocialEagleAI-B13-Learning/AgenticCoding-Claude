import { Box, chakra, Input, Text } from '@chakra-ui/react'

interface CityInputProps {
  value: string
  onChange: (value: string) => void
  error?: string
}

export function CityInput({ value, onChange, error }: CityInputProps) {
  return (
    <Box>
      <chakra.label htmlFor="survey-city" fontWeight="semibold" display="block" mb={2}>
        Your city
      </chakra.label>
      <Input
        id="survey-city"
        value={value}
        maxLength={80}
        size="lg"
        autoComplete="address-level2"
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? 'survey-city-error' : undefined}
        onChange={(e) => onChange(e.target.value)}
      />
      {error && (
        <Text id="survey-city-error" role="alert" color="red.600" fontSize="sm" mt={1}>
          {error}
        </Text>
      )}
    </Box>
  )
}
