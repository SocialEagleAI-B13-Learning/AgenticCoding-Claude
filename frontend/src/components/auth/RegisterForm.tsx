import { Alert, Field, Input, Stack, Text } from '@chakra-ui/react'
import { useState, type FormEvent } from 'react'
import { Link as RouterLink, useNavigate } from 'react-router-dom'
import { useAuth } from '../../hooks/useAuth'
import { getErrorMessage } from '../../services/authService'
import { GradientButton } from '../ui/GradientButton'

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

type FieldName = 'full_name' | 'company_name' | 'email' | 'password'
type Errors = Partial<Record<FieldName, string>>

export function RegisterForm() {
  const { register } = useAuth()
  const navigate = useNavigate()
  const [values, setValues] = useState<Record<FieldName, string>>({
    full_name: '',
    company_name: '',
    email: '',
    password: '',
  })
  const [errors, setErrors] = useState<Errors>({})
  const [apiError, setApiError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  const set = (name: FieldName) => (e: { target: { value: string } }): void =>
    setValues((v) => ({ ...v, [name]: e.target.value }))

  const handleSubmit = async (e: FormEvent<HTMLFormElement>): Promise<void> => {
    e.preventDefault()
    const next: Errors = {}
    if (!values.full_name.trim()) next.full_name = 'Full name is required'
    if (!values.company_name.trim()) next.company_name = 'Company name is required'
    if (!EMAIL_RE.test(values.email.trim())) next.email = 'Enter a valid email address'
    if (values.password.length < 8) next.password = 'Password must be at least 8 characters'
    setErrors(next)
    setApiError(null)
    if (Object.keys(next).length > 0) return
    setSubmitting(true)
    try {
      await register({
        email: values.email.trim(),
        password: values.password,
        full_name: values.full_name.trim(),
        company_name: values.company_name.trim(),
      })
      // New companies go straight to creating their 5 questions, then the QR code.
      navigate('/questionnaires/new', { replace: true })
    } catch (err) {
      setApiError(getErrorMessage(err, 'Unable to create your account. Please try again.'))
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <form onSubmit={(e) => void handleSubmit(e)} noValidate>
      <Stack gap={4}>
        {apiError && (
          <Alert.Root status="error" borderRadius="lg">
            <Alert.Indicator />
            <Alert.Title>{apiError}</Alert.Title>
          </Alert.Root>
        )}
        <Field.Root invalid={Boolean(errors.full_name)}>
          <Field.Label>Full name</Field.Label>
          <Input autoComplete="name" value={values.full_name} onChange={set('full_name')} />
          <Field.ErrorText>{errors.full_name}</Field.ErrorText>
        </Field.Root>
        <Field.Root invalid={Boolean(errors.company_name)}>
          <Field.Label>Company name</Field.Label>
          <Input autoComplete="organization" value={values.company_name} onChange={set('company_name')} />
          <Field.ErrorText>{errors.company_name}</Field.ErrorText>
        </Field.Root>
        <Field.Root invalid={Boolean(errors.email)}>
          <Field.Label>Email</Field.Label>
          <Input type="email" autoComplete="email" value={values.email} onChange={set('email')} />
          <Field.ErrorText>{errors.email}</Field.ErrorText>
        </Field.Root>
        <Field.Root invalid={Boolean(errors.password)}>
          <Field.Label>Password</Field.Label>
          <Input type="password" autoComplete="new-password" value={values.password} onChange={set('password')} />
          <Field.HelperText>At least 8 characters</Field.HelperText>
          <Field.ErrorText>{errors.password}</Field.ErrorText>
        </Field.Root>
        <GradientButton type="submit" loading={submitting} w="full">
          Create account
        </GradientButton>
        <Text fontSize="sm" color="gray.600" textAlign="center">
          Already have an account?{' '}
          <RouterLink to="/login">
            <Text as="span" color="brand.600" fontWeight="semibold">
              Log in
            </Text>
          </RouterLink>
        </Text>
      </Stack>
    </form>
  )
}
