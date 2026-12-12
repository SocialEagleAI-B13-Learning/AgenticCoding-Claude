import { Alert, Field, Input, Stack, Text, Textarea } from '@chakra-ui/react'
import { useState, type FormEvent } from 'react'
import type { QuestionnaireCreate } from '../../types'
import { GradientButton } from '../ui/GradientButton'

const DEFAULT_QUESTIONS: readonly string[] = [
  'How would you rate your overall shopping experience?',
  'How would you rate the quality of the products?',
  'How would you rate the delivery of your order?',
  'How would you rate the pricing and value for money?',
  'How satisfied are you overall with us?',
]

interface QuestionnaireFormProps {
  initialTitle?: string
  initialDescription?: string
  initialQuestions?: readonly string[]
  submitLabel: string
  onSubmit: (payload: QuestionnaireCreate) => Promise<void>
}

export function QuestionnaireForm({
  initialTitle = '',
  initialDescription = '',
  initialQuestions = DEFAULT_QUESTIONS,
  submitLabel,
  onSubmit,
}: QuestionnaireFormProps) {
  const [title, setTitle] = useState<string>(initialTitle)
  const [description, setDescription] = useState<string>(initialDescription)
  const [questions, setQuestions] = useState<string[]>([...initialQuestions])
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState<boolean>(false)

  const setQuestion = (index: number, value: string): void =>
    setQuestions((prev) => prev.map((q, i) => (i === index ? value : q)))

  const handleSubmit = async (e: FormEvent<HTMLFormElement>): Promise<void> => {
    e.preventDefault()
    if (!title.trim()) {
      setError('Please enter a title.')
      return
    }
    if (questions.some((q) => !q.trim())) {
      setError('All 5 questions must have text.')
      return
    }
    setError(null)
    setSaving(true)
    try {
      await onSubmit({
        title: title.trim(),
        description: description.trim() || null,
        questions: questions.map((q, i) => ({ text: q.trim(), position: i + 1 })),
      })
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Could not save questionnaire.')
      setSaving(false)
    }
  }

  return (
    <form onSubmit={(e) => void handleSubmit(e)} noValidate>
      <Stack gap={5}>
        <Field.Root required>
          <Field.Label>Title</Field.Label>
          <Input value={title} maxLength={200} onChange={(e) => setTitle(e.target.value)} />
        </Field.Root>
        <Field.Root>
          <Field.Label>Description (optional)</Field.Label>
          <Textarea
            value={description}
            rows={2}
            onChange={(e) => setDescription(e.target.value)}
          />
        </Field.Root>
        <Stack gap={3}>
          <Text fontWeight="semibold">Questions (rated 1 to 5 by customers)</Text>
          {questions.map((q, i) => (
            <Field.Root key={i} required>
              <Field.Label>Question {i + 1}</Field.Label>
              <Input
                value={q}
                maxLength={300}
                onChange={(e) => setQuestion(i, e.target.value)}
              />
            </Field.Root>
          ))}
        </Stack>
        <Text fontSize="sm" color="gray.600">
          City and Gender are asked automatically, so you do not need to add them.
        </Text>
        {error && (
          <Alert.Root status="error">
            <Alert.Indicator />
            <Alert.Title>{error}</Alert.Title>
          </Alert.Root>
        )}
        <GradientButton type="submit" loading={saving} alignSelf="flex-start">
          {submitLabel}
        </GradientButton>
      </Stack>
    </form>
  )
}
