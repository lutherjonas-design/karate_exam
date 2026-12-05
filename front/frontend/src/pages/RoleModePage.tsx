interface RoleModePageProps {
  title: string
  description: string
}

export function RoleModePage({ title, description }: RoleModePageProps) {
  return (
    <main className="workspace">
      <div className="page-heading role-page-heading">
        <div>
          <div className="eyebrow"><span className="status-dot" /> GÜRTELPRÜFUNG · ARBEITSBEREICH</div>
          <h1>{title}</h1>
          <p className="page-description">{description}</p>
        </div>
      </div>
      <section className="role-placeholder">
        <span className="role-placeholder-symbol" aria-hidden="true">道</span>
        <h2>{title}</h2>
        <p>Dieser Arbeitsbereich ist ausgewählt.</p>
        <a href="/" className="button button-primary">Zur Modusauswahl</a>
      </section>
    </main>
  )
}
