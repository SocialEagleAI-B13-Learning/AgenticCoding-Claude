import { chakra, HStack } from '@chakra-ui/react'
import { useRef, type KeyboardEvent } from 'react'

interface StarRatingProps {
  label: string
  value: number
  onChange: (value: number) => void
}

const STARS = [1, 2, 3, 4, 5]

export function StarRating({ label, value, onChange }: StarRatingProps) {
  const refs = useRef<Array<HTMLButtonElement | null>>([])

  const move = (next: number) => {
    const clamped = Math.min(5, Math.max(1, next))
    onChange(clamped)
    refs.current[clamped - 1]?.focus()
  }

  const onKeyDown = (e: KeyboardEvent<HTMLButtonElement>) => {
    const current = value || 0
    if (e.key === 'ArrowRight' || e.key === 'ArrowUp') {
      e.preventDefault()
      move(current + 1)
    } else if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') {
      e.preventDefault()
      move(current === 0 ? 1 : current - 1)
    }
  }

  return (
    <HStack role="radiogroup" aria-label={label} gap={1}>
      {STARS.map((n) => (
        <chakra.button
          key={n}
          type="button"
          role="radio"
          aria-checked={value === n}
          aria-label={`${n} out of 5 stars`}
          tabIndex={value === n || (value === 0 && n === 1) ? 0 : -1}
          ref={(el: HTMLButtonElement | null) => {
            refs.current[n - 1] = el
          }}
          onClick={() => onChange(n)}
          onKeyDown={onKeyDown}
          minW="44px"
          minH="44px"
          fontSize="2xl"
          lineHeight="1"
          color={n <= value ? 'yellow.400' : 'gray.300'}
          cursor="pointer"
          borderRadius="md"
          _focusVisible={{ outline: '2px solid', outlineColor: 'brand.500' }}
        >
          {n <= value ? '★' : '☆'}
        </chakra.button>
      ))}
    </HStack>
  )
}
