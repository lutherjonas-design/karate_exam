export type Score = 0 | 1 | 2 | 3

export interface GradingParticipant {
  id: number
  name: string
  initials: string
  currentBelt: string
  scores: Score[]
}

interface TableLayoutProps {
  participants: GradingParticipant[]
  selectedParticipantId: number
  activeBelt: string
  onBeltChange: (belt: string) => void
  activeTable: string
  onTableChange: (table: string) => void
  onScoreChange: (participantId: number, criterionIndex: number) => void
}

const belts = ['Green belt', 'Orange belt', 'Blue belt', 'Brown belt']
const criteria = [
  { name: 'Kihon', detail: 'Basics' },
  { name: 'Kata', detail: 'Forms' },
  { name: 'Kumite', detail: 'Sparring' },
  { name: 'Focus', detail: 'Spirit' },
  { name: 'Etiquette', detail: 'Dojo' },
]

const scoreNames = ['Not scored', 'Developing', 'Proficient', 'Excellent']

function scoreLabel(score: Score) {
  return score === 0 ? '—' : score
}

export function TableLayout({
  participants,
  selectedParticipantId,
  activeBelt,
  onBeltChange,
  activeTable,
  onTableChange,
  onScoreChange,
}: TableLayoutProps) {
  const graded = participants.filter((participant) =>
    participant.scores.some((score) => score > 0),
  ).length

  return (
    <section className="table-layout" id="grading" aria-labelledby="table-title">
      <div className="table-sticky-header">
        <div className="table-context">
          <span className="table-kicker"><span className="table-live-dot" /> LIVE GRADING</span>
          <div className="table-heading-line">
            <h2 id="table-title">Grading matrix</h2>
            <span className="table-divider">/</span>
            <label className="select-wrap">
              <span className="sr-only">Select belt</span>
              <select value={activeBelt} onChange={(event) => onBeltChange(event.target.value)}>
                {belts.map((belt) => <option key={belt}>{belt}</option>)}
              </select>
              <span aria-hidden="true">⌄</span>
            </label>
          </div>
        </div>
        <div className="table-tools">
          <div className="table-tabs" role="group" aria-label="Select grading table">
            {['Table 01', 'Table 02'].map((table) => (
              <button
                type="button"
                className={activeTable === table ? 'table-tab table-tab-active' : 'table-tab'}
                key={table}
                onClick={() => onTableChange(table)}
                aria-pressed={activeTable === table}
              >
                {table}
              </button>
            ))}
          </div>
          <button type="button" className="table-menu" aria-label="Grading matrix options">···</button>
        </div>
      </div>

      <div className="matrix-summary">
        <span><strong>{activeTable}</strong><span className="summary-separator">·</span>{activeBelt} candidates</span>
        <span className="matrix-count">{graded} of {participants.length} started</span>
      </div>

      <div className="matrix-scroll">
        <table className="grading-matrix">
          <thead>
            <tr>
              <th className="candidate-heading">CANDIDATE</th>
              {criteria.map((criterion) => (
                <th key={criterion.name}>
                  <span>{criterion.name}</span>
                  <small>{criterion.detail}</small>
                </th>
              ))}
              <th className="result-heading">RESULT</th>
            </tr>
          </thead>
          <tbody>
            {participants.map((participant) => {
              const total = participant.scores.reduce<number>((sum, score) => sum + score, 0)
              const scored = participant.scores.filter((score) => score > 0).length
              const complete = scored === criteria.length
              return (
                <tr
                  key={participant.id}
                  className={participant.id === selectedParticipantId ? 'candidate-row candidate-row-selected' : 'candidate-row'}
                >
                  <th scope="row" className="candidate-cell">
                    <span className={`matrix-avatar matrix-avatar-${participant.id % 5}`}>{participant.initials}</span>
                    <span className="candidate-name">{participant.name}</span>
                  </th>
                  {participant.scores.map((score, criterionIndex) => (
                    <td key={`${participant.id}-${criterionIndex}`}>
                      <button
                        type="button"
                        className={`score-cell score-${score}`}
                        onClick={() => onScoreChange(participant.id, criterionIndex)}
                        aria-label={`${participant.name}, ${criteria[criterionIndex].name}: ${scoreNames[score]}. Click to change score.`}
                        title={`${scoreNames[score]} · click to change`}
                      >
                        {scoreLabel(score)}
                      </button>
                    </td>
                  ))}
                  <td className="result-cell">
                    <span className={complete ? 'result-pill result-pass' : 'result-pill result-pending'}>
                      {complete ? (total >= 13 ? 'Pass' : 'Review') : `${scored}/${criteria.length}`}
                    </span>
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>

      <div className="matrix-footer">
        <div className="score-legend">
          <span className="legend-title">SCORE</span>
          <span><i className="legend-score score-1">1</i> Developing</span>
          <span><i className="legend-score score-2">2</i> Proficient</span>
          <span><i className="legend-score score-3">3</i> Excellent</span>
        </div>
        <button type="button" className="rubric-button">View rubric <span aria-hidden="true">↗</span></button>
      </div>
    </section>
  )
}
