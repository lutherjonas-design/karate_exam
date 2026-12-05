import { useEffect, useState } from 'react'

const fallbackTables = [1, 2, 3]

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
    tableSelector: true,
  },
  {
    href: '/admin',
    title: 'Admin',
    description: 'Prüfungen anlegen und den aktiven Termin festlegen.',
    symbol: '05',
  },
]

export function ModeSelectorPage() {
  const [tables, setTables] = useState(fallbackTables)
  const [selectedTables, setSelectedTables] = useState<Record<string, string>>({
    '/table': '1',
    '/announcer': '1',
  })

  useEffect(() => {
    const controller = new AbortController()

    async function loadTables() {
      try {
        const response = await fetch('/api/info/tables', { signal: controller.signal })
        if (response.status === 404) return
        if (!response.ok) {
          throw new Error(`Tischliste konnte nicht geladen werden (${response.status}).`)
        }

        const payload: unknown = await response.json()
        if (!Array.isArray(payload)) {
          throw new Error('Die Tischliste hat ein unerwartetes Format.')
        }
        if (payload.length === 0) return
        if (!payload.every((table: unknown): table is number => (
          typeof table === 'number' && Number.isInteger(table) && table > 0
        ))) {
          throw new Error('Die Tischliste hat ein unerwartetes Format.')
        }

        const firstTable = String(payload[0])
        setTables(payload)
        setSelectedTables({
          '/table': firstTable,
          '/announcer': firstTable,
        })
      } catch (error) {
        if (controller.signal.aborted) return
        console.error('Tischliste konnte nicht geladen werden.', error)
      }
    }

    void loadTables()
    return () => controller.abort()
  }, [])

  function openTableCard(href: string) {
    window.location.assign(`${href}/${selectedTables[href] ?? '1'}`)
  }

  return (
    <main className="workspace mode-selector">
      <header className="mode-intro">
        <h1>Wähle deinen Modus</h1>
        <p>Gürtelprüfung · Wähle den Arbeitsbereich für deine Aufgabe.</p>
      </header>

      <section className="mode-grid" aria-label="Prüfungsmodi">
        {modes.map((mode) => (
          mode.tableSelector ? (
            <article
              className="mode-card mode-card-table"
              key={mode.href}
              role="link"
              tabIndex={0}
              aria-label={`${mode.title}, Tisch ${selectedTables[mode.href] ?? '1'}`}
              onClick={() => openTableCard(mode.href)}
              onKeyDown={(event) => {
                if (event.target !== event.currentTarget) return
                if (event.key === 'Enter' || event.key === ' ') {
                  event.preventDefault()
                  openTableCard(mode.href)
                }
              }}
            >
              <div className="mode-card-main">
                <span className="mode-symbol" aria-hidden="true">{mode.symbol}</span>
                <span className="mode-card-arrow" aria-hidden="true">↗</span>
                <h2>{mode.title}</h2>
                <p>{mode.description}</p>
              </div>
              <div className="table-entry">
                <div className="table-entry-controls">
                  <select
                    id={`table-number-${mode.symbol}`}
                    aria-label={`${mode.title}: Prüfungstisch auswählen`}
                    value={selectedTables[mode.href] ?? '1'}
                    onClick={(event) => event.stopPropagation()}
                    onChange={(event) => setSelectedTables((current) => ({
                      ...current,
                      [mode.href]: event.target.value,
                    }))}
                  >
                    {tables.map((table) => (
                      <option key={table} value={table}>Tisch {table}</option>
                    ))}
                  </select>
                  <a
                    className="table-entry-button"
                    href={`${mode.href}/${selectedTables[mode.href] ?? '1'}`}
                    onClick={(event) => event.stopPropagation()}
                  >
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
        <span>später</span>
        <span>....</span>
      </footer>
    </main>
  )
}
