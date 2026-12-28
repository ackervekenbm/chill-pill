// Copyright © 2026 Bram Van Den Ackerveken (https://github.com/ackervekenbm)
// SPDX-License-Identifier: AGPL-3.0-or-later

import { useLayoutEffect, useState } from 'react'
import { TodayCard } from './components/TodayCard'
import { HistoryPanel } from './components/HistoryPanel'
import { MedicationList } from './components/MedicationList'
import { ReportPage } from './components/ReportPage'
import { SettingsScreen } from './components/SettingsScreen'
import { TrendCard } from './components/TrendCard'
import { WelcomeCard } from './components/WelcomeCard'
import { Shell, useIsDesktop, type View } from './components/Shell'
import { applyTheme } from './theme'
import { useData } from './useData'
import { useNow } from './useNow'

export function App() {
  const data = useData()
  const desktop = useIsDesktop()
  const [view, setView] = useState<View>('today')
  const theme = data.settings.theme
  const todayDate = useNow().slice(0, 10)

  // Before paint, so the first frame after loading never shows the default theme.
  useLayoutEffect(() => applyTheme(theme), [theme])

  if (data.loading && data.readings.length === 0 && !data.error) {
    return <div className="state" role="status">Loading…</div>
  }
  if (data.error) {
    return (
      <div className="state" role="alert">
        <h1>Couldn't load your readings</h1>
        <p>Check your connection and try again. Nothing has been lost.</p>
        <button type="button" className="btn-primary" onClick={() => void data.reload()}>Try again</button>
      </div>
    )
  }

  if (location.pathname === '/report') {
    return <ReportPage readings={data.readings} medications={data.medications} settings={data.settings} />
  }

  const trend = <TrendCard readings={data.readings} medications={data.medications} settings={data.settings} today={todayDate} />
  const history = (
    <HistoryPanel readings={data.readings} settings={data.settings} onAdd={data.addReading} onUpdate={data.updateReading} onRemove={data.removeReading} />
  )
  const meds = (
    <MedicationList medications={data.medications} onAdd={data.addMedication} onUpdate={data.updateMedication} onDelete={data.removeMedication} />
  )
  const settings = view === 'settings'
  const shows = (v: View) => !settings && (desktop || view === v)
  // Entry card, History and Medication stay mounted while another tab is open or the width changes:
  // a typed reading, a failed save and a running Undo or Retry live in them.
  return (
    <Shell
      view={view}
      onView={(v) => {
        setView(v)
        document.documentElement.scrollTop = 0
      }}
    >
      {settings && <SettingsScreen settings={data.settings} onSave={data.saveSettings} />}
      <div className={desktop && !settings ? 'desk-grid' : undefined}>
        <div className="col">
          {shows('today') && data.readings.length === 0 && <WelcomeCard settings={data.settings} onSave={data.saveSettings} />}
          <div hidden={!shows('today')}>
            <TodayCard readings={data.readings} shown={shows('today')} onAdd={data.addReading} onUndo={data.removeReading} />
          </div>
          <div hidden={!shows('medication')}>{meds}</div>
        </div>
        <div className="col">
          {shows('today') && trend}
          <div hidden={!shows('history')}>{history}</div>
        </div>
      </div>
    </Shell>
  )
}
