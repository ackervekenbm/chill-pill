// Copyright © 2026 Bram Van Den Ackerveken (https://github.com/ackervekenbm)
// SPDX-License-Identifier: AGPL-3.0-or-later

import { useState } from 'react'
import type { Settings, ThemeId } from '../../shared/types'
import { applyTheme } from '../theme'
import { ThemeGrid } from './ThemeGrid'

interface Props {
  settings: Settings
  onSave: (s: Settings) => Promise<unknown>
}

/** Until the first reading: what the app does, and the themes, so a new user finds them. */
export function WelcomeCard({ settings, onSave }: Props) {
  const [theme, setTheme] = useState(settings.theme)
  const [failed, setFailed] = useState(false)

  const pick = async (id: ThemeId) => {
    setFailed(false)
    setTheme(id)
    applyTheme(id)
    try {
      await onSave({ ...settings, theme: id })
    } catch {
      setTheme(settings.theme)
      applyTheme(settings.theme)
      setFailed(true)
    }
  }

  return (
    <section className="card" aria-labelledby="welcome">
      <h2 className="card-title" id="welcome">Welcome to Chill Pill</h2>
      <p className="muted">Type in your first reading, and your trend grows from there.</p>
      <h3 className="set-h" id="welcome-theme">Pick a theme</h3>
      <ThemeGrid theme={theme} onPick={(id) => void pick(id)} labelledBy="welcome-theme" />
      <p className="muted">You can change it later in Settings.</p>
      {failed && <div className="banner-err" role="alert">Couldn't save the theme. Check your connection and pick it again.</div>}
    </section>
  )
}
