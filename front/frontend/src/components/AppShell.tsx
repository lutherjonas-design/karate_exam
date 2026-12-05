import type { ReactNode } from 'react'

export type ThemeMode = 'dark' | 'light' | 'hybrid'

interface AppShellProps {
  theme: ThemeMode
  onThemeChange: (theme: ThemeMode) => void
  showModeSwitch: boolean
  children: ReactNode
}

const themeOptions: { value: ThemeMode; label: string; icon: string }[] = [
  { value: 'dark', label: 'Dark', icon: '◐' },
  { value: 'light', label: 'Light', icon: '☼' },
  { value: 'hybrid', label: 'Hybrid', icon: '◒' },
]

export function AppShell({ theme, onThemeChange, showModeSwitch, children }: AppShellProps) {
  return (
    <div className="app-shell" data-theme={theme}>
      <header className="topbar">
        <a className="brand" href="/" aria-label="Gürtelprüfung – Modusauswahl">
          <span className="brand-logo"><img src="/logo.png" alt="Logo" /></span>
          <span className="brand-copy"><strong>Gürtelprüfung</strong></span>
        </a>

        <div className="topbar-right">
          {showModeSwitch && <a className="mode-switch" href="/">← Modus wechseln</a>}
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
        </div>
      </header>
      {children}
    </div>
  )
}
