import { Box, chakra, SimpleGrid, Text } from '@chakra-ui/react'
import { GENDER_OPTIONS, type Gender } from '../../types'

interface GenderSelectProps {
  value: Gender | null
  onChange: (value: Gender) => void
  error?: string
}

export function GenderSelect({ value, onChange, error }: GenderSelectProps) {
  return (
    <Box>
      <Text id="survey-gender-label" fontWeight="semibold" mb={2}>
        Gender
      </Text>
      <SimpleGrid role="radiogroup" aria-labelledby="survey-gender-label" columns={2} gap={2}>
        {GENDER_OPTIONS.map((opt) => (
          <chakra.label
            key={opt.value}
            display="flex"
            alignItems="center"
            justifyContent="center"
            minH="48px"
            px={3}
            borderWidth="2px"
            borderRadius="xl"
            cursor="pointer"
            textAlign="center"
            borderColor={value === opt.value ? 'brand.500' : 'gray.200'}
            bg={value === opt.value ? 'brand.50' : 'white'}
            _focusWithin={{ outline: '2px solid', outlineColor: 'brand.500' }}
          >
            <chakra.input
              srOnly
              type="radio"
              name="gender"
              value={opt.value}
              checked={value === opt.value}
              onChange={() => onChange(opt.value)}
              aria-label={opt.label}
            />
            <span aria-hidden="true">{opt.label}</span>
          </chakra.label>
        ))}
      </SimpleGrid>
      {error && (
        <Text role="alert" color="red.600" fontSize="sm" mt={1}>
          {error}
        </Text>
      )}
    </Box>
  )
}
