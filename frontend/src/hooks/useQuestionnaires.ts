import { useCallback, useEffect, useState } from 'react'
import type { Questionnaire } from '../types'
import {
  deleteQuestionnaire,
  getErrorMessage,
  getQuestionnaire,
  listQuestionnaires,
  setQuestionnaireActive,
} from '../services/questionnaireService'

interface ListState {
  items: Questionnaire[]
  loading: boolean
  error: string | null
  reload: () => Promise<void>
  toggleActive: (id: number, isActive: boolean) => Promise<void>
  remove: (id: number) => Promise<void>
}

export function useQuestionnaires(): ListState {
  const [items, setItems] = useState<Questionnaire[]>([])
  const [loading, setLoading] = useState<boolean>(true)
  const [error, setError] = useState<string | null>(null)

  const reload = useCallback(async (): Promise<void> => {
    setLoading(true)
    setError(null)
    try {
      setItems(await listQuestionnaires())
    } catch (e: unknown) {
      setError(getErrorMessage(e, 'Could not load questionnaires.'))
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    listQuestionnaires()
      .then((data) => setItems(data))
      .catch((e: unknown) => setError(getErrorMessage(e, 'Could not load questionnaires.')))
      .finally(() => setLoading(false))
  }, [])

  const toggleActive = useCallback(async (id: number, isActive: boolean): Promise<void> => {
    const updated = await setQuestionnaireActive(id, isActive)
    setItems((prev) =>
      prev.map((q) => (q.id === id ? { ...q, is_active: updated.is_active } : q)),
    )
  }, [])

  const remove = useCallback(async (id: number): Promise<void> => {
    await deleteQuestionnaire(id)
    setItems((prev) => prev.filter((q) => q.id !== id))
  }, [])

  return { items, loading, error, reload, toggleActive, remove }
}

interface OneState {
  questionnaire: Questionnaire | null
  loading: boolean
  error: string | null
}

export function useQuestionnaire(id: number | null): OneState {
  const [state, setState] = useState<OneState>({
    questionnaire: null,
    loading: id !== null,
    error: id === null ? 'Invalid questionnaire id.' : null,
  })

  useEffect(() => {
    if (id === null) return
    let cancelled = false
    getQuestionnaire(id)
      .then((q) => {
        if (!cancelled) setState({ questionnaire: q, loading: false, error: null })
      })
      .catch((e: unknown) => {
        if (!cancelled)
          setState({
            questionnaire: null,
            loading: false,
            error: getErrorMessage(e, 'Could not load questionnaire.'),
          })
      })
    return () => {
      cancelled = true
    }
  }, [id])

  return state
}
