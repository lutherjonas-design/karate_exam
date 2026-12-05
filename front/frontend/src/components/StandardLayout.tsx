import type { ReactNode } from 'react'

interface StandardLayoutProps {
  id?: string
  headingId?: string
  title: string
  eyebrow?: string
  description: string
  count?: number
  showMoreButton?: boolean
  children: ReactNode
}

export function StandardLayout({
  id,
  headingId = 'roster-title',
  title,
  eyebrow,
  description,
  count,
  showMoreButton = true,
  children,
}: StandardLayoutProps) {
  return (
    <section className="standard-layout" id={id} aria-labelledby={headingId}>
      <header className="standard-header">
        <div>
          {eyebrow && <span className="section-eyebrow">{eyebrow}</span>}
          <div className="section-title-row">
            <h2 id={headingId}>{title}</h2>
            {count !== undefined && <span className="count-badge">{count}</span>}
          </div>
          <p>{description}</p>
        </div>
        {showMoreButton && <button type="button" className="more-button" aria-label="Weitere Optionen">···</button>}
      </header>
      {children}
    </section>
  )
}
