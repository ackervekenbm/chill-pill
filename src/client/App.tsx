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

  const today = (
    <>
      {data.readings.length === 0 && <WelcomeCard settings={data.settings} onSave={data.saveSettings} />}
      <TodayCard readings={data.readings} onAdd={data.addReading} onUndo={data.removeReading} />
    </>
  )
  const trend = <TrendCard readings={data.readings} medications={data.medications} settings={data.settings} today={todayDate} />
  const history = (
    <HistoryPanel readings={data.readings} settings={data.settings} onAdd={data.addReading} onUpdate={data.updateReading} onRemove={data.removeReading} />
  )
  const meds = (
    <MedicationList medications={data.medications} onAdd={data.addMedication} onUpdate={data.updateMedication} onDelete={data.removeMedication} />
  )
  const settings = view === 'settings'
  // History and Medication stay mounted while another tab is open: a running Undo or Retry lives in them.
  const body = desktop ? (
    <div className={settings ? undefined : 'desk-grid'} hidden={settings}>
      <div className="col">{!settings && today}{meds}</div>
      <div className="col">{!settings && trend}{history}</div>
    </div>
  ) : (
    <>
      {view === 'today' && <>{today}{trend}</>}
      <div hidden={view !== 'history'}>{history}</div>
      <div hidden={view !== 'medication'}>{meds}</div>
    </>
  )

  return (
    <Shell view={view} onView={setView}>
      {settings && <SettingsScreen settings={data.settings} onSave={data.saveSettings} />}
      {body}
    </Shell>
  )
}
