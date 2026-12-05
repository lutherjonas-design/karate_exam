export interface Exam {
  id: number
  title: string
  exam_date: string
  is_active: boolean
}

export type GroupStatus = 'open' | 'locked' | 'active' | 'finished'

function isGroupStatus(value: unknown): value is GroupStatus {
  return value === 'open' || value === 'locked' || value === 'active' || value === 'finished'
}

export interface ExamGroup {
  id: number
  exam_id: number
  name: string
  start_time: string | null
  end_time: string | null
  status: GroupStatus
}

export function isExam(value: unknown): value is Exam {
  if (typeof value !== 'object' || value === null) return false
  const exam = value as Record<string, unknown>
  return (
    Number.isInteger(exam.id) &&
    typeof exam.title === 'string' &&
    typeof exam.exam_date === 'string' &&
    typeof exam.is_active === 'boolean'
  )
}

export function isExamGroup(value: unknown): value is ExamGroup {
  if (typeof value !== 'object' || value === null) return false
  const group = value as Record<string, unknown>
  return (
    Number.isInteger(group.id) &&
    Number.isInteger(group.exam_id) &&
    typeof group.name === 'string' &&
    (group.start_time === null || typeof group.start_time === 'string') &&
    (group.end_time === null || typeof group.end_time === 'string') &&
    isGroupStatus(group.status)
  )
}

export async function requestJson(path: string, init?: RequestInit): Promise<unknown> {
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

export function formatExamDate(value: string) {
  const date = new Date(`${value}T00:00:00`)
  return Number.isNaN(date.getTime())
    ? value
    : new Intl.DateTimeFormat('de-DE', { dateStyle: 'long' }).format(date)
}
