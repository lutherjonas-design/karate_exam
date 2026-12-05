import { useMemo, useState } from 'react'
import { AppShell, type ThemeMode } from './components/AppShell'
import { StandardLayout } from './components/StandardLayout'
import {
  TableLayout,
  type GradingParticipant,
  type Score,
} from './components/TableLayout'
import './App.css'

const initialParticipants: GradingParticipant[] = [
  {
    id: 1,
    name: 'Maya Chen',
    initials: 'MC',
    currentBelt: 'Green belt',
    scores: [3, 3, 2, 3, 2],
  },
  {
    id: 2,
    name: 'Liam Okafor',
    initials: 'LO',
    currentBelt: 'Green belt',
    scores: [3, 2, 3, 2, 3],
  },
  {
    id: 3,
    name: 'Sofia Martinez',
    initials: 'SM',
    currentBelt: 'Orange belt',
    scores: [2, 3, 2, 2, 3],
  },
  {
    id: 4,
    name: 'Noah Williams',
    initials: 'NW',
    currentBelt: 'Green belt',
    scores: [3, 3, 3, 2, 2],
  },
  {
    id: 5,
    name: 'Aiko Tanaka',
    initials: 'AT',
    currentBelt: 'Orange belt',
    scores: [2, 2, 3, 3, 2],
  },
]

function App() {
  const [theme, setTheme] = useState<ThemeMode>('hybrid')
  const [participants, setParticipants] = useState(initialParticipants)
  const [selectedParticipantId, setSelectedParticipantId] = useState(1)
  const [search, setSearch] = useState('')
  const [newParticipant, setNewParticipant] = useState('')
  const [notice, setNotice] = useState('')
  const [activeBelt, setActiveBelt] = useState('Green belt')
  const [activeTable, setActiveTable] = useState('Table 01')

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
      currentBelt: 'Green belt',
      scores: [0, 0, 0, 0, 0],
    }

    setParticipants((current) => [...current, participant])
    setSelectedParticipantId(participant.id)
    setNewParticipant('')
    setNotice(`${name} added to this grading`)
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

  function saveAssessment() {
    setNotice('Assessment saved successfully')
    window.setTimeout(() => setNotice(''), 2800)
  }

  return (
    <AppShell theme={theme} onThemeChange={setTheme}>
      <main className="workspace">
        <div className="page-heading">
          <div>
            <div className="eyebrow"><span className="status-dot" /> SPRING GRADING · 2025</div>
            <h1>Examination desk</h1>
            <p className="page-description">
              Saturday, May 24 <span className="description-divider">/</span> Northside Dojo
            </p>
          </div>
          <div className="heading-actions">
            <span className="session-state"><span className="live-dot" /> Session in progress</span>
            <button className="button button-primary" type="button" onClick={saveAssessment}>
              <span aria-hidden="true">✓</span> Save assessment
            </button>
          </div>
        </div>

        <div className="overview-strip" aria-label="Grading overview">
          <div className="overview-item">
            <span className="overview-icon">◉</span>
            <div><strong>{participants.length}</strong><span>Participants</span></div>
          </div>
          <div className="overview-item">
            <span className="overview-icon overview-icon-accent">▤</span>
            <div><strong>{gradedCount} <small>/ {participants.length}</small></strong><span>Assessments complete</span></div>
          </div>
          <div className="overview-item overview-item-progress">
            <div className="progress-heading"><span>Session progress</span><strong>{Math.round((gradedCount / participants.length) * 100)}%</strong></div>
            <div className="progress-track"><span style={{ width: `${(gradedCount / participants.length) * 100}%` }} /></div>
          </div>
          <div className="overview-date"><span className="calendar-mark">24</span><div><strong>Spring grading</strong><span>Northside Dojo · 09:00</span></div></div>
        </div>

        <div className="dashboard-grid">
          <StandardLayout
            title="Participants"
            eyebrow="EXAM ROSTER"
            description="Manage candidates at this table."
            count={participants.length}
          >
            <form className="add-participant-form" onSubmit={addParticipant}>
              <label className="sr-only" htmlFor="participant-name">Participant name</label>
              <span className="input-search-icon" aria-hidden="true">＋</span>
              <input
                id="participant-name"
                value={newParticipant}
                onChange={(event) => setNewParticipant(event.target.value)}
                placeholder="Add a participant"
              />
              <button type="submit" className="icon-button add-button" aria-label="Add participant">↵</button>
            </form>

            <label className="sr-only" htmlFor="participant-search">Search participants</label>
            <div className="participant-search">
              <span aria-hidden="true">⌕</span>
              <input
                id="participant-search"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Search roster"
              />
              <kbd>⌘ K</kbd>
            </div>

            <div className="roster-label">
              <span>ROSTER</span>
              <button type="button" className="text-button" onClick={() => setSearch('')}>View all</button>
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
                      <span className={`participant-status${complete ? ' participant-status-complete' : ''}`} aria-label={complete ? 'Assessment complete' : 'Assessment pending'}>
                        {complete ? '✓' : '·'}
                      </span>
                    </button>
                  </li>
                )
              })}
              {visibleParticipants.length === 0 && (
                <li className="empty-roster">No participants match “{search}”.</li>
              )}
            </ul>

            <div className="roster-footer">
              <span><span className="legend-dot" /> Ready to grade</span>
              <button type="button" className="text-button" onClick={() => setNotice('Roster export is ready')}>Export roster <span aria-hidden="true">↗</span></button>
            </div>
          </StandardLayout>

          <TableLayout
            participants={participants}
            selectedParticipantId={selectedParticipantId}
            activeBelt={activeBelt}
            onBeltChange={setActiveBelt}
            activeTable={activeTable}
            onTableChange={setActiveTable}
            onScoreChange={updateScore}
          />
        </div>

        <footer className="workspace-footer">
          <span><span className="footer-mark">道</span> NORTHSIDE KARATE CLUB</span>
          <span>Grading system <b>·</b> Spring 2025</span>
        </footer>
        {notice && <div className="toast" role="status">{notice}</div>}
      </main>
    </AppShell>
  )
}

export default App
