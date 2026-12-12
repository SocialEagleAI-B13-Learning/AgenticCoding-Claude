/** Mirrors backend Pydantic schemas (backend naming wins on conflict). */

export type Gender = 'female' | 'male' | 'other' | 'prefer_not_to_say'

export const GENDER_OPTIONS: ReadonlyArray<{ value: Gender; label: string }> = [
  { value: 'female', label: 'Female' },
  { value: 'male', label: 'Male' },
  { value: 'other', label: 'Other' },
  { value: 'prefer_not_to_say', label: 'Prefer not to say' },
]

export interface User {
  id: number
  email: string
  full_name: string
  company_name: string
  is_active: boolean
  created_at: string
}

export interface AuthTokens {
  access_token: string
  refresh_token: string
  token_type: string
}

export interface LoginRequest {
  email: string
  password: string
}

export interface RegisterRequest {
  email: string
  password: string
  full_name: string
  company_name: string
}

export interface Question {
  id: number
  questionnaire_id: number
  text: string
  position: number
}

export interface QuestionInput {
  text: string
  position: number
}

export interface Questionnaire {
  id: number
  user_id: number
  title: string
  description: string | null
  slug: string
  is_active: boolean
  created_at: string
  updated_at: string
  questions: Question[]
  submission_count?: number
}

export interface QuestionnaireCreate {
  title: string
  description?: string | null
  questions: QuestionInput[]
}

export type QuestionnaireUpdate = QuestionnaireCreate

export interface PublicQuestion {
  id: number
  text: string
  position: number
}

export interface PublicQuestionnaire {
  title: string
  description: string | null
  slug: string
  questions: PublicQuestion[]
}

export interface RatingInput {
  question_id: number
  value: number
}

export interface SubmissionCreate {
  city: string
  gender: Gender
  ratings: RatingInput[]
  review_text?: string | null
}

export interface Rating {
  question_id: number
  value: number
}

export interface Submission {
  id: number
  questionnaire_id: number
  city: string
  gender: Gender
  review_text: string | null
  submitted_at: string
  average_rating: number
  ratings: Rating[]
}

export interface Paginated<T> {
  items: T[]
  total: number
  page: number
  page_size: number
}

export interface ResultsFilters {
  city?: string
  gender?: Gender
  min_rating?: number
  max_rating?: number
  date_from?: string
  date_to?: string
}

export interface QuestionAverage {
  question_id: number
  text: string
  position: number
  average: number
}

export interface RatingDistributionBucket {
  rating: number
  count: number
}

export interface ResultsSummary {
  total_submissions: number
  overall_average: number | null
  question_averages: QuestionAverage[]
  distribution: RatingDistributionBucket[]
}

export interface GroupStat {
  group: string
  count: number
  overall_average: number | null
  question_averages: QuestionAverage[]
}

export interface CrossCell {
  city: string
  gender: Gender | 'other_group'
  count: number
  average: number | null
}

export interface CrossResults {
  cities: string[]
  genders: string[]
  cells: CrossCell[]
}

export interface ApiErrorBody {
  detail?: string
}
