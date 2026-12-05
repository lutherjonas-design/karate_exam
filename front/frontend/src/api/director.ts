import {
  isExam,
  isExamGroup,
  requestJson,
  type Exam,
  type ExamGroup,
} from './admin'
import {
  isBelt,
  isParticipant,
  type Belt,
  type ReceptionParticipant,
  type ReceptionStudent,
} from './reception'

export interface DirectorParticipant extends ReceptionParticipant {
  table_number: number | null
}

export interface DirectorRosterRow {
  participant: DirectorParticipant
  student: ReceptionStudent
}

export interface DirectorExamGroups {
  exam: Exam
  groups: ExamGroup[]
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}

function isDirectorParticipant(value: unknown): value is DirectorParticipant {
  return (
    isParticipant(value) &&
    isRecord(value) &&
    (value.table_number === null || Number.isInteger(value.table_number))
  )
}

function isStudent(value: unknown): value is ReceptionStudent {
  return (
    isRecord(value) &&
    Number.isInteger(value.id) &&
    typeof value.first_name === 'string' &&
    typeof value.last_name === 'string'
  )
}

function isRosterRow(value: unknown): value is DirectorRosterRow {
  return (
    isRecord(value) &&
    isDirectorParticipant(value.participant) &&
    isStudent(value.student)
  )
}

export async function loadDirectorExamGroups(signal?: AbortSignal): Promise<DirectorExamGroups> {
  const groupPayload = await requestJson('/api/director/exam-groups', { signal })
  if (!isRecord(groupPayload)) {
    throw new Error('Die Prüfungsgruppen haben ein unerwartetes Format.')
  }
  const exam = groupPayload.exam
  const groups = groupPayload.groups
  if (
    !isExam(exam) ||
    !Array.isArray(groups) ||
    !groups.every(isExamGroup)
  ) {
    throw new Error('Die Prüfungsgruppen haben ein unerwartetes Format.')
  }
  if (groups.some((group) => group.exam_id !== exam.id)) {
    throw new Error('Die Gruppenliste enthält Daten einer anderen Prüfung.')
  }
  return {
    exam,
    groups,
  }
}

export async function loadDirectorBelts(signal?: AbortSignal): Promise<Belt[]> {
  const payload = await requestJson('/api/info/belts', { signal })
  if (!Array.isArray(payload) || !payload.every(isBelt)) {
    throw new Error('Die Gürtelliste hat ein unerwartetes Format.')
  }
  return payload
}

export async function loadDirectorParticipants(signal?: AbortSignal): Promise<DirectorRosterRow[]> {
  const payload = await requestJson('/api/director/active-participants', { signal })
  if (!Array.isArray(payload) || !payload.every(isRosterRow)) {
    throw new Error('Die Teilnehmendenliste hat ein unerwartetes Format.')
  }
  return payload
}

export async function updateDirectorParticipantTable(
  participantId: number,
  tableNumber: number | null,
): Promise<DirectorParticipant> {
  const payload = await requestJson(`/api/director/participants/${participantId}/table`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ table_number: tableNumber }),
  })
  if (!isDirectorParticipant(payload)) {
    throw new Error('Die Tischzuweisung wurde mit einem unerwarteten Format beantwortet.')
  }
  return payload
}

export async function updateDirectorGroup(
  groupId: number,
  action: 'lock' | 'active' | 'unlock' | 'sync-scores',
): Promise<void> {
  await requestJson(`/api/director/groups/${groupId}/${action}`, { method: 'POST' })
}
