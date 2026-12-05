import type { ReactNode } from 'react'

interface StandardLayoutProps {
  title: string
  eyebrow: string
  description: string
  count?: number
  children: ReactNode
}

export function StandardLayout({
  title,
  eyebrow,
  description,
  count,
  children,
}: StandardLayoutProps) {
  return (
    <section className="standard-layout" id="participants" aria-labelledby="roster-title">
      <header className="standard-header">
        <div>
          <span className="section-eyebrow">{eyebrow}</span>
          <div className="section-title-row">
            <h2 id="roster-title">{title}</h2>
            {count !== undefined && <span className="count-badge">{count}</span>}
          </div>
          <p>{description}</p>
        </div>
        <button type="button" className="more-button" aria-label="More participant options">···</button>
      </header>
      {children}
    </section>
  )
}
