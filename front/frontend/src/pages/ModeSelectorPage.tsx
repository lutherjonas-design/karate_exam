import { useState } from 'react'

const modes = [
  {
    href: '/reception',
    title: 'Anmeldung',
    description: 'Prüflinge aufnehmen und Anmeldungen verwalten.',
    symbol: '01',
  },
  {
    href: '/director',
    title: 'Prüfungsleitung',
    description: 'Den Überblick über Prüfung und Ablauf behalten.',
    symbol: '02',
  },
  {
    href: '/table',
    title: 'Prüfertisch',
    description: 'Leistungen am Tisch erfassen und bewerten.',
    symbol: '03',
    tableSelector: true,
  },
  {
    href: '/announcer',
    title: 'Ansager',
    description: 'Reihenfolge koordinieren und Prüflinge aufrufen.',
    symbol: '04',
  },
  {
    href: '/admin',
    title: 'Admin',
    description: 'Prüfungen anlegen und den aktiven Termin festlegen.',
    symbol: '05',
  },
]

export function ModeSelectorPage() {
  const [selectedTable, setSelectedTable] = useState('1')

  return (
    <main className="workspace mode-selector">
      <header className="mode-intro">
        <h1>Wähle deinen Modus</h1>
        <p>Gürtelprüfung · Wähle den Arbeitsbereich für deine Aufgabe.</p>
      </header>

      <section className="mode-grid" aria-label="Prüfungsmodi">
        {modes.map((mode) => (
          mode.tableSelector ? (
            <article className="mode-card mode-card-table" key={mode.href}>
              <div className="mode-card-main">
                <span className="mode-symbol" aria-hidden="true">{mode.symbol}</span>
                <span className="mode-card-arrow" aria-hidden="true">↗</span>
                <h2>{mode.title}</h2>
                <p>{mode.description}</p>
              </div>
              <div className="table-entry">
                <div className="table-entry-controls">
                  <select
                    id="table-number"
                    aria-label="Prüfungstisch auswählen"
                    value={selectedTable}
                    onClick={(event) => event.stopPropagation()}
                    onChange={(event) => setSelectedTable(event.target.value)}
                  >
                    {Array.from({ length: 8 }, (_, index) => (
                      <option key={index + 1} value={index + 1}>Tisch {index + 1}</option>
                    ))}
                  </select>
                  <a className="table-entry-button" href={`${mode.href}?table=${selectedTable}`}>
                    Öffnen <span aria-hidden="true">→</span>
                  </a>
                </div>
              </div>
            </article>
          ) : (
            <a className="mode-card mode-card-link" href={mode.href} key={mode.href}>
              <span className="mode-symbol" aria-hidden="true">{mode.symbol}</span>
              <span className="mode-card-arrow" aria-hidden="true">↗</span>
              <h2>{mode.title}</h2>
              <p>{mode.description}</p>
            </a>
          )
        ))}
      </section>

      <footer className="mode-footer">
        <span>GÜRTELPRÜFUNG</span>
        <span>Wähle einen Modus, um fortzufahren.</span>
      </footer>
    </main>
  )
}
