import { isExam, isExamGroup, requestJson, type Exam, type ExamGroup } from './admin'

export interface Belt {
  int_value: number
  str_value: string
  color_name: string
  colors: string[]
}

export interface ReceptionParticipant {
  id: number
  student_id: number
  exam_id: number
  group_id: number | null
  target_belt: number
  belt_length: number | null
  is_present: boolean
  photo_permission: boolean
  paid: boolean
  dkv_registered: boolean
  pass_present: boolean
  notes: string | null
}

export interface ReceptionStudent {
  id: number
  first_name: string
  last_name: string
}

export interface ReceptionRosterRow {
  participant: ReceptionParticipant
  student: ReceptionStudent
}

export type ParticipantUpdate = Partial<
  Pick<
    ReceptionParticipant,
    | 'group_id'
    | 'target_belt'
    | 'belt_length'
    | 'is_present'
    | 'photo_permission'
    | 'paid'
    | 'dkv_registered'
    | 'pass_present'
    | 'notes'
  >
>

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}

export function isBelt(value: unknown): value is Belt {
  if (!isRecord(value)) return false
  return (
    Number.isInteger(value.int_value) &&
    typeof value.str_value === 'string' &&
    typeof value.color_name === 'string' &&
    Array.isArray(value.colors) &&
    value.colors.every((color) => typeof color === 'string')
  )
}

export function isParticipant(value: unknown): value is ReceptionParticipant {
  if (!isRecord(value)) return false
  return (
    Number.isInteger(value.id) &&
    Number.isInteger(value.student_id) &&
    Number.isInteger(value.exam_id) &&
    (value.group_id === null || Number.isInteger(value.group_id)) &&
    Number.isInteger(value.target_belt) &&
    (value.belt_length === null || Number.isInteger(value.belt_length)) &&
    typeof value.is_present === 'boolean' &&
    typeof value.photo_permission === 'boolean' &&
    typeof value.paid === 'boolean' &&
    typeof value.dkv_registered === 'boolean' &&
    typeof value.pass_present === 'boolean' &&
    (value.notes === null || typeof value.notes === 'string')
  )
}

function isStudent(value: unknown): value is ReceptionStudent {
  if (!isRecord(value)) return false
  return (
    Number.isInteger(value.id) &&
    typeof value.first_name === 'string' &&
    typeof value.last_name === 'string'
  )
}

function isRosterRow(value: unknown): value is ReceptionRosterRow {
  return (
    isRecord(value) &&
    isParticipant(value.participant) &&
    isStudent(value.student)
  )
}

function isUpdatedRosterRow(value: unknown): value is ReceptionRosterRow {
  return isRosterRow(value)
}

export async function loadReceptionReferenceData(signal: AbortSignal) {
  const [examPayload, groupPayload, beltPayload, rosterPayload] = await Promise.all([
    requestJson('/api/admin/exams', { signal }),
    requestJson('/api/reception/groups', { signal }),
    requestJson('/api/info/belts', { signal }),
    requestJson('/api/reception/participants', { signal }),
  ])

  if (!Array.isArray(examPayload) || !examPayload.every(isExam)) {
    throw new Error('Die Prüfungsliste hat ein unerwartetes Format.')
  }
  if (!Array.isArray(groupPayload) || !groupPayload.every(isExamGroup)) {
    throw new Error('Die Gruppenliste hat ein unerwartetes Format.')
  }
  if (!Array.isArray(beltPayload) || !beltPayload.every(isBelt)) {
    throw new Error('Die Gürtelliste hat ein unerwartetes Format.')
  }
  if (beltPayload.length === 0) {
    throw new Error('Es sind keine Gürtel für die Anmeldung verfügbar.')
  }
  if (!Array.isArray(rosterPayload) || !rosterPayload.every(isRosterRow)) {
    throw new Error('Die Teilnehmendenliste hat ein unerwartetes Format.')
  }

  const activeExams = (examPayload as Exam[]).filter((exam) => exam.is_active)
  if (activeExams.length !== 1) {
    throw new Error('Es muss genau eine aktive Prüfung geben.')
  }
  const exam = activeExams[0]
  const groups = groupPayload as ExamGroup[]
  const participants = rosterPayload as ReceptionRosterRow[]
  if (groups.some((group) => group.exam_id !== exam.id)) {
    throw new Error('Die Gruppenliste enthält Daten einer anderen Prüfung.')
  }
  if (participants.some((row) => row.participant.exam_id !== exam.id)) {
    throw new Error('Die Teilnehmendenliste enthält Daten einer anderen Prüfung.')
  }

  return {
    exam,
    groups,
    belts: beltPayload as Belt[],
    participants,
  }
}

export async function updateReceptionParticipant(
  participantId: number,
  update: ParticipantUpdate,
): Promise<ReceptionRosterRow> {
  const payload = await requestJson(`/api/reception/participants/${participantId}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(update),
  })
  if (!isUpdatedRosterRow(payload)) {
    throw new Error('Die Änderung wurde mit einem unerwarteten Format beantwortet.')
  }
  return payload
}

export async function createReceptionWalkIn(
  examId: number,
  firstName: string,
  lastName: string,
  targetBelt: number,
): Promise<ReceptionParticipant> {
  const payload = await requestJson('/api/reception/walk-ins', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      exam_id: examId,
      first_name: firstName,
      last_name: lastName,
      target_belt: targetBelt,
    }),
  })
  if (!isParticipant(payload)) {
    throw new Error('Der Walk-in wurde mit einem unerwarteten Format beantwortet.')
  }
  return payload
}
