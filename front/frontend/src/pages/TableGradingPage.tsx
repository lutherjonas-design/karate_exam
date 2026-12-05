import { useCallback, useEffect, useRef, useState } from 'react'
import type { CSSProperties } from 'react'
import {
  loadTableData,
  updateTablePassed,
  updateTableScore,
  type ExamProgramItem,
  type TableRosterRow,
} from '../api/table'
import type { Belt } from '../api/reception'
import './TableGradingPage.css'

type PendingChange = (
  | { kind: 'score'; scoreId: number; points: number | null }
  | { kind: 'passed'; participantId: number; passed: boolean }
) & { key: string; revision: string }

type PendingChangeDraft =
  | { kind: 'score'; scoreId: number; points: number | null }
  | { kind: 'passed'; participantId: number; passed: boolean }

interface GradingState {
  roster: TableRosterRow[]
  belts: Belt[]
  programs: ExamProgramItem[]
}

interface StoredQueue {
  queue: PendingChange[]
  error: string
}

function isPendingChange(value: unknown): value is PendingChange {
  if (typeof value !== 'object' || value === null) return false
  const change = value as Record<string, unknown>
  return (
    typeof change.key === 'string' &&
    typeof change.revision === 'string' &&
    ((change.kind === 'score' &&
      Number.isInteger(change.scoreId) &&
      (change.points === null || typeof change.points === 'number')) ||
      (change.kind === 'passed' &&
        Number.isInteger(change.participantId) &&
        typeof change.passed === 'boolean'))
  )
}

function readQueue(tableNumber: number): StoredQueue {
  try {
    const stored = localStorage.getItem(`table-grading-queue-v1:${tableNumber}`)
    if (!stored) return { queue: [], error: '' }
    const parsed: unknown = JSON.parse(stored)
    if (!Array.isArray(parsed) || !parsed.every(isPendingChange)) {
      return { queue: [], error: 'Die Offline-Warteschlange konnte nicht gelesen werden.' }
    }
    return { queue: parsed, error: '' }
  } catch {
    return { queue: [], error: 'Der lokale Speicher ist nicht verfügbar.' }
  }
}

function operationKey(change: PendingChangeDraft) {
  return change.kind === 'score' ? `score:${change.scoreId}` : `passed:${change.participantId}`
}

function applyPendingChanges(
  roster: TableRosterRow[],
  queue: PendingChange[],
): TableRosterRow[] {
  const scores = new Map(
    queue.filter((change) => change.kind === 'score').map((change) => [change.scoreId, change]),
  )
  const passed = new Map(
    queue.filter((change) => change.kind === 'passed').map((change) => [change.participantId, change]),
  )

  return roster.map((row) => ({
    ...row,
    participant: {
      ...row.participant,
      passed: passed.get(row.participant.id)?.passed ?? row.participant.passed,
    },
    tasks: row.tasks.map((score) => {
      const change = scores.get(score.id)
      return change?.kind === 'score' ? { ...score, points: change.points } : score
    }),
  }))
}

function createChangeId() {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`
}

function aspectLabel(aspect: string) {
  if (!aspect.includes('|')) return aspect
  const parts = aspect.split('|')
  return parts.at(-1)?.trim() || parts.at(-2)?.trim() || aspect
}

function beltBackground(belt: Belt) {
  return belt.colors.length > 1
    ? `linear-gradient(90deg, ${belt.colors.join(', ')})`
    : belt.colors[0] ?? '#64748b'
}

function groupedPrograms(programs: ExamProgramItem[]) {
  const groups = new Map<string, ExamProgramItem[]>()
  for (const program of programs) {
    const rows = groups.get(program.pillar) ?? []
    rows.push(program)
    groups.set(program.pillar, rows)
  }
  return [...groups.entries()]
}

function getInitiallyCollapsedPillars(
  roster: TableRosterRow[],
  programs: ExamProgramItem[],
) {
  const collapsed = new Set<string>()
  const targetBelts = new Set(roster.map((row) => row.participant.target_belt))

  for (const targetBelt of targetBelts) {
    const beltPillars = groupedPrograms(
      programs.filter((program) => program.target_belt === targetBelt),
    )
    for (const [pillar] of beltPillars.slice(1)) {
      collapsed.add(`${targetBelt}:${pillar}`)
    }
  }

  return collapsed
}

function sumPointsForPrograms(
  participant: TableRosterRow,
  programIds: ReadonlySet<number>,
) {
  return participant.tasks.reduce(
    (total, task) => programIds.has(task.exam_program_id) ? total + (task.points ?? 0) : total,
    0,
  )
}

const scoreInputSelector = 'input[type="text"][inputmode="numeric"]'

function focusVerticalNeighbor(input: HTMLInputElement, direction: -1 | 1) {
  const cell = input.closest('td')
  const currentRow = cell?.parentElement
  if (!cell || !currentRow) return

  let row = direction === 1 ? currentRow.nextElementSibling : currentRow.previousElementSibling
  while (row) {
    const neighbor = row.children
      .item(cell.cellIndex)
      ?.querySelector<HTMLInputElement>(scoreInputSelector)
    if (neighbor) {
      neighbor.focus()
      return
    }
    row = direction === 1 ? row.nextElementSibling : row.previousElementSibling
  }
}

function focusHorizontalNeighbor(input: HTMLInputElement, direction: -1 | 1) {
  const cell = input.closest('td')
  const row = cell?.parentElement
  if (!cell || !row) return false

  const neighbor = row.children
    .item(cell.cellIndex + direction)
    ?.querySelector<HTMLInputElement>(scoreInputSelector)
  if (!neighbor) return false
  neighbor.focus()
  return true
}

function TableBeltMatrix({
  tableNumber,
  belt,
  participants,
  programs,
  collapsedPillars,
  onTogglePillar,
  onScoreChange,
  onPassedChange,
}: {
  tableNumber: number
  belt: Belt | undefined
  participants: TableRosterRow[]
  programs: ExamProgramItem[]
  collapsedPillars: Set<string>
  onTogglePillar: (key: string) => void
  onScoreChange: (scoreId: number, points: number | null) => void
  onPassedChange: (participantId: number, passed: boolean) => void
}) {
  const beltName = belt?.color_name ?? belt?.str_value ?? 'Unbekannter Gürtel'
  const beltStyle = {
    '--belt-stripe': belt ? beltBackground(belt) : '#64748b',
  } as CSSProperties
  const rowsByPillar = groupedPrograms(programs)
  const allProgramIds = new Set(programs.map((program) => program.id))
  const overallPassingTarget =
    programs.filter((program) => program.pillar !== 'Einsatz/Wille').length * 2

  return (
    <section className="grading-belt-block" aria-label={`${beltName} · Tisch ${tableNumber}`}>
      <header className="grading-belt-banner" style={beltStyle}>
        <div>
          <span className="grading-belt-label">PRÜFUNGSZIEL</span>
          <h2>{beltName}</h2>
        </div>
        <span className="grading-belt-count">
          {participants.length} {participants.length === 1 ? 'Prüfling' : 'Prüflinge'}
        </span>
      </header>

      <div className="grading-matrix-scroll">
        <table
          className="grading-table"
          style={{ minWidth: `${250 + participants.length * 118}px` }}
        >
          <thead>
            <tr className="grading-student-header">
              <th className="grading-aspect-heading" scope="col">
                Gesamt ({overallPassingTarget})
              </th>
              {participants.map((row) => {
                const { participant, student } = row
                const total = sumPointsForPrograms(row, allProgramIds)
                return (
                <th className="grading-student-heading" scope="col" key={participant.id}>
                  <span className="grading-student-name">
                    {student.first_name} {student.last_name}
                  </span>
                  <button
                    type="button"
                    className={`grading-passed-toggle${participant.passed ? ' is-passed' : ''}`}
                    onClick={() => onPassedChange(participant.id, participant.passed !== true)}
                    aria-pressed={participant.passed === true}
                    aria-label={`${student.first_name} ${student.last_name}: ${participant.passed ? 'Bestanden zurücksetzen' : 'Bestanden setzen'}`}
                  >
                    <span aria-hidden="true">{participant.passed ? '✓' : '○'}</span>
                    Bestanden
                  </button>
                  <span
                    className={`grading-points-summary${total >= overallPassingTarget ? ' is-passing' : ''}`}
                    aria-label={`Gesamtpunkte ${total}, Ziel ${overallPassingTarget}`}
                  >
                    {total}
                  </span>
                </th>
                )
              })}
            </tr>
          </thead>
          <tbody>
            {rowsByPillar.map(([pillar, pillarPrograms]) => {
              const targetBelt = participants[0]?.participant.target_belt ?? belt?.int_value
              const pillarKey = `${targetBelt ?? 'unknown'}:${pillar}`
              const collapsed = collapsedPillars.has(pillarKey)
              const subcategories = new Map<string | null, ExamProgramItem[]>()
              for (const program of pillarPrograms) {
                const category =
                  program.subcategory === 'NO_SUBCATEGORY' ? null : program.subcategory
                const categoryRows = subcategories.get(category) ?? []
                categoryRows.push(program)
                subcategories.set(category, categoryRows)
              }

              return (
                <PillarRows
                  key={pillar}
                  pillar={pillar}
                  pillarPrograms={pillarPrograms}
                  collapsed={collapsed}
                  participants={participants}
                  subcategories={[...subcategories.entries()]}
                  onToggle={() => onTogglePillar(pillarKey)}
                  onScoreChange={onScoreChange}
                />
              )
            })}
            {rowsByPillar.length === 0 && (
              <tr>
                <td className="grading-empty-cell" colSpan={participants.length + 1}>
                  Für diesen Gürtel sind keine bewertbaren Aspekte hinterlegt.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </section>
  )
}

function PillarRows({
  pillar,
  pillarPrograms,
  collapsed,
  participants,
  subcategories,
  onToggle,
  onScoreChange,
}: {
  pillar: string
  pillarPrograms: ExamProgramItem[]
  collapsed: boolean
  participants: TableRosterRow[]
  subcategories: [string | null, ExamProgramItem[]][]
  onToggle: () => void
  onScoreChange: (scoreId: number, points: number | null) => void
}) {
  const hasPassingTarget = pillar !== 'Einsatz/Wille'
  const passingTarget = pillarPrograms.length * 2
  const pillarProgramIds = new Set(pillarPrograms.map((program) => program.id))

  return (
    <>
      <tr className={`grading-pillar-row pillar-${pillar.toLowerCase().replace(/[^a-z]+/g, '-')}`}>
        <th className="grading-pillar-descriptor" scope="row">
          <button type="button" onClick={onToggle} aria-expanded={!collapsed}>
            <span className="grading-collapse-icon" aria-hidden="true">{collapsed ? '＋' : '−'}</span>
            <span>
              {hasPassingTarget ? `${pillar} — Summe (${passingTarget})` : pillar}
            </span>
          </button>
        </th>
        {participants.map((participant) => {
          const total = sumPointsForPrograms(participant, pillarProgramIds)
          return (
            <td className="grading-pillar-sum-cell" key={participant.participant.id}>
              {hasPassingTarget && (
                <span
                  className={`grading-points-summary${total >= passingTarget ? ' is-passing' : ''}`}
                  aria-label={`${pillar} Punktesumme ${total} von ${passingTarget}`}
                >
                  {total}
                </span>
              )}
            </td>
          )
        })}
      </tr>
      {!collapsed &&
        subcategories.map(([subcategory, programs]) => (
          <SubcategoryRows
            key={subcategory ?? 'no-subcategory'}
            subcategory={subcategory}
            programs={programs}
            participants={participants}
            onScoreChange={onScoreChange}
          />
        ))}
    </>
  )
}

function SubcategoryRows({
  subcategory,
  programs,
  participants,
  onScoreChange,
}: {
  subcategory: string | null
  programs: ExamProgramItem[]
  participants: TableRosterRow[]
  onScoreChange: (scoreId: number, points: number | null) => void
}) {
  return (
    <>
      {subcategory && subcategory !== 'NO_SUBCATEGORY' && (
        <tr className="grading-subcategory-row">
          <th colSpan={participants.length + 1} scope="colgroup">{subcategory}</th>
        </tr>
      )}
      {programs.map((program) => (
        <tr className="grading-aspect-row" key={program.id}>
          <th className="grading-aspect-cell" scope="row" title={program.aspect}>
            <span>{aspectLabel(program.aspect)}</span>
            {program.aspect.includes('|')}
          </th>
          {participants.map(({ participant, student, tasks }) => {
            const score = tasks.find((task) => task.exam_program_id === program.id)
            return (
              <td className="grading-score-cell" key={participant.id}>
                {score ? (
                  <input
                    className="grading-score-input"
                    type="text"
                    inputMode="numeric"
                    pattern="[0-9]*"
                    placeholder={`0–${program.max_points}`}
                    value={score.points ?? ''}
                    aria-label={`${student.first_name} ${student.last_name}: ${aspectLabel(program.aspect)}, maximal ${program.max_points} Punkte`}
                    onChange={(event) => {
                      const digits = event.currentTarget.value.replace(/\D/g, '')
                      if (digits === '') {
                        onScoreChange(score.id, null)
                        return
                      }
                      const points = Number(digits)
                      if (Number.isInteger(points) && points >= 0 && points <= program.max_points) {
                        onScoreChange(score.id, points)
                      }
                    }}
                    onFocus={(event) => event.currentTarget.select()}
                    onKeyDown={(event) => {
                      const input = event.currentTarget
                      if (event.key === 'ArrowDown' || event.key === 'Enter') {
                        event.preventDefault()
                        focusVerticalNeighbor(input, 1)
                      } else if (event.key === 'ArrowUp') {
                        event.preventDefault()
                        focusVerticalNeighbor(input, -1)
                      } else if (
                        event.key === 'ArrowRight' &&
                        (input.selectionStart === input.value.length &&
                          input.selectionEnd === input.value.length ||
                          input.selectionStart === 0 &&
                          input.selectionEnd === input.value.length) &&
                        focusHorizontalNeighbor(input, 1)
                      ) {
                        event.preventDefault()
                      } else if (
                        event.key === 'ArrowLeft' &&
                        (input.selectionStart === 0 && input.selectionEnd === 0 ||
                          input.selectionStart === 0 &&
                          input.selectionEnd === input.value.length) &&
                        focusHorizontalNeighbor(input, -1)
                      ) {
                        event.preventDefault()
                      }
                    }}
                  />
                ) : (
                  <span className="grading-no-score" title="Für diesen Aspekt wurde keine Bewertung angelegt.">—</span>
                )}
              </td>
            )
          })}
        </tr>
      ))}
    </>
  )
}

export function TableGradingPage({ tableNumber }: { tableNumber: number }) {
  const [initialQueue] = useState(() => readQueue(tableNumber))
  const [queue, setQueue] = useState(initialQueue.queue)
  const queueRef = useRef(queue)
  const [storageError, setStorageError] = useState(initialQueue.error)
  const [data, setData] = useState<GradingState | null>(null)
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState('')
  const [syncError, setSyncError] = useState('')
  const [collapsedPillars, setCollapsedPillars] = useState<Set<string>>(() => new Set())
  const flushingRef = useRef(false)
  const queueStorageKey = `table-grading-queue-v1:${tableNumber}`

  const storeQueue = useCallback((nextQueue: PendingChange[]) => {
    queueRef.current = nextQueue
    setQueue(nextQueue)
    try {
      localStorage.setItem(queueStorageKey, JSON.stringify(nextQueue))
      setStorageError('')
    } catch {
      setStorageError('Änderungen können nicht offline gespeichert werden. Bitte Speicherplatz prüfen.')
    }
  }, [queueStorageKey])

  const flushQueue = useCallback(async () => {
    if (flushingRef.current || !navigator.onLine || !data) return
    flushingRef.current = true
    try {
      while (queueRef.current.length > 0) {
        const change = queueRef.current[0]
        try {
          if (change.kind === 'score') {
            await updateTableScore(change.scoreId, change.points)
          } else {
            await updateTablePassed(change.participantId, change.passed)
          }
        } catch (error) {
          setSyncError(error instanceof Error ? error.message : 'Änderungen konnten nicht synchronisiert werden.')
          return
        }

        const latest = queueRef.current.find((item) => item.key === change.key)
        if (latest?.revision === change.revision) {
          const nextQueue = queueRef.current.filter((item) => item.key !== change.key)
          queueRef.current = nextQueue
          setQueue(nextQueue)
          try {
            localStorage.setItem(queueStorageKey, JSON.stringify(nextQueue))
            setStorageError('')
          } catch {
            setStorageError('Die Warteschlange konnte nicht aus dem lokalen Speicher aktualisiert werden.')
          }
        }
        setSyncError('')
      }
    } finally {
      flushingRef.current = false
    }
  }, [data, queueStorageKey])

  useEffect(() => {
    const controller = new AbortController()
    async function fetchTable() {
      try {
        const loaded = await loadTableData(tableNumber, controller.signal)
        if (controller.signal.aborted) return
        setCollapsedPillars(getInitiallyCollapsedPillars(loaded.roster, loaded.programs))
        setData({
          ...loaded,
          roster: applyPendingChanges(loaded.roster, queueRef.current),
        })
      } catch (error) {
        if (controller.signal.aborted) return
        setLoadError(error instanceof Error ? error.message : 'Der Prüfertisch konnte nicht geladen werden.')
      } finally {
        if (!controller.signal.aborted) setLoading(false)
      }
    }

    void fetchTable()
    return () => controller.abort()
  }, [tableNumber])

  useEffect(() => {
    if (!data || queue.length === 0) return
    const retryNow = window.setTimeout(() => void flushQueue(), 0)
    const retry = window.setInterval(() => void flushQueue(), 5000)
    window.addEventListener('online', flushQueue)
    return () => {
      window.clearTimeout(retryNow)
      window.clearInterval(retry)
      window.removeEventListener('online', flushQueue)
    }
  }, [data, flushQueue, queue.length])

  function enqueue(change: PendingChangeDraft) {
    const entry: PendingChange = {
      ...change,
      key: operationKey(change),
      revision: createChangeId(),
    }
    storeQueue([
      ...queueRef.current.filter((pending) => pending.key !== entry.key),
      entry,
    ])
  }

  function changeScore(scoreId: number, points: number | null) {
    if (!data) return
    setData((current) =>
      current
        ? {
            ...current,
            roster: current.roster.map((row) => ({
              ...row,
              tasks: row.tasks.map((score) => score.id === scoreId ? { ...score, points } : score),
            })),
          }
        : current,
    )
    enqueue({ kind: 'score', scoreId, points })
  }

  function changePassed(participantId: number, passed: boolean) {
    if (!data) return
    setData((current) =>
      current
        ? {
            ...current,
            roster: current.roster.map((row) => row.participant.id === participantId
              ? { ...row, participant: { ...row.participant, passed } }
              : row),
          }
        : current,
    )
    enqueue({ kind: 'passed', participantId, passed })
  }

  function togglePillar(key: string) {
    setCollapsedPillars((current) => {
      const next = new Set(current)
      if (next.has(key)) next.delete(key)
      else next.add(key)
      return next
    })
  }

  const beltOrder = new Map(data?.belts.map((belt, index) => [belt.int_value, index]) ?? [])
  const beltGroups = (data?.roster ?? [])
    .reduce((groups, row) => {
      const group = groups.get(row.participant.target_belt) ?? []
      group.push(row)
      groups.set(row.participant.target_belt, group)
      return groups
    }, new Map<number, TableRosterRow[]>())
  const sortedBeltGroups = [...beltGroups.entries()].sort(
    ([beltA], [beltB]) => (beltOrder.get(beltA) ?? Number.MAX_SAFE_INTEGER) - (beltOrder.get(beltB) ?? Number.MAX_SAFE_INTEGER),
  )
  const tableBeltGroups = sortedBeltGroups.map(([targetBelt, participants]) => ({
    belt: data?.belts.find((item) => item.int_value === targetBelt),
    participants,
    programs: (data?.programs ?? [])
      .filter((program) => program.target_belt === targetBelt)
      .sort((a, b) => a.sort_order - b.sort_order),
  }))

  return (
    <main className="workspace grading-workspace">
      <header className="grading-page-heading">
        <div>
          <span className="grading-eyebrow"><span className="grading-live-dot" /> LIVE-BEWERTUNG</span>
          <h1>Prüfertisch <span>·</span> Tisch {tableNumber}</h1>
          <p>Bewertbare Aspekte nach Prüfungsziel gruppiert.</p>
        </div>
        <div className={`grading-sync-state${queue.length ? ' is-pending' : ''}`} role="status" title={syncError || storageError || undefined}>
          <span className="grading-sync-dot" />
          {queue.length ? 'Ausstehend...' : 'Gespeichert'}
        </div>
      </header>

      {(storageError || loadError) && (
        <div className="grading-alert" role="alert">
          <span>{storageError || loadError}</span>
          {loadError && (
            <button type="button" onClick={() => window.location.reload()}>Erneut versuchen</button>
          )}
        </div>
      )}
      {syncError && !loadError && (
        <p className="grading-sync-error" role="status">Synchronisierung fehlgeschlagen: {syncError} · erneuter Versuch folgt automatisch.</p>
      )}

      {loading ? (
        <section className="grading-empty-state" aria-busy="true">Tischdaten werden geladen …</section>
      ) : loadError ? null : tableBeltGroups.length === 0 ? (
        <section className="grading-empty-state">
          <strong>Keine Prüflinge an Tisch {tableNumber}</strong>
          <span>Die anwesenden Prüflinge für diesen Tisch erscheinen hier.</span>
        </section>
      ) : (
        <div className="grading-belt-grid">
          {tableBeltGroups.map(({ belt, participants, programs }) => (
            <TableBeltMatrix
              key={belt?.int_value ?? participants[0].participant.target_belt}
              tableNumber={tableNumber}
              belt={belt}
              participants={participants}
              programs={programs}
              collapsedPillars={collapsedPillars}
              onTogglePillar={togglePillar}
              onScoreChange={changeScore}
              onPassedChange={changePassed}
            />
          ))}
        </div>
      )}
      <footer className="grading-page-footer">
        <span>GÜRTELPRÜFUNG</span>
        <span>Tisch {tableNumber} <b>·</b> {tableBeltGroups.length} Prüfungsziel{tableBeltGroups.length === 1 ? '' : 'e'}</span>
      </footer>
    </main>
  )
}
