import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { StandardLayout } from '../components/StandardLayout'

interface Exam {
  id: number
  title: string
  exam_date: string
  is_active: boolean
}

function isExam(value: unknown): value is Exam {
  if (typeof value !== 'object' || value === null) return false
  const exam = value as Record<string, unknown>
  return (
    Number.isInteger(exam.id) &&
    typeof exam.title === 'string' &&
    typeof exam.exam_date === 'string' &&
    typeof exam.is_active === 'boolean'
  )
}

async function requestJson(path: string, init?: RequestInit): Promise<unknown> {
  const response = await fetch(path, init)
  const responseText = await response.text()
  let payload: unknown

  if (responseText) {
    try {
      payload = JSON.parse(responseText) as unknown
    } catch {
      if (response.ok) {
        throw new Error('Der Server hat eine ungültige Antwort gesendet.')
      }
    }
  }

  if (!response.ok) {
    const detail =
      typeof payload === 'object' && payload !== null && 'detail' in payload
        ? payload.detail
        : undefined
    const message = typeof detail === 'string' ? detail : detail ? JSON.stringify(detail) : response.statusText
    throw new Error(message || `Anfrage fehlgeschlagen (${response.status}).`)
  }

  return payload
}

function formatExamDate(value: string) {
  const date = new Date(`${value}T00:00:00`)
  return Number.isNaN(date.getTime())
    ? value
    : new Intl.DateTimeFormat('de-DE', { dateStyle: 'long' }).format(date)
}

export function AdminPage() {
  const [exams, setExams] = useState<Exam[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [activatingExamId, setActivatingExamId] = useState<number | null>(null)
  const [title, setTitle] = useState('')
  const [examDate, setExamDate] = useState('')
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [reloadKey, setReloadKey] = useState(0)

  useEffect(() => {
    const controller = new AbortController()
    async function fetchExams() {
      try {
        const payload = await requestJson('/api/admin/exams', { signal: controller.signal })
        if (!Array.isArray(payload) || !payload.every(isExam)) {
          throw new Error('Die Prüfungsliste hat ein unerwartetes Format.')
        }
        if (!controller.signal.aborted) setExams(payload)
      } catch (loadError) {
        if (controller.signal.aborted) return
        setError(loadError instanceof Error ? loadError.message : 'Prüfungen konnten nicht geladen werden.')
      } finally {
        if (!controller.signal.aborted) setIsLoading(false)
      }
    }

    void fetchExams()
    return () => controller.abort()
  }, [reloadKey])

  async function createExam(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const trimmedTitle = title.trim()
    if (!trimmedTitle || !examDate) {
      setError('Bitte gib einen Prüfungstitel und ein Prüfungsdatum ein.')
      return
    }

    setIsSubmitting(true)
    setError('')
    setNotice('')
    try {
      const payload = await requestJson('/api/admin/exams', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ title: trimmedTitle, exam_date: examDate }),
      })
      if (!isExam(payload)) {
        throw new Error('Die neue Prüfung wurde mit einem unerwarteten Format beantwortet.')
      }
      setExams((current) => [
        ...current.map((exam) => ({ ...exam, is_active: payload.is_active ? false : exam.is_active })),
        payload,
      ])
      setTitle('')
      setExamDate('')
      setNotice('Prüfung wurde angelegt.')
    } catch (createError) {
      setError(createError instanceof Error ? createError.message : 'Prüfung konnte nicht angelegt werden.')
    } finally {
      setIsSubmitting(false)
    }
  }

  async function activateExam(exam: Exam) {
    setActivatingExamId(exam.id)
    setError('')
    setNotice('')
    try {
      const payload = await requestJson(`/api/admin/exams/${exam.id}/activate`, { method: 'POST' })
      if (!isExam(payload) || payload.id !== exam.id || !payload.is_active) {
        throw new Error('Die Prüfung konnte nicht aktiviert werden. Bitte aktualisiere die Prüfungsliste.')
      }
      setExams((current) =>
        current.map((item) => ({ ...item, is_active: item.id === payload.id && payload.is_active })),
      )
      setNotice(`„${payload.title}“ ist jetzt die aktive Prüfung.`)
    } catch (activateError) {
      setError(activateError instanceof Error ? activateError.message : 'Prüfung konnte nicht aktiviert werden.')
    } finally {
      setActivatingExamId(null)
    }
  }

  return (
    <main className="workspace admin-workspace">
      <div className="page-heading">
        <div>
          <h1>Prüfungen</h1>
          <p className="page-description">Prüfungstermine anlegen und die aktive Prüfung festlegen.</p>
        </div>
        <span className="admin-summary">{exams.length} {exams.length === 1 ? 'Prüfung' : 'Prüfungen'}</span>
      </div>

      {(error || notice) && (
        <div className={error ? 'admin-message admin-message-error' : 'admin-message admin-message-success'} role={error ? 'alert' : 'status'}>
          <span>{error || notice}</span>
          {error && (
            <button
              type="button"
              className="text-button"
              onClick={() => {
                setIsLoading(true)
                setError('')
                setReloadKey((current) => current + 1)
              }}
            >
              Erneut versuchen
            </button>
          )}
        </div>
      )}

      <div className="admin-grid">
        <StandardLayout
          id="exam-list"
          headingId="exam-list-heading"
          title="Alle Prüfungen"
          description="Die aktive Prüfung wird für alle Arbeitsbereiche verwendet."
          count={exams.length}
          showMoreButton={false}
        >
          <div className="exam-list" aria-busy={isLoading}>
            {isLoading ? (
              <p className="admin-empty">Prüfungen werden geladen …</p>
            ) : exams.length === 0 ? (
              <p className="admin-empty">Es sind noch keine Prüfungen angelegt.</p>
            ) : (
              exams.map((exam) => (
                <article className={`exam-item${exam.is_active ? ' exam-item-active' : ''}`} key={exam.id}>
                  <div className="exam-item-main">
                    <div className="exam-item-title-row">
                      <h3>{exam.title}</h3>
                      {exam.is_active && <span className="active-exam-badge"><span /> AKTIV</span>}
                    </div>
                    <p>{formatExamDate(exam.exam_date)}</p>
                  </div>
                  {exam.is_active ? (
                    <span className="active-exam-label">Aktuelle Prüfung</span>
                  ) : (
                    <button
                      type="button"
                      className="button button-secondary"
                      onClick={() => void activateExam(exam)}
                      disabled={activatingExamId !== null}
                    >
                      {activatingExamId === exam.id ? 'Wird aktiviert …' : 'Aktivieren'}
                    </button>
                  )}
                </article>
              ))
            )}
          </div>
        </StandardLayout>

        <StandardLayout
          id="create-exam"
          headingId="create-exam-heading"
          title="Neue Prüfung"
          description="Lege einen neuen Prüfungstermin an."
          showMoreButton={false}
        >
          <form className="admin-form" onSubmit={createExam}>
            <div className="admin-field">
              <label htmlFor="exam-title">Titel</label>
              <input
                id="exam-title"
                name="title"
                type="text"
                value={title}
                onChange={(event) => setTitle(event.target.value)}
                placeholder="z. B. Sommerprüfung 2025"
                maxLength={200}
                required
              />
            </div>
            <div className="admin-field">
              <label htmlFor="exam-date">Prüfungsdatum</label>
              <input
                id="exam-date"
                name="exam_date"
                type="date"
                value={examDate}
                onChange={(event) => setExamDate(event.target.value)}
                required
              />
            </div>
            <button type="submit" className="button button-primary admin-submit" disabled={isSubmitting}>
              {isSubmitting ? 'Wird angelegt …' : 'Prüfung anlegen'}
              {!isSubmitting && <span aria-hidden="true">→</span>}
            </button>
          </form>
        </StandardLayout>
      </div>
    </main>
  )
}
