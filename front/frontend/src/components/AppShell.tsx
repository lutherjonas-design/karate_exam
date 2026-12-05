import type { ReactNode } from 'react'

export type ThemeMode = 'dark' | 'light' | 'hybrid'

interface AppShellProps {
  theme: ThemeMode
  onThemeChange: (theme: ThemeMode) => void
  children: ReactNode
}

const themeOptions: { value: ThemeMode; label: string; icon: string }[] = [
  { value: 'dark', label: 'Dark', icon: '◐' },
  { value: 'light', label: 'Light', icon: '☼' },
  { value: 'hybrid', label: 'Hybrid', icon: '◒' },
]

export function AppShell({ theme, onThemeChange, children }: AppShellProps) {
  return (
    <div className="app-shell" data-theme={theme}>
      <header className="topbar">
        <a className="brand" href="#" aria-label="Northside Karate Club home">
          <span className="brand-symbol">道</span>
          <span className="brand-copy"><strong>NORTHSIDE</strong><small>KARATE CLUB</small></span>
        </a>

        <nav className="primary-nav" aria-label="Main navigation">
          <a className="nav-link nav-link-active" href="#grading" aria-current="page">Examinations</a>
          <a className="nav-link" href="#participants">Participants</a>
          <a className="nav-link" href="#reports">Reports</a>
        </nav>

        <div className="topbar-right">
          <span className="topbar-season">SPRING SESSION <span>·</span> 2025</span>
          <div className="theme-switcher" role="group" aria-label="Color theme">
            {themeOptions.map((option) => (
              <button
                type="button"
                key={option.value}
                className={`theme-option${theme === option.value ? ' theme-option-active' : ''}`}
                onClick={() => onThemeChange(option.value)}
                aria-pressed={theme === option.value}
                title={`${option.label} theme`}
              >
                <span className="theme-icon" aria-hidden="true">{option.icon}</span>
                <span className="theme-label">{option.label}</span>
              </button>
            ))}
          </div>
          <button type="button" className="profile-button" aria-label="Account menu">AK</button>
        </div>
      </header>
      {children}
    </div>
  )
}
