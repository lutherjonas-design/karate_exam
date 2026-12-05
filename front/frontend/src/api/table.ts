import { requestJson } from './admin'
import { isBelt, type Belt } from './reception'

export interface TableParticipant {
  id: number
  target_belt: number
  passed: boolean | null
}

export interface TableStudent {
  id: number
  first_name: string
  last_name: string
}

export interface TableScore {
  id: number
  participant_id: number
  exam_program_id: number
  points: number | null
}

export interface TableRosterRow {
  participant: TableParticipant
  student: TableStudent
  tasks: TableScore[]
}

export interface ExamProgramItem {
  id: number
  target_belt: number
  pillar: string
  subcategory: string | null
  aspect: string
  max_points: number
  sort_order: number
  is_scored: boolean
}

interface TableData {
  roster: TableRosterRow[]
  belts: Belt[]
  programs: ExamProgramItem[]
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}

function isTableParticipant(value: unknown): value is TableParticipant {
  return (
    isRecord(value) &&
    Number.isInteger(value.id) &&
    Number.isInteger(value.target_belt) &&
    (value.passed === null || typeof value.passed === 'boolean')
  )
}

function isTableStudent(value: unknown): value is TableStudent {
  return (
    isRecord(value) &&
    Number.isInteger(value.id) &&
    typeof value.first_name === 'string' &&
    typeof value.last_name === 'string'
  )
}

function isTableScore(value: unknown): value is TableScore {
  return (
    isRecord(value) &&
    Number.isInteger(value.id) &&
    Number.isInteger(value.participant_id) &&
    Number.isInteger(value.exam_program_id) &&
    (value.points === null || typeof value.points === 'number')
  )
}

function isRosterRow(value: unknown): value is TableRosterRow {
  return (
    isRecord(value) &&
    isTableParticipant(value.participant) &&
    isTableStudent(value.student) &&
    Array.isArray(value.tasks) &&
    value.tasks.every(isTableScore)
  )
}

function isExamProgramItem(value: unknown): value is ExamProgramItem {
  return (
    isRecord(value) &&
    Number.isInteger(value.id) &&
    Number.isInteger(value.target_belt) &&
    typeof value.pillar === 'string' &&
    (value.subcategory === null || typeof value.subcategory === 'string') &&
    typeof value.aspect === 'string' &&
    typeof value.max_points === 'number' &&
    typeof value.sort_order === 'number' &&
    typeof value.is_scored === 'boolean'
  )
}

export async function loadTableData(
  tableNumber: number,
  signal?: AbortSignal,
): Promise<TableData> {
  const [rosterPayload, beltsPayload, programPayload] = await Promise.all([
    requestJson(`/api/table/${tableNumber}`, { signal }),
    requestJson('/api/info/belts', { signal }),
    requestJson('/api/info/exam-program', { signal }),
  ])

  if (!Array.isArray(rosterPayload) || !rosterPayload.every(isRosterRow)) {
    throw new Error('Die Tischliste hat ein unerwartetes Format.')
  }
  if (!Array.isArray(beltsPayload) || !beltsPayload.every(isBelt)) {
    throw new Error('Die Gürtelliste hat ein unerwartetes Format.')
  }
  if (!Array.isArray(programPayload) || !programPayload.every(isExamProgramItem)) {
    throw new Error('Das Prüfungsprogramm hat ein unerwartetes Format.')
  }

  return {
    roster: rosterPayload,
    belts: beltsPayload,
    programs: programPayload.filter((program) => program.is_scored),
  }
}

export async function updateTableScore(scoreId: number, points: number | null): Promise<TableScore> {
  const query = points === null ? '' : `?points=${encodeURIComponent(String(points))}`
  const payload = await requestJson(`/api/table/scores/${scoreId}${query}`, { method: 'PATCH' })
  if (!isTableScore(payload)) {
    throw new Error('Die Bewertung wurde mit einem unerwarteten Format beantwortet.')
  }
  return payload
}

export async function updateTablePassed(
  participantId: number,
  passed: boolean,
): Promise<void> {
  const query = new URLSearchParams({ passed: String(passed) })
  await requestJson(`/api/table/participants/${participantId}/passed?${query}`, { method: 'PATCH' })
}
