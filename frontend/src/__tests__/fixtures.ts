import type { Questionnaire, Submission } from '../types'

export function makeQuestionnaire(overrides: Partial<Questionnaire> = {}): Questionnaire {
  return {
    id: 1,
    user_id: 1,
    title: 'Spring feedback',
    description: null,
    slug: 'abc123',
    is_active: true,
    created_at: '2025-01-01T00:00:00Z',
    updated_at: '2025-01-01T00:00:00Z',
    questions: [1, 2, 3, 4, 5].map((n) => ({ id: n, questionnaire_id: 1, text: `Question ${n}`, position: n })),
    submission_count: 3,
    ...overrides,
  }
}

export function makeSubmission(overrides: Partial<Submission> = {}): Submission {
  return {
    id: 1,
    questionnaire_id: 1,
    city: 'Pune',
    gender: 'female',
    review_text: 'Great service',
    submitted_at: '2025-02-01T10:00:00Z',
    average_rating: 4.2,
    ratings: [{ question_id: 1, value: 4 }],
    ...overrides,
  }
}
