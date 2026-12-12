import { isAxiosError } from 'axios'
import type {
  ApiErrorBody,
  Questionnaire,
  QuestionnaireCreate,
  QuestionnaireUpdate,
} from '../types'
import api from './api'

export type QrFormat = 'png' | 'svg'

export async function listQuestionnaires(): Promise<Questionnaire[]> {
  const { data } = await api.get<Questionnaire[]>('/questionnaires')
  return data
}

export async function getQuestionnaire(id: number): Promise<Questionnaire> {
  const { data } = await api.get<Questionnaire>(`/questionnaires/${id}`)
  return data
}

export async function createQuestionnaire(
  payload: QuestionnaireCreate,
): Promise<Questionnaire> {
  const { data } = await api.post<Questionnaire>('/questionnaires', payload)
  return data
}

export async function updateQuestionnaire(
  id: number,
  payload: QuestionnaireUpdate,
): Promise<Questionnaire> {
  const { data } = await api.put<Questionnaire>(`/questionnaires/${id}`, payload)
  return data
}

export async function setQuestionnaireActive(
  id: number,
  isActive: boolean,
): Promise<Questionnaire> {
  const { data } = await api.patch<Questionnaire>(`/questionnaires/${id}/active`, {
    is_active: isActive,
  })
  return data
}

export async function deleteQuestionnaire(id: number): Promise<void> {
  await api.delete(`/questionnaires/${id}`)
}

export async function fetchQrBlob(id: number, format: QrFormat): Promise<Blob> {
  const { data } = await api.get<Blob>(`/questionnaires/${id}/qr`, {
    params: { format },
    responseType: 'blob',
  })
  return data
}

export function buildShareLink(slug: string): string {
  return `${window.location.origin}/s/${slug}`
}

export function getErrorMessage(error: unknown, fallback: string): string {
  if (isAxiosError<ApiErrorBody>(error)) {
    const detail = error.response?.data?.detail
    if (typeof detail === 'string') return detail
  }
  return fallback
}
