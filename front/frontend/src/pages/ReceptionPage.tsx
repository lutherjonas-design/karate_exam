import { useEffect, useMemo, useRef, useState } from 'react'
import type { FormEvent, KeyboardEvent } from 'react'
import type { Exam, ExamGroup } from '../api/admin'
import {
  createReceptionWalkIn,
  loadReceptionReferenceData,
  updateReceptionParticipant,
  type Belt,
  type ParticipantUpdate,
  type ReceptionRosterRow,
} from '../api/reception'

type ReceptionMode = 'check-in' | 'grouping'

function beltBackground(belt: Belt) {
  if (belt.colors.length === 0) return '#9b9693'
  if (belt.colors.length === 1) return belt.colors[0]
  return `linear-gradient(90deg, ${belt.colors.map((color, index) => {
    const start = (index / belt.colors.length) * 100
    const end = ((index + 1) / belt.colors.length) * 100
    return `${color} ${start}%, ${color} ${end}%`
  }).join(', ')})`
}

function InlineEditor({
  value,
  label,
  kind,
  disabled,
  onSave,
  onInvalid,
}: {
  value: string | number | null
  label: string
  kind: 'text' | 'number'
  disabled: boolean
  onSave: (value: string | number | null) => void
  onInvalid?: () => void
}) {
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState(value === null ? '' : String(value))
  const cancelEdit = useRef(false)

  function finishEditing() {
    setEditing(false)
    if (cancelEdit.current) {
      cancelEdit.current = false
      setDraft(value === null ? '' : String(value))
      return
    }
    if (kind === 'number') {
      if (draft.trim() === '') {
        if (value !== null) onSave(null)
        return
      }
      const parsed = Number(draft)
      if (!Number.isInteger(parsed) || parsed < 0) {
        setDraft(value === null ? '' : String(value))
        onInvalid?.()
        return
      }
      if (parsed !== value) onSave(parsed)
      return
    }

    const nextValue = draft === '' ? null : draft
    if (nextValue !== value) onSave(nextValue)
  }

  function handleKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === 'Enter') {
      event.preventDefault()
      event.currentTarget.blur()
    }
    if (event.key === 'Escape') {
      cancelEdit.current = true
      event.currentTarget.blur()
    }
  }

  if (!editing) {
    return (
      <button
        type="button"
        className="reception-inline-value"
        aria-label={`${label} bearbeiten`}
        disabled={disabled}
        onClick={() => setEditing(true)}
      >
        {value === null || value === '' ? <span className="reception-muted">—</span> : value}
      </button>
    )
  }

  return (
    <input
      autoFocus
      className="reception-cell-input"
      type={kind === 'number' ? 'number' : 'text'}
      min={kind === 'number' ? 0 : undefined}
      step={kind === 'number' ? 1 : undefined}
      aria-label={label}
      disabled={disabled}
      value={draft}
      onChange={(event) => setDraft(event.target.value)}
      onBlur={finishEditing}
      onKeyDown={handleKeyDown}
    />
  )
}

function TogglePill({
  label,
  value,
  disabled,
  onClick,
}: {
  label: string
  value: boolean
  disabled: boolean
  onClick: () => void
}) {
  return (
    <button
      type="button"
      className={`reception-toggle${value ? ' reception-toggle-on' : ''}`}
      aria-label={`${label}: ${value ? 'Ja' : 'Nein'}`}
      aria-pressed={value}
      disabled={disabled}
      onClick={onClick}
    >
      {value ? 'Ja' : 'Nein'}
    </button>
  )
}

function sortParticipants(rows: ReceptionRosterRow[]) {
  return [...rows].sort((a, b) =>
    `${a.student.last_name} ${a.student.first_name}`.localeCompare(
      `${b.student.last_name} ${b.student.first_name}`,
      'de',
    ),
  )
}

export function ReceptionPage() {
  const [exam, setExam] = useState<Exam | null>(null)
  const [groups, setGroups] = useState<ExamGroup[]>([])
  const [belts, setBelts] = useState<Belt[]>([])
  const [participants, setParticipants] = useState<ReceptionRosterRow[]>([])
  const [mode, setMode] = useState<ReceptionMode>('check-in')
  const [selectedBelt, setSelectedBelt] = useState<number | null>(null)
  const [search, setSearch] = useState('')
  const [groupFilter, setGroupFilter] = useState('all')
  const [loading, setLoading] = useState(true)
  const [savingIds, setSavingIds] = useState<Set<number>>(() => new Set())
  const [walkInPending, setWalkInPending] = useState(false)
  const [walkInFirstName, setWalkInFirstName] = useState('')
  const [walkInLastName, setWalkInLastName] = useState('')
  const [walkInBelt, setWalkInBelt] = useState('')
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [reloadKey, setReloadKey] = useState(0)

  useEffect(() => {
    const controller = new AbortController()

    async function load() {
      setLoading(true)
      setError('')
      try {
        const data = await loadReceptionReferenceData(controller.signal)
        if (!controller.signal.aborted) {
          setExam(data.exam)
          setGroups(data.groups)
          setBelts(data.belts)
          setParticipants(sortParticipants(data.participants))
          setWalkInBelt(String(data.belts[0]?.int_value ?? ''))
        }
      } catch (loadError) {
        if (controller.signal.aborted) return
        setError(loadError instanceof Error ? loadError.message : 'Anmeldedaten konnten nicht geladen werden.')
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
  const filteredParticipants = useMemo(() => {
    const normalizedSearch = search.trim().toLocaleLowerCase('de')
    return participants.filter(({ participant, student }) => {
      if (normalizedSearch && !`${student.first_name} ${student.last_name}`.toLocaleLowerCase('de').includes(normalizedSearch)) {
        return false
      }
      if (groupFilter === 'none' && participant.group_id !== null) return false
      if (groupFilter !== 'all' && groupFilter !== 'none' && participant.group_id !== Number(groupFilter)) {
        return false
      }
      if (mode === 'grouping' && selectedBelt !== null) {
        return participant.group_id === null && participant.target_belt === selectedBelt
      }
      return true
    })
  }, [groupFilter, mode, participants, search, selectedBelt])

  async function saveParticipantField(participantId: number, update: ParticipantUpdate) {
    setError('')
    setNotice('')
    setSavingIds((current) => new Set(current).add(participantId))
    try {
      const updatedRow = await updateReceptionParticipant(participantId, update)
      setParticipants((current) =>
        sortParticipants(current.map((row) => (
          row.participant.id === participantId ? updatedRow : row
        ))),
      )
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : 'Die Änderung konnte nicht gespeichert werden.')
    } finally {
      setSavingIds((current) => {
        const next = new Set(current)
        next.delete(participantId)
        return next
      })
    }
  }

  async function addWalkIn(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!exam) return
    const firstName = walkInFirstName.trim()
    const lastName = walkInLastName.trim()
    const targetBelt = Number(walkInBelt)
    if (!firstName || !lastName || !Number.isInteger(targetBelt)) {
      setError('Bitte Vorname, Nachname und Gürtel für den Walk-in angeben.')
      return
    }

    setWalkInPending(true)
    setError('')
    setNotice('')
    try {
      const participant = await createReceptionWalkIn(exam.id, firstName, lastName, targetBelt)
      const newRow: ReceptionRosterRow = {
        participant,
        student: {
          id: participant.student_id,
          first_name: firstName,
          last_name: lastName,
        },
      }
      setParticipants((current) => sortParticipants([...current, newRow]))
      setWalkInFirstName('')
      setWalkInLastName('')
      setNotice(`${firstName} ${lastName} wurde als Walk-in hinzugefügt.`)
    } catch (createError) {
      setError(createError instanceof Error ? createError.message : 'Walk-in konnte nicht hinzugefügt werden.')
    } finally {
      setWalkInPending(false)
    }
  }

  function changeMode(nextMode: ReceptionMode) {
    setMode(nextMode)
    if (nextMode === 'check-in') setSelectedBelt(null)
  }

  function renderBeltSelect(
    value: number,
    onChange: (value: number) => void,
    label: string,
    disabled: boolean,
  ) {
    const belt = beltByValue.get(value)
    return (
      <div className="reception-belt-select">
        <span
          className="reception-belt-swatch"
          style={{ background: belt ? beltBackground(belt) : undefined }}
          aria-hidden="true"
        />
        <select
          aria-label={label}
          value={value}
          disabled={disabled}
          onChange={(event) => onChange(Number(event.target.value))}
        >
          {belts.map((option) => (
            <option key={option.int_value} value={option.int_value}>
              {option.color_name} · {option.str_value}
            </option>
          ))}
        </select>
      </div>
    )
  }

  return (
    <main className="workspace reception-workspace">
      <div className="page-heading role-page-heading">
        <div>
          <div className="eyebrow"><span className="status-dot" /> GÜRTELPRÜFUNG · ARBEITSBEREICH</div>
          <h1>Anmeldung</h1>
          <p className="page-description">
            {exam ? `${exam.title} · Teilnehmende, Check-in und Gruppenzuteilung verwalten.` : 'Teilnehmende verwalten.'}
          </p>
        </div>
        <span className="reception-count">{filteredParticipants.length} Teilnehmende</span>
      </div>

      {(error || notice) && (
        <div className={`admin-message ${error ? 'admin-message-error' : 'admin-message-success'}`} role={error ? 'alert' : 'status'}>
          <span>{error || notice}</span>
          {error && (
            <button
              type="button"
              className="text-button"
              onClick={() => {
                setError('')
                setReloadKey((current) => current + 1)
              }}
            >
              Erneut laden
            </button>
          )}
        </div>
      )}

      <section className="reception-controls" aria-label="Teilnehmende filtern">
        <div className="reception-mode-row">
          <div className="reception-mode-switch" role="group" aria-label="Anmeldemodus">
            <button
              type="button"
              className={mode === 'check-in' ? 'reception-mode-active' : ''}
              aria-pressed={mode === 'check-in'}
              onClick={() => changeMode('check-in')}
            >
              Check-In Modus
            </button>
            <button
              type="button"
              className={mode === 'grouping' ? 'reception-mode-active' : ''}
              aria-pressed={mode === 'grouping'}
              onClick={() => changeMode('grouping')}
            >
              Gruppenzuteilung (nach Gürtel)
            </button>
          </div>
          <div className="reception-filter-fields">
            <label className="reception-search">
              <span className="sr-only">Teilnehmende suchen</span>
              <span aria-hidden="true">⌕</span>
              <input
                type="search"
                placeholder="Name suchen …"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
              />
            </label>
            <label className="reception-group-filter">
              <span>Gruppe</span>
              <select value={groupFilter} onChange={(event) => setGroupFilter(event.target.value)}>
                <option value="all">Alle</option>
                <option value="none">Ohne Gruppe</option>
                {groups.map((group) => (
                  <option key={group.id} value={group.id}>{group.name}</option>
                ))}
              </select>
            </label>
          </div>
        </div>

        {mode === 'grouping' && (
          <div className="reception-belt-filters" aria-label="Gürtel auswählen">
            <button
              type="button"
              className={`reception-belt-pill reception-belt-pill-all${selectedBelt === null ? ' reception-belt-pill-active' : ''}`}
              aria-pressed={selectedBelt === null}
              onClick={() => setSelectedBelt(null)}
            >
              Alle ohne Gruppe
              <span className="reception-unassigned-count">
                {participants.filter((row) => row.participant.group_id === null).length}
              </span>
            </button>
            {belts.map((belt) => {
              const count = participants.filter((row) =>
                row.participant.group_id === null && row.participant.target_belt === belt.int_value,
              ).length
              return (
                <button
                  type="button"
                  key={belt.int_value}
                  className={`reception-belt-pill${selectedBelt === belt.int_value ? ' reception-belt-pill-active' : ''}`}
                  aria-pressed={selectedBelt === belt.int_value}
                  onClick={() => setSelectedBelt(belt.int_value)}
                >
                  <span
                    className="reception-belt-pill-swatch"
                    style={{ background: beltBackground(belt) }}
                    aria-hidden="true"
                  />
                  <span>{belt.color_name}</span>
                  <span className="reception-belt-short">{belt.str_value}</span>
                  <span className="reception-unassigned-count">{count}</span>
                </button>
              )
            })}
          </div>
        )}
      </section>

      <section className="reception-table-section" aria-label="Anmeldeliste">
        <div className="reception-table-scroll">
          <table className="reception-table">
            <thead>
              <tr>
                <th scope="col">Name</th>
                <th scope="col">Gürtel</th>
                <th scope="col">Gruppe</th>
                <th scope="col">Gürtellänge</th>
                <th scope="col">Anwesend</th>
                <th scope="col">Foto</th>
                <th scope="col">Bezahlt</th>
                <th scope="col">DKV</th>
                <th scope="col">Pass</th>
                <th scope="col">Notizen</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td className="reception-empty" colSpan={10}>Anmeldedaten werden geladen …</td></tr>
              ) : filteredParticipants.length === 0 ? (
                <tr><td className="reception-empty" colSpan={10}>Keine Teilnehmenden für diesen Filter gefunden.</td></tr>
              ) : filteredParticipants.map(({ participant, student }) => {
                const disabled = savingIds.has(participant.id) || loading
                const currentBelt = beltByValue.get(participant.target_belt)
                return (
                  <tr key={participant.id}>
                    <td className="reception-name-cell">
                      <strong>{student.first_name} {student.last_name}</strong>
                      {savingIds.has(participant.id) && <span className="reception-saving">Speichert …</span>}
                    </td>
                    <td>
                      {renderBeltSelect(
                        participant.target_belt,
                        (value) => void saveParticipantField(participant.id, { target_belt: value }),
                        `Gürtel für ${student.first_name} ${student.last_name}`,
                        disabled,
                      )}
                      {currentBelt && <span className="sr-only">{currentBelt.color_name} — {currentBelt.str_value}</span>}
                    </td>
                    <td>
                      <select
                        className="reception-cell-select"
                        aria-label={`Gruppe für ${student.first_name} ${student.last_name}`}
                        value={participant.group_id ?? ''}
                        disabled={disabled}
                        onChange={(event) => {
                          const groupId = event.target.value === '' ? null : Number(event.target.value)
                          void saveParticipantField(participant.id, { group_id: groupId })
                        }}
                      >
                        <option value="">Ohne Gruppe</option>
                        {groups.map((group) => (
                          <option key={group.id} value={group.id} disabled={group.status !== 'open'}>
                            {group.name}{group.status !== 'open' ? ' · gesperrt' : ''}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td>
                      <InlineEditor
                        key={`${participant.id}-belt-length-${participant.belt_length ?? ''}`}
                        value={participant.belt_length}
                        label={`Gürtellänge für ${student.first_name} ${student.last_name}`}
                        kind="number"
                        disabled={disabled}
                        onInvalid={() => setError('Gürtellänge muss eine nichtnegative ganze Zahl sein.')}
                        onSave={(value) => {
                          if (typeof value === 'number' || value === null) {
                            void saveParticipantField(participant.id, { belt_length: value })
                          }
                        }}
                      />
                    </td>
                    <td>
                      <TogglePill
                        label="Anwesend"
                        value={participant.is_present}
                        disabled={disabled}
                        onClick={() => void saveParticipantField(participant.id, { is_present: !participant.is_present })}
                      />
                    </td>
                    <td>
                      <TogglePill
                        label="Foto"
                        value={participant.photo_permission}
                        disabled={disabled}
                        onClick={() => void saveParticipantField(participant.id, { photo_permission: !participant.photo_permission })}
                      />
                    </td>
                    <td>
                      <TogglePill
                        label="Bezahlt"
                        value={participant.paid}
                        disabled={disabled}
                        onClick={() => void saveParticipantField(participant.id, { paid: !participant.paid })}
                      />
                    </td>
                    <td>
                      <TogglePill
                        label="DKV"
                        value={participant.dkv_registered}
                        disabled={disabled}
                        onClick={() => void saveParticipantField(participant.id, { dkv_registered: !participant.dkv_registered })}
                      />
                    </td>
                    <td>
                      <TogglePill
                        label="Pass"
                        value={participant.pass_present}
                        disabled={disabled}
                        onClick={() => void saveParticipantField(participant.id, { pass_present: !participant.pass_present })}
                      />
                    </td>
                    <td>
                      <InlineEditor
                        key={`${participant.id}-notes-${participant.notes ?? ''}`}
                        value={participant.notes}
                        label={`Notizen für ${student.first_name} ${student.last_name}`}
                        kind="text"
                        disabled={disabled}
                        onSave={(value) => {
                          if (typeof value === 'string' || value === null) {
                            void saveParticipantField(participant.id, { notes: value })
                          }
                        }}
                      />
                    </td>
                  </tr>
                )
              })}
            </tbody>
            <tfoot>
              <tr className="reception-walk-in-row">
                <td>
                  <form id="walk-in-form" onSubmit={(event) => void addWalkIn(event)}>
                    <label className="sr-only" htmlFor="walk-in-first-name">Vorname</label>
                    <input
                      id="walk-in-first-name"
                      type="text"
                      placeholder="Vorname"
                      value={walkInFirstName}
                      required
                      onChange={(event) => setWalkInFirstName(event.target.value)}
                    />
                  </form>
                </td>
                <td>
                  <label className="sr-only" htmlFor="walk-in-last-name">Nachname</label>
                  <input
                    id="walk-in-last-name"
                    form="walk-in-form"
                    type="text"
                    placeholder="Nachname"
                    value={walkInLastName}
                    required
                    onChange={(event) => setWalkInLastName(event.target.value)}
                  />
                </td>
                <td>
                  <label className="sr-only" htmlFor="walk-in-belt">Gürtel</label>
                  <select
                    id="walk-in-belt"
                    form="walk-in-form"
                    value={walkInBelt}
                    required
                    disabled={belts.length === 0}
                    onChange={(event) => setWalkInBelt(event.target.value)}
                  >
                    {belts.map((belt) => (
                      <option key={belt.int_value} value={belt.int_value}>
                        {belt.color_name} · {belt.str_value}
                      </option>
                    ))}
                  </select>
                </td>
                <td colSpan={6} className="reception-walk-in-hint">
                  Neue Anmeldung ohne Gruppe · wird der aktiven Prüfung hinzugefügt
                </td>
                <td>
                  <button
                    type="submit"
                    className="reception-add-button"
                    form="walk-in-form"
                    disabled={walkInPending || loading || !exam}
                  >
                    {walkInPending ? 'Wird hinzugefügt …' : 'Hinzufügen'}
                  </button>
                </td>
              </tr>
            </tfoot>
          </table>
        </div>
      </section>
    </main>
  )
}
