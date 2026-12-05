import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import {
  formatExamDate,
  isExam,
  isExamGroup,
  requestJson,
  type Exam,
  type ExamGroup,
  type GroupStatus,
} from '../api/admin'
import { StandardLayout } from '../components/StandardLayout'

interface AdminExamGroupsPageProps {
  examId: number
}

const groupStatusLabels: Record<GroupStatus, string> = {
  open: 'Offen',
  locked: 'Gesperrt',
  active: 'Aktiv',
  finished: 'Abgeschlossen',
}

function formatGroupTime(value: string) {
  return value.slice(0, 5)
}

export function AdminExamGroupsPage({ examId }: AdminExamGroupsPageProps) {
  const [exam, setExam] = useState<Exam | null>(null)
  const [groups, setGroups] = useState<ExamGroup[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [deletingGroupId, setDeletingGroupId] = useState<number | null>(null)
  const [groupName, setGroupName] = useState('')
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [reloadKey, setReloadKey] = useState(0)

  useEffect(() => {
    const controller = new AbortController()

    async function loadExamAndGroups() {
      try {
        const [examPayload, groupPayload] = await Promise.all([
          requestJson('/api/admin/exams', { signal: controller.signal }),
          requestJson(`/api/admin/exams/${examId}/groups`, { signal: controller.signal }),
        ])
        if (!Array.isArray(examPayload) || !examPayload.every(isExam)) {
          throw new Error('Die Prüfungsliste hat ein unerwartetes Format.')
        }
        if (!Array.isArray(groupPayload) || !groupPayload.every(isExamGroup)) {
          throw new Error('Die Gruppenliste hat ein unerwartetes Format.')
        }

        const selectedExam = examPayload.find((item) => item.id === examId)
        if (!selectedExam) {
          throw new Error('Die angeforderte Prüfung wurde nicht gefunden.')
        }
        if (groupPayload.some((group) => group.exam_id !== examId)) {
          throw new Error('Die Gruppenliste enthält Daten einer anderen Prüfung.')
        }

        if (!controller.signal.aborted) {
          setExam(selectedExam)
          setGroups(groupPayload)
        }
      } catch (loadError) {
        if (controller.signal.aborted) return
        setError(loadError instanceof Error ? loadError.message : 'Prüfung und Gruppen konnten nicht geladen werden.')
      } finally {
        if (!controller.signal.aborted) setIsLoading(false)
      }
    }

    void loadExamAndGroups()
    return () => controller.abort()
  }, [examId, reloadKey])

  async function createGroup(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const trimmedName = groupName.trim()
    if (!trimmedName) {
      setError('Bitte gib einen Gruppennamen ein.')
      return
    }

    setIsSubmitting(true)
    setError('')
    setNotice('')
    try {
      const payload = await requestJson(`/api/admin/exams/${examId}/groups`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ exam_id: examId, name: trimmedName }),
      })
      if (!isExamGroup(payload) || payload.exam_id !== examId) {
        throw new Error('Die Gruppe wurde mit einem unerwarteten Format beantwortet.')
      }
      setGroups((current) => [...current, payload])
      setGroupName('')
      setNotice(`Gruppe „${payload.name}“ wurde hinzugefügt.`)
    } catch (createError) {
      setError(createError instanceof Error ? createError.message : 'Gruppe konnte nicht angelegt werden.')
    } finally {
      setIsSubmitting(false)
    }
  }

  async function deleteGroup(group: ExamGroup) {
    setDeletingGroupId(group.id)
    setError('')
    setNotice('')
    try {
      await requestJson(`/api/admin/exams/${examId}/groups/${group.id}`, {
        method: 'DELETE',
      })
      setGroups((current) => current.filter((item) => item.id !== group.id))
      setNotice(`Gruppe „${group.name}“ wurde gelöscht.`)
    } catch (deleteError) {
      setError(deleteError instanceof Error ? deleteError.message : 'Gruppe konnte nicht gelöscht werden.')
    } finally {
      setDeletingGroupId(null)
    }
  }

  return (
    <main className="workspace admin-workspace">
      <a className="admin-back-link" href="/admin">← Alle Prüfungen</a>
      <div className="page-heading">
        <div>
          <h1>{exam?.title ?? 'Prüfungsgruppen'}</h1>
          <p className="page-description">
            {exam ? formatExamDate(exam.exam_date) : 'Gruppen für diese Prüfung verwalten.'}
          </p>
        </div>
        {exam && <span className="admin-summary">{groups.length} {groups.length === 1 ? 'Gruppe' : 'Gruppen'}</span>}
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

      {isLoading ? (
        <div className="role-placeholder"><p>Prüfung und Gruppen werden geladen …</p></div>
      ) : exam ? (
        <div className="admin-grid">
          <StandardLayout
            id="group-list"
            headingId="group-list-heading"
            title="Gruppen dieser Prüfung"
            description="Alle Gruppen und ihr aktueller Prüfungsstatus."
            count={groups.length}
            showMoreButton={false}
          >
            <div className="exam-list">
              {groups.length === 0 ? (
                <p className="admin-empty">Für diese Prüfung gibt es noch keine Gruppen.</p>
              ) : (
                groups.map((group) => {
                  const schedule = [group.start_time, group.end_time]
                    .filter((time): time is string => time !== null)
                    .map(formatGroupTime)
                    .join(' – ')
                  return (
                    <article className="exam-item group-item" key={group.id}>
                      <div className="exam-item-main">
                        <div className="exam-item-title-row">
                          <h3>{group.name}</h3>
                          <span className={`group-status group-status-${group.status}`}>
                            {groupStatusLabels[group.status]}
                          </span>
                        </div>
                        <p>{schedule || 'Keine Uhrzeit festgelegt'}</p>
                      </div>
                      <button
                        type="button"
                        className="button button-danger"
                        onClick={() => void deleteGroup(group)}
                        disabled={deletingGroupId !== null}
                      >
                        {deletingGroupId === group.id ? 'Wird gelöscht …' : 'Löschen'}
                      </button>
                    </article>
                  )
                })
              )}
            </div>
          </StandardLayout>

          <StandardLayout
            id="create-group"
            headingId="create-group-heading"
            title="Neue Gruppe"
            description="Füge eine Gruppe zu dieser Prüfung hinzu."
            showMoreButton={false}
          >
            <form className="admin-form" onSubmit={createGroup}>
              <div className="admin-field">
                <label htmlFor="group-name">Gruppenname</label>
                <input
                  id="group-name"
                  name="name"
                  type="text"
                  value={groupName}
                  onChange={(event) => setGroupName(event.target.value)}
                  placeholder="z. B. Gruppe 1"
                  maxLength={200}
                  required
                />
              </div>
              <button type="submit" className="button button-primary admin-submit" disabled={isSubmitting}>
                {isSubmitting ? 'Wird hinzugefügt …' : 'Gruppe hinzufügen'}
                {!isSubmitting && <span aria-hidden="true">→</span>}
              </button>
            </form>
          </StandardLayout>
        </div>
      ) : null}
    </main>
  )
}
