import { useMemo, useState } from 'react'
import { StandardLayout } from '../components/StandardLayout'
import {
  TableLayout,
  type GradingParticipant,
  type Score,
} from '../components/TableLayout'

const initialParticipants: GradingParticipant[] = [
  { id: 1, name: 'Maya Chen', initials: 'MC', currentBelt: 'Grüngurt', scores: [3, 3, 2, 3, 2] },
  { id: 2, name: 'Liam Okafor', initials: 'LO', currentBelt: 'Grüngurt', scores: [3, 2, 3, 2, 3] },
  { id: 3, name: 'Sofia Martinez', initials: 'SM', currentBelt: 'Orangegurt', scores: [2, 3, 2, 2, 3] },
  { id: 4, name: 'Noah Williams', initials: 'NW', currentBelt: 'Grüngurt', scores: [3, 3, 3, 2, 2] },
  { id: 5, name: 'Aiko Tanaka', initials: 'AT', currentBelt: 'Orangegurt', scores: [2, 2, 3, 3, 2] },
]

interface GradingDashboardProps {
  initialTable: string
}

export function GradingDashboard({ initialTable }: GradingDashboardProps) {
  const [participants, setParticipants] = useState(initialParticipants)
  const [selectedParticipantId, setSelectedParticipantId] = useState(1)
  const [search, setSearch] = useState('')
  const [newParticipant, setNewParticipant] = useState('')
  const [notice, setNotice] = useState('')
  const [activeBelt, setActiveBelt] = useState('Grüngurt')
  const [activeTable, setActiveTable] = useState(`Table ${initialTable}`)

  const visibleParticipants = useMemo(
    () =>
      participants.filter((participant) =>
        participant.name.toLowerCase().includes(search.trim().toLowerCase()),
      ),
    [participants, search],
  )

  const gradedCount = participants.filter((participant) =>
    participant.scores.every((score) => score > 0),
  ).length

  function addParticipant(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const name = newParticipant.trim()
    if (!name) return

    const initials = name
      .split(/\s+/)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase() ?? '')
      .join('')
    const participant: GradingParticipant = {
      id: Date.now(),
      name,
      initials,
      currentBelt: 'Grüngurt',
      scores: [0, 0, 0, 0, 0],
    }

    setParticipants((current) => [...current, participant])
    setSelectedParticipantId(participant.id)
    setNewParticipant('')
    setNotice(`${name} zur Prüfung hinzugefügt`)
  }

  function updateScore(participantId: number, criterionIndex: number) {
    setParticipants((current) =>
      current.map((participant) => {
        if (participant.id !== participantId) return participant
        const scores = [...participant.scores]
        scores[criterionIndex] = ((scores[criterionIndex] + 1) % 4) as Score
        return { ...participant, scores }
      }),
    )
  }

  function changeTable(table: string) {
    setActiveTable(table)
    const selected = table.replace('Table ', '')
    window.history.replaceState(null, '', `${window.location.pathname}?table=${selected}`)
  }

  function saveAssessment() {
    setNotice('Bewertung gespeichert')
    window.setTimeout(() => setNotice(''), 2800)
  }

  return (
    <main className="workspace">
      <div className="page-heading">
        <div>
          <div className="eyebrow"><span className="status-dot" /> GÜRTELPRÜFUNG · 2025</div>
          <h1>Prüfertisch</h1>
          <p className="page-description">Samstag, 24. Mai <span className="description-divider">/</span> Prüfungstag</p>
        </div>
        <div className="heading-actions">
          <span className="session-state"><span className="live-dot" /> Prüfung läuft</span>
          <button className="button button-primary" type="button" onClick={saveAssessment}>
            <span aria-hidden="true">✓</span> Bewertung speichern
          </button>
        </div>
      </div>

      <div className="overview-strip" aria-label="Prüfungsübersicht">
        <div className="overview-item">
          <span className="overview-icon">◉</span>
          <div><strong>{participants.length}</strong><span>Prüflinge</span></div>
        </div>
        <div className="overview-item">
          <span className="overview-icon overview-icon-accent">▤</span>
          <div><strong>{gradedCount} <small>/ {participants.length}</small></strong><span>Bewertungen fertig</span></div>
        </div>
        <div className="overview-item overview-item-progress">
          <div className="progress-heading"><span>Fortschritt</span><strong>{Math.round((gradedCount / participants.length) * 100)}%</strong></div>
          <div className="progress-track"><span style={{ width: `${(gradedCount / participants.length) * 100}%` }} /></div>
        </div>
        <div className="overview-date"><span className="calendar-mark">24</span><div><strong>Gürtelprüfung</strong><span>Prüfungstag · 09:00</span></div></div>
      </div>

      <div className="dashboard-grid">
        <StandardLayout
          id="participants"
          headingId="participants-title"
          title="Prüflinge"
          eyebrow="PRÜFUNGSLISTE"
          description="Prüflinge an diesem Tisch verwalten."
          count={participants.length}
        >
          <form className="add-participant-form" onSubmit={addParticipant}>
            <label className="sr-only" htmlFor="participant-name">Name des Prüflings</label>
            <span className="input-search-icon" aria-hidden="true">＋</span>
            <input
              id="participant-name"
              value={newParticipant}
              onChange={(event) => setNewParticipant(event.target.value)}
              placeholder="Prüfling hinzufügen"
            />
            <button type="submit" className="icon-button add-button" aria-label="Prüfling hinzufügen">↵</button>
          </form>

          <label className="sr-only" htmlFor="participant-search">Prüflinge suchen</label>
          <div className="participant-search">
            <span aria-hidden="true">⌕</span>
            <input
              id="participant-search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Prüflinge suchen"
            />
          </div>

          <div className="roster-label">
            <span>PRÜFLINGE</span>
            <button type="button" className="text-button" onClick={() => setSearch('')}>Alle anzeigen</button>
          </div>
          <ul className="participant-list">
            {visibleParticipants.map((participant, index) => {
              const isSelected = participant.id === selectedParticipantId
              const complete = participant.scores.every((score) => score > 0)
              return (
                <li key={participant.id}>
                  <button
                    type="button"
                    className={`participant-row${isSelected ? ' participant-row-selected' : ''}`}
                    onClick={() => setSelectedParticipantId(participant.id)}
                    aria-pressed={isSelected}
                  >
                    <span className={`participant-avatar avatar-${index % 5}`}>{participant.initials}</span>
                    <span className="participant-details">
                      <strong>{participant.name}</strong>
                      <span>{participant.currentBelt}</span>
                    </span>
                    <span className={`participant-status${complete ? ' participant-status-complete' : ''}`} aria-label={complete ? 'Bewertung vollständig' : 'Bewertung ausstehend'}>
                      {complete ? '✓' : '·'}
                    </span>
                  </button>
                </li>
              )
            })}
            {visibleParticipants.length === 0 && (
              <li className="empty-roster">Keine Prüflinge für „{search}“ gefunden.</li>
            )}
          </ul>

          <div className="roster-footer">
            <span><span className="legend-dot" /> Bereit zur Bewertung</span>
            <button type="button" className="text-button" onClick={() => setNotice('Prüfungsliste bereit zum Exportieren')}>Liste exportieren <span aria-hidden="true">↗</span></button>
          </div>
        </StandardLayout>

        <TableLayout
          participants={participants}
          selectedParticipantId={selectedParticipantId}
          activeBelt={activeBelt}
          onBeltChange={setActiveBelt}
          activeTable={activeTable}
          onTableChange={changeTable}
          onScoreChange={updateScore}
        />
      </div>

      <footer className="workspace-footer">
        <span><span className="footer-mark">道</span> GÜRTELPRÜFUNG</span>
        <span>Prüfungssystem <b>·</b> 2025</span>
      </footer>
      {notice && <div className="toast" role="status">{notice}</div>}
    </main>
  )
}
