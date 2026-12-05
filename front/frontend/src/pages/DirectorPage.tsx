import { useEffect, useMemo, useState } from 'react'
import { formatExamDate, type ExamGroup, type GroupStatus } from '../api/admin'
import {
  loadDirectorBelts,
  loadDirectorExamGroups,
  loadDirectorParticipants,
  updateDirectorGroup,
  updateDirectorParticipantTable,
  type DirectorRosterRow,
} from '../api/director'
import type { Belt } from '../api/reception'

const groupStatusLabels: Record<GroupStatus, string> = {
  open: 'Offen',
  locked: 'Gesperrt',
  active: 'Aktiv',
  finished: 'Abgeschlossen',
}

const tableCountKey = 'director-table-count'

function readTableCount() {
  const saved = Number(localStorage.getItem(tableCountKey))
  return Number.isInteger(saved) && saved >= 1 && saved <= 5 ? saved : 2
}

function formatGroupTime(value: string) {
  return value.slice(0, 5)
}

function beltBackground(belt: Belt) {
  if (belt.colors.length === 0) return '#9b9693'
  if (belt.colors.length === 1) return belt.colors[0]
  return `linear-gradient(90deg, ${belt.colors.map((color, index) => {
    const start = (index / belt.colors.length) * 100
    const end = ((index + 1) / belt.colors.length) * 100
    return `${color} ${start}%, ${color} ${end}%`
  }).join(', ')})`
}

function sortParticipants(rows: DirectorRosterRow[]) {
  return [...rows].sort(
    (a, b) => b.participant.target_belt - a.participant.target_belt,
  )
}

type GroupAction = 'lock' | 'active' | 'unlock' | 'sync-scores'

const groupActions: { action: GroupAction; label: string }[] = [
  { action: 'lock', label: 'Sperren' },
  { action: 'active', label: 'Aktiv setzen' },
  { action: 'unlock', label: 'Entsperren' },
  { action: 'sync-scores', label: 'Punkte sync' },
]

export function DirectorPage() {
  const [examTitle, setExamTitle] = useState('')
  const [examDate, setExamDate] = useState('')
  const [groups, setGroups] = useState<ExamGroup[]>([])
  const [participants, setParticipants] = useState<DirectorRosterRow[]>([])
  const [belts, setBelts] = useState<Belt[]>([])
  const [selectedGroupId, setSelectedGroupId] = useState<number | null>(null)
  const [tableCount, setTableCount] = useState(readTableCount)
  const [loading, setLoading] = useState(true)
  const [busyAction, setBusyAction] = useState<{ groupId: number; action: GroupAction } | null>(null)
  const [savingParticipantIds, setSavingParticipantIds] = useState<Set<number>>(() => new Set())
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [reloadKey, setReloadKey] = useState(0)

  useEffect(() => {
    localStorage.setItem(tableCountKey, String(tableCount))
  }, [tableCount])

  useEffect(() => {
    const controller = new AbortController()

    async function load() {
      setLoading(true)
      setError('')
      try {
        const [examGroups, roster, beltList] = await Promise.all([
          loadDirectorExamGroups(controller.signal),
          loadDirectorParticipants(controller.signal),
          loadDirectorBelts(controller.signal),
        ])
        if (controller.signal.aborted) return
        setExamTitle(examGroups.exam.title)
        setExamDate(examGroups.exam.exam_date)
        setGroups(examGroups.groups)
        setParticipants(sortParticipants(roster))
        setBelts(beltList)
        const activeGroup = examGroups.groups.find((group) => group.status === 'active')
        setSelectedGroupId(activeGroup?.id ?? examGroups.groups[0]?.id ?? null)
      } catch (loadError) {
        if (controller.signal.aborted) return
        setError(loadError instanceof Error ? loadError.message : 'Prüfungsdaten konnten nicht geladen werden.')
      } finally {
        if (!controller.signal.aborted) setLoading(false)
      }
    }

    void load()
    return () => controller.abort()
  }, [reloadKey])

  const beltByValue = useMemo(
    () => new Map(belts.map((belt) => [belt.int_value, belt])),
    [belts],
  )
  const tableCounts = useMemo(
    () => Array.from({ length: tableCount }, (_, index) =>
      participants.filter(({ participant }) => participant.table_number === index + 1).length,
    ),
    [participants, tableCount],
  )
  const unassignedCount = participants.filter(
    ({ participant }) => participant.table_number === null,
  ).length
  const activeGroup = groups.find((group) => group.status === 'active')

  async function runGroupAction(group: ExamGroup, action: GroupAction) {
    setBusyAction({ groupId: group.id, action })
    setError('')
    setNotice('')
    try {
      await updateDirectorGroup(group.id, action)
      const [examGroups, roster] = await Promise.all([
        loadDirectorExamGroups(),
        loadDirectorParticipants(),
      ])
      setGroups(examGroups.groups)
      setParticipants(sortParticipants(roster))
      const nextActiveGroup = examGroups.groups.find((item) => item.status === 'active')
      setSelectedGroupId(nextActiveGroup?.id ?? group.id)
      setNotice(
        action === 'sync-scores'
          ? `Punkte für „${group.name}“ wurden synchronisiert.`
          : `„${group.name}“ wurde aktualisiert.`,
      )
    } catch (actionError) {
      setError(actionError instanceof Error ? actionError.message : 'Die Gruppenaktion ist fehlgeschlagen.')
    } finally {
      setBusyAction(null)
    }
  }

  async function assignTable(row: DirectorRosterRow, tableNumber: number | null) {
    const participantId = row.participant.id
    if (row.participant.table_number === tableNumber || savingParticipantIds.has(participantId)) return

    const previousTable = row.participant.table_number
    setError('')
    setNotice('')
    setParticipants((current) => current.map((item) =>
      item.participant.id === participantId
        ? { ...item, participant: { ...item.participant, table_number: tableNumber } }
        : item,
    ))
    setSavingParticipantIds((current) => new Set(current).add(participantId))
    try {
      const updatedParticipant = await updateDirectorParticipantTable(participantId, tableNumber)
      setParticipants((current) => current.map((item) =>
        item.participant.id === participantId
          ? { ...item, participant: { ...item.participant, table_number: updatedParticipant.table_number } }
          : item,
      ))
    } catch (saveError) {
      setParticipants((current) => current.map((item) =>
        item.participant.id === participantId &&
        item.participant.table_number === tableNumber
          ? { ...item, participant: { ...item.participant, table_number: previousTable } }
          : item,
      ))
      setError(saveError instanceof Error ? saveError.message : 'Die Tischzuweisung konnte nicht gespeichert werden.')
    } finally {
      setSavingParticipantIds((current) => {
        const next = new Set(current)
        next.delete(participantId)
        return next
      })
    }
  }

  return (
    <main className="workspace director-workspace">
      <div className="page-heading role-page-heading">
        <div>
          <div className="eyebrow"><span className="status-dot" /> GÜRTELPRÜFUNG · ARBEITSBEREICH</div>
          <h1>Prüfungsleitung</h1>
          <p className="page-description">
            {examTitle
              ? `${examTitle}${examDate ? ` · ${formatExamDate(examDate)}` : ''}`
              : 'Prüfung und Teilnehmende koordinieren.'}
          </p>
        </div>
        <label className="director-table-count">
          <span>Anzahl Tische</span>
          <input
            type="number"
            min={1}
            max={5}
            step={1}
            value={tableCount}
            aria-label="Anzahl Tische"
            onChange={(event) => {
              const next = Number(event.target.value)
              if (Number.isInteger(next) && next >= 1 && next <= 5) setTableCount(next)
            }}
          />
        </label>
      </div>

      {(error || notice) && (
        <div className={`admin-message ${error ? 'admin-message-error' : 'admin-message-success'}`} role={error ? 'alert' : 'status'}>
          <span>{error || notice}</span>
          {error && (
            <button type="button" className="text-button" onClick={() => setReloadKey((current) => current + 1)}>
              Erneut laden
            </button>
          )}
        </div>
      )}

      <section className="director-section" aria-labelledby="director-groups-heading">
        <header className="director-section-heading">
          <div>
            <span className="section-eyebrow">Prüfungstag</span>
            <h2 id="director-groups-heading">Gruppen &amp; Status</h2>
          </div>
          {examTitle && <span className="director-exam-title">{examTitle}</span>}
        </header>
        {loading ? (
          <p className="director-empty">Prüfung und Gruppen werden geladen …</p>
        ) : groups.length === 0 ? (
          <p className="director-empty">Für diese Prüfung gibt es noch keine Gruppen.</p>
        ) : (
          <div className="director-group-list">
            {groups.map((group) => {
              const schedule = [group.start_time, group.end_time]
                .filter((time): time is string => time !== null)
                .map(formatGroupTime)
                .join(' – ')
              const selected = selectedGroupId === group.id
              return (
                <article
                  className={`director-group-card${selected ? ' director-group-card-selected' : ''}`}
                  key={group.id}
                >
                  <button
                    type="button"
                    className="director-group-select"
                    aria-pressed={selected}
                    onClick={() => setSelectedGroupId(group.id)}
                  >
                    <span className="director-group-title-row">
                      <strong>{group.name}</strong>
                      <span className={`group-status group-status-${group.status}`}>
                        {groupStatusLabels[group.status]}
                      </span>
                    </span>
                    <span className="director-group-time">{schedule || 'Keine Uhrzeit festgelegt'}</span>
                  </button>
                  <div className="director-group-actions" aria-label={`Aktionen für ${group.name}`}>
                    {groupActions.map(({ action, label }) => {
                      const isBusy = busyAction?.groupId === group.id && busyAction.action === action
                      return (
                        <button
                          type="button"
                          className={`director-action-button${action === 'active' ? ' director-action-primary' : ''}`}
                          key={action}
                          disabled={busyAction !== null}
                          onClick={() => void runGroupAction(group, action)}
                        >
                          {isBusy ? 'Wird ausgeführt …' : label}
                        </button>
                      )
                    })}
                  </div>
                </article>
              )
            })}
          </div>
        )}
      </section>

      <section className="director-section director-roster-section" aria-labelledby="director-roster-heading">
        <header className="director-section-heading director-roster-heading">
          <div>
            <span className="section-eyebrow">Tischverteilung</span>
            <h2 id="director-roster-heading">Aktive Gruppe</h2>
            <p>{activeGroup ? activeGroup.name : 'Keine Gruppe aktiv'}</p>
          </div>
          <span className="count-badge">{participants.length} Teilnehmende</span>
        </header>

        <div className="director-summary" aria-label="Tischbelegung">
          <div className="director-summary-item">
            <span>Ohne Tisch</span>
            <strong>{unassignedCount}</strong>
          </div>
          {tableCounts.map((count, index) => (
            <div className="director-summary-item" key={index + 1}>
              <span>Tisch {index + 1}</span>
              <strong>{count}</strong>
            </div>
          ))}
        </div>

        {loading ? (
          <p className="director-empty">Teilnehmende werden geladen …</p>
        ) : participants.length === 0 ? (
          <p className="director-empty">In der aktiven Gruppe sind keine Teilnehmenden.</p>
        ) : (
          <div className="director-table-scroll">
            <table className="director-table">
              <thead>
                <tr>
                  <th scope="col">Name</th>
                  <th scope="col">Gürtel</th>
                  <th scope="col">Anwesend</th>
                  <th scope="col">Tisch zuweisen</th>
                </tr>
              </thead>
              <tbody>
                {participants.map((row) => {
                  const { participant } = row
                  const belt = beltByValue.get(participant.target_belt)
                  const isSaving = savingParticipantIds.has(participant.id)
                  return (
                    <tr className={!participant.is_present ? 'director-participant-absent' : ''} key={participant.id}>
                      <td className="director-participant-name">
                        {row.student.first_name} {row.student.last_name}
                      </td>
                      <td>
                        {belt ? (
                          <span className="director-belt-badge">
                            <span
                              className="director-belt-swatch"
                              style={{ background: beltBackground(belt) }}
                              aria-hidden="true"
                            />
                            {belt.color_name}
                          </span>
                        ) : (
                          <span className="director-belt-badge">Unbekannter Gürtel</span>
                        )}
                      </td>
                      <td>
                        <span className={`director-presence${participant.is_present ? ' director-presence-yes' : ' director-presence-no'}`}>
                          <span aria-hidden="true">{participant.is_present ? '●' : '○'}</span>
                          {participant.is_present ? 'Ja' : 'Nein'}
                        </span>
                      </td>
                      <td>
                        <div className="director-table-buttons" role="group" aria-label={`Tisch für ${row.student.first_name} ${row.student.last_name}`}>
                          {[null, ...Array.from({ length: tableCount }, (_, index) => index + 1)].map((tableNumber) => {
                            const label = tableNumber === null ? 'Ohne' : String(tableNumber)
                            const selected = participant.table_number === tableNumber
                            return (
                              <button
                                type="button"
                                className={selected ? 'director-table-button director-table-button-selected' : 'director-table-button'}
                                key={label}
                                disabled={isSaving}
                                aria-pressed={selected}
                                aria-label={tableNumber === null ? 'Ohne Tisch' : `Tisch ${tableNumber}`}
                                onClick={() => void assignTable(row, tableNumber)}
                              >
                                {label}
                              </button>
                            )
                          })}
                        </div>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </main>
  )
}
