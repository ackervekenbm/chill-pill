// Copyright © 2026 Bram Van Den Ackerveken (https://github.com/ackervekenbm)
// SPDX-License-Identifier: AGPL-3.0-or-later

import type { ThemeId } from '../../shared/types'
import { THEMES } from '../theme'

/** A theme card's mini preview: the theme's background, a sparkline and a dot in its accent. */
function Preview({ bg, accent }: { bg: string; accent: string }) {
  return (
    <svg className="theme-prev" viewBox="0 0 80 40" aria-hidden="true">
      <rect width="80" height="40" rx="8" fill={bg} />
      <polyline points="8,28 22,22 34,26 48,14 62,18 72,9" fill="none" stroke={accent} strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="72" cy="9" r="3.5" fill={accent} />
    </svg>
  )
}

interface Props {
  theme: ThemeId
  onPick: (id: ThemeId) => void
  labelledBy: string
}

export function ThemeGrid({ theme, onPick, labelledBy }: Props) {
  return (
    <div className="theme-grid" role="radiogroup" aria-labelledby={labelledBy}>
      {THEMES.map((t) => (
        <label key={t.id} className={`theme-card${theme === t.id ? ' on' : ''}`}>
          <input type="radio" name="theme" className="sr-only" checked={theme === t.id} onChange={() => onPick(t.id)} />
          <Preview bg={t.bg} accent={t.accent} />
          <span className="theme-name">{t.label}</span>
        </label>
      ))}
    </div>
  )
}
