import { useEffect, useState } from 'react'
import type { CSSProperties } from 'react'
import {
  loadAnnouncerData,
  type AnnouncerData,
  type AnnouncerRosterRow,
} from '../api/announcer'
import type { Belt } from '../api/reception'
import type { ExamProgramItem } from '../api/table'
import './AnnouncerPage.css'

function beltBackground(belt: Belt) {
  return belt.colors.length > 1
    ? `linear-gradient(90deg, ${belt.colors.join(', ')})`
    : belt.colors[0] ?? '#64748b'
}

function groupByPillar(programs: ExamProgramItem[]) {
  const pillars = new Map<string, ExamProgramItem[]>()
  for (const program of programs) {
    const items = pillars.get(program.pillar) ?? []
    items.push(program)
    pillars.set(program.pillar, items)
  }
  return [...pillars.entries()]
}

function groupBySubcategory(programs: ExamProgramItem[]) {
  const subcategories = new Map<string | null, ExamProgramItem[]>()
  for (const program of programs) {
    const subcategory =
      program.subcategory === 'NO_SUBCATEGORY' ? null : program.subcategory
    const items = subcategories.get(subcategory) ?? []
    items.push(program)
    subcategories.set(subcategory, items)
  }
  return [...subcategories.entries()]
}

function techniqueParts(aspect: string) {
  const parts = aspect.split('|').map((part) => part.trim())
  if (parts.length === 1) return { tags: [], description: aspect }
  const description =
    parts[3] || parts[4] || parts.slice(3).find(Boolean) || aspect
  return { tags: parts.slice(0, 3).filter(Boolean), description }
}

function AnnouncerBeltSection({
  tableNumber,
  belt,
  participants,
  pillar,
  programs,
}: {
  tableNumber: number
  belt: Belt | undefined
  participants: AnnouncerRosterRow[]
  pillar: string
  programs: ExamProgramItem[]
}) {
  const beltName = belt?.color_name ?? belt?.str_value ?? 'Unbekannter Gürtel'
  const beltStyle = {
    '--announcer-belt-stripe': belt ? beltBackground(belt) : '#64748b',
  } as CSSProperties
  const subcategories = groupBySubcategory(programs)
  const sequenceByProgramId = new Map(
    subcategories
      .flatMap(([, items]) => items)
      .filter((program) => program.is_scored)
      .map((program, index) => [program.id, index + 1]),
  )

  return (
    <section
      className="announcer-belt-section"
      aria-label={`${beltName}${pillar ? ` · ${pillar}` : ''} · Tisch ${tableNumber}`}
      style={beltStyle}
    >
      <header className="announcer-belt-header">
        <div>
          <span className="announcer-eyebrow">PRÜFUNGSZIEL</span>
          <h2>
            <span className="announcer-belt-color-badge" aria-hidden="true" />
            {beltName}
          </h2>
        </div>
        <span className="announcer-participant-count">
          {participants.length} {participants.length === 1 ? 'Prüfling' : 'Prüflinge'}
        </span>
      </header>

      <div className="announcer-roster" aria-label="Prüflinge an diesem Tisch">
        <span className="announcer-roster-label">AUFRUFREIHENFOLGE</span>
        <ul>
          {participants.map(({ participant, student }) => (
            <li className="announcer-roster-pill" key={participant.id}>
              {student.first_name} {student.last_name}
            </li>
          ))}
        </ul>
      </div>

      <div className="announcer-curriculum">
        <section className="announcer-pillar" aria-label={pillar || 'Prüfungsprogramm'}>
          {pillar && <h3>{pillar}</h3>}
          {subcategories.map(([subcategory, items]) => (
            <div className="announcer-subcategory" key={subcategory ?? 'no-subcategory'}>
              {subcategory && <h4>{subcategory}</h4>}
              <ul>
                {items.map((program) => {
                  const { tags, description } = techniqueParts(program.aspect)
                  const number = sequenceByProgramId.get(program.id)
                  return (
                    <li
                      className={`announcer-program${program.is_scored ? '' : ' is-instruction'}`}
                      key={program.id}
                    >
                      {number !== undefined && (
                        <span className="announcer-program-number">{number}.</span>
                      )}
                      {tags.length > 0 && (
                        <span className="announcer-technique-tags" aria-label="Technikmerkmale">
                          {tags.map((tag, index) => (
                            <span className="announcer-technique-tag" key={`${index}-${tag}`}>
                              {tag}
                            </span>
                          ))}
                        </span>
                      )}
                      <span className="announcer-program-description">{description}</span>
                    </li>
                  )
                })}
              </ul>
            </div>
          ))}
        </section>
        {programs.length === 0 && (
          <p className="announcer-no-curriculum">
            Für diesen Bereich ist kein Prüfungsprogramm hinterlegt.
          </p>
        )}
      </div>
    </section>
  )
}

export function AnnouncerPage({ tableNumber }: { tableNumber: number }) {
  const [data, setData] = useState<(AnnouncerData & { tableNumber: number }) | null>(null)
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState<{ tableNumber: number; message: string } | null>(null)
  const [refreshVersion, setRefreshVersion] = useState(0)
  const [selectedBelt, setSelectedBelt] = useState<number | null>(null)
  const [selectedPillar, setSelectedPillar] = useState('')

  useEffect(() => {
    const controller = new AbortController()

    loadAnnouncerData(tableNumber, controller.signal)
      .then((loadedData) => setData({ ...loadedData, tableNumber }))
      .catch((error: unknown) => {
        if (!controller.signal.aborted) {
          setLoadError({
            tableNumber,
            message: error instanceof Error ? error.message : 'Die Ansagerdaten konnten nicht geladen werden.',
          })
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false)
      })

    return () => controller.abort()
  }, [tableNumber, refreshVersion])

  const currentData = data?.tableNumber === tableNumber ? data : null
  const currentError = loadError?.tableNumber === tableNumber ? loadError.message : ''
  const isLoading = loading || currentData === null && !currentError
  const beltOrder = new Map(currentData?.belts.map((belt, index) => [belt.int_value, index]) ?? [])
  const groups = (currentData?.roster ?? []).reduce((result, participant) => {
    const participants = result.get(participant.participant.target_belt) ?? []
    participants.push(participant)
    result.set(participant.participant.target_belt, participants)
    return result
  }, new Map<number, AnnouncerRosterRow[]>())
  const sortedGroups = [...groups.entries()].sort(
    ([beltA], [beltB]) =>
      (beltOrder.get(beltA) ?? Number.MAX_SAFE_INTEGER) -
      (beltOrder.get(beltB) ?? Number.MAX_SAFE_INTEGER),
  )
  const selectedBeltNumber =
    sortedGroups.find(([targetBelt]) => targetBelt === selectedBelt)?.[0] ??
    sortedGroups[0]?.[0] ??
    null
  const selectedBeltParticipants =
    sortedGroups.find(([targetBelt]) => targetBelt === selectedBeltNumber)?.[1] ?? []
  const selectedBeltPrograms = (currentData?.programs ?? [])
    .filter((program) => program.target_belt === selectedBeltNumber)
    .sort((a, b) => a.sort_order - b.sort_order)
  const availablePillars = groupByPillar(selectedBeltPrograms).map(([pillar]) => pillar)
  const selectedPillarName = availablePillars.includes(selectedPillar)
    ? selectedPillar
    : availablePillars[0] ?? ''
  const selectedPillarPrograms = selectedBeltPrograms.filter(
    (program) => program.pillar === selectedPillarName,
  )

  function chooseBelt(targetBelt: number) {
    setSelectedBelt(targetBelt)
    const pillars = groupByPillar(
      (currentData?.programs ?? [])
        .filter((program) => program.target_belt === targetBelt)
        .sort((a, b) => a.sort_order - b.sort_order),
    ).map(([pillar]) => pillar)
    if (!pillars.includes(selectedPillarName)) setSelectedPillar(pillars[0] ?? '')
  }

  return (
    <main className="workspace announcer-workspace">
      <header className="announcer-page-heading">
        <div>
          <span className="announcer-eyebrow">PRÜFUNGSABLAUF</span>
          <h1>Ansager <span>·</span> Tisch {tableNumber}</h1>
          <p>Aufrufreihenfolge und vollständiges Prüfungsprogramm nach Gürtel.</p>
        </div>
        <button
          className="announcer-refresh-button"
          type="button"
          onClick={() => {
            setLoading(true)
            setLoadError(null)
            setRefreshVersion((version) => version + 1)
          }}
          disabled={isLoading}
        >
          {isLoading ? 'Wird geladen …' : 'Aktualisieren'}
        </button>
      </header>

      {currentError && <p className="announcer-error" role="alert">{currentError}</p>}

      {isLoading && !currentData ? (
        <section className="announcer-empty-state" aria-busy="true">
          Ansagerdaten werden geladen …
        </section>
      ) : !currentError && sortedGroups.length === 0 ? (
        <section className="announcer-empty-state">
          <strong>Keine Prüflinge an Tisch {tableNumber}</strong>
          <span>Die anwesenden Prüflinge für diesen Tisch erscheinen hier.</span>
        </section>
      ) : currentData && sortedGroups.length > 0 && (
        <>
          <nav className="announcer-selector-bar" aria-label="Prüfungsprogramm auswählen">
            <div className="announcer-selector-row">
              <span className="announcer-selector-label">GÜRTEL</span>
              <div className="announcer-selector-options" role="group" aria-label="Gürtel auswählen">
                {sortedGroups.map(([targetBelt]) => {
                  const belt = currentData.belts.find((item) => item.int_value === targetBelt)
                  const beltStyle = {
                    '--announcer-belt-stripe': belt ? beltBackground(belt) : '#64748b',
                  } as CSSProperties
                  const beltLabel = belt?.str_value ?? `Gürtel ${targetBelt}`
                  return (
                    <button
                      className={`announcer-selector-button announcer-belt-option${selectedBeltNumber === targetBelt ? ' is-selected' : ''}`}
                      type="button"
                      key={targetBelt}
                      title={belt?.color_name ?? beltLabel}
                      aria-pressed={selectedBeltNumber === targetBelt}
                      onClick={() => chooseBelt(targetBelt)}
                    >
                      <span className="announcer-belt-color-badge" aria-hidden="true" style={beltStyle} />
                      <span className="announcer-belt-option-copy">
                        <strong>{beltLabel}</strong>
                        <small>{belt?.color_name ?? 'Unbekannter Gürtel'}</small>
                      </span>
                    </button>
                  )
                })}
              </div>
            </div>
            <div className="announcer-selector-row">
              <span className="announcer-selector-label">BEREICH</span>
              <div className="announcer-selector-options" role="group" aria-label="Bereich auswählen">
                {availablePillars.map((pillar) => (
                  <button
                    className={`announcer-selector-button announcer-pillar-option${selectedPillarName === pillar ? ' is-selected' : ''}`}
                    type="button"
                    key={pillar}
                    aria-pressed={selectedPillarName === pillar}
                    onClick={() => setSelectedPillar(pillar)}
                  >
                    {pillar}
                  </button>
                ))}
              </div>
            </div>
          </nav>
          {selectedBeltNumber !== null && (
            <AnnouncerBeltSection
              tableNumber={tableNumber}
              belt={currentData.belts.find((item) => item.int_value === selectedBeltNumber)}
              participants={selectedBeltParticipants}
              pillar={selectedPillarName}
              programs={selectedPillarPrograms}
            />
          )}
        </>
      )}
      <footer className="announcer-footer">
        <span>GÜRTELPRÜFUNG</span>
        <span>Tisch {tableNumber} <b>·</b> {sortedGroups.length} Prüfungsziel{sortedGroups.length === 1 ? '' : 'e'}</span>
      </footer>
    </main>
  )
}
