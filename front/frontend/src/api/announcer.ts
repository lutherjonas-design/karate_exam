import { requestJson } from './admin'
import { isBelt, type Belt } from './reception'
import type { ExamProgramItem } from './table'

interface AnnouncerParticipant {
  id: number
  table_number: number
  target_belt: number
}

interface AnnouncerStudent {
  first_name: string
  last_name: string
}

export interface AnnouncerRosterRow {
  participant: AnnouncerParticipant
  student: AnnouncerStudent
}

export interface AnnouncerData {
  roster: AnnouncerRosterRow[]
  belts: Belt[]
  programs: ExamProgramItem[]
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}

function isAnnouncerRosterRow(value: unknown): value is AnnouncerRosterRow {
  if (!isRecord(value) || !isRecord(value.participant) || !isRecord(value.student)) return false
  return (
    Number.isInteger(value.participant.id) &&
    Number.isInteger(value.participant.table_number) &&
    Number.isInteger(value.participant.target_belt) &&
    typeof value.student.first_name === 'string' &&
    typeof value.student.last_name === 'string'
  )
}

function isExamProgramItem(value: unknown): value is ExamProgramItem {
  if (!isRecord(value)) return false
  return (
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

export async function loadAnnouncerData(
  tableNumber: number,
  signal?: AbortSignal,
): Promise<AnnouncerData> {
  const [rosterPayload, beltsPayload, programPayload] = await Promise.all([
    requestJson('/api/announcer/tables', { signal }),
    requestJson('/api/info/belts', { signal }),
    requestJson('/api/info/exam-program', { signal }),
  ])

  if (!Array.isArray(rosterPayload) || !rosterPayload.every(isRecord)) {
    throw new Error('Die Ansagerliste hat ein unerwartetes Format.')
  }
  const tableRosters = rosterPayload.flatMap((table) => {
    if (!Number.isInteger(table.table_number) || !Array.isArray(table.participants)) {
      throw new Error('Die Ansagerliste hat ein unerwartetes Format.')
    }
    if (table.table_number !== tableNumber) return []
    if (!table.participants.every(isAnnouncerRosterRow)) {
      throw new Error('Die Teilnehmendenliste hat ein unerwartetes Format.')
    }
    return table.participants
  })

  if (!Array.isArray(beltsPayload) || !beltsPayload.every(isBelt)) {
    throw new Error('Die Gürtelliste hat ein unerwartetes Format.')
  }
  if (!Array.isArray(programPayload) || !programPayload.every(isExamProgramItem)) {
    throw new Error('Das Prüfungsprogramm hat ein unerwartetes Format.')
  }

  return {
    roster: tableRosters,
    belts: beltsPayload,
    programs: programPayload,
  }
}
