import { useEffect, useState } from 'react'
import { AppShell, type ThemeMode } from './components/AppShell'
import { AdminPage } from './pages/AdminPage'
import { AdminExamGroupsPage } from './pages/AdminExamGroupsPage'
import { DirectorPage } from './pages/DirectorPage'
import { GradingDashboard } from './pages/GradingDashboard'
import { ModeSelectorPage } from './pages/ModeSelectorPage'
import { ReceptionPage } from './pages/ReceptionPage'
import { RoleModePage } from './pages/RoleModePage'
import './App.css'

const roleModes: Record<string, { title: string; description: string }> = {
  '/reception': {
    title: 'Anmeldung',
    description: 'Prüflinge und ihre Prüfungsanmeldungen verwalten.',
  },
  '/director': {
    title: 'Prüfungsleitung',
    description: 'Den Ablauf und die Prüfung am Prüfungstag koordinieren.',
  },
  '/announcer': {
    title: 'Ansager',
    description: 'Prüflinge aufrufen und den Prüfungsablauf begleiten.',
  },
}

function readTheme(): ThemeMode {
  const savedTheme = localStorage.getItem('grading-theme')
  return savedTheme === 'dark' || savedTheme === 'light' || savedTheme === 'hybrid'
    ? savedTheme
    : 'hybrid'
}

function App() {
  const [theme, setTheme] = useState<ThemeMode>(readTheme)
  const route = window.location.pathname.replace(/\/+$/, '') || '/'
  const tableNumber = new URLSearchParams(window.location.search).get('table')
  const initialTable = tableNumber && /^[1-8]$/.test(tableNumber) ? tableNumber : '1'
  const examGroupsMatch = route.match(/^\/admin\/exams\/(\d+)$/)

  useEffect(() => {
    localStorage.setItem('grading-theme', theme)
  }, [theme])

  let page
  if (route === '/') {
    page = <ModeSelectorPage />
  } else if (examGroupsMatch) {
    page = <AdminExamGroupsPage examId={Number(examGroupsMatch[1])} />
  } else if (route === '/admin') {
    page = <AdminPage />
  } else if (route === '/table') {
    page = <GradingDashboard initialTable={initialTable} />
  } else if (route === '/reception') {
    page = <ReceptionPage />
  } else if (route === '/director') {
    page = <DirectorPage />
  } else if (roleModes[route]) {
    page = <RoleModePage {...roleModes[route]} />
  } else {
    page = <RoleModePage title="Seite nicht gefunden" description="Dieser Modus ist nicht verfügbar." />
  }

  return (
    <AppShell
      theme={theme}
      onThemeChange={setTheme}
      showModeSwitch={route !== '/'}
    >
      {page}
    </AppShell>
  )
}

export default App
