// Copyright © 2026 Bram Van Den Ackerveken (https://github.com/ackervekenbm)
// SPDX-License-Identifier: AGPL-3.0-or-later

import { useEffect, useMemo, useRef, useState } from 'react'
import type { NewReading, Reading, ReadingPatch, Settings } from '../../shared/types'
import { dayAverages } from '../../shared/stats'
import { DayDetail } from './DayDetail'
import { HistoryList } from './HistoryList'
import { useUndoDelete } from '../useUndoDelete'

interface Props {
  readings: Reading[]
  settings: Settings
  onAdd: (r: NewReading) => Promise<Reading>
  onUpdate: (id: number, p: ReadingPatch) => Promise<Reading>
  onRemove: (id: number) => Promise<void>
}

/** History card: the day list, a day's detail, and the delete-with-undo toast (which must outlive an emptied day). */
export function HistoryPanel({ readings, settings, onAdd, onUpdate, onRemove }: Props) {
  const days = useMemo(() => dayAverages(readings), [readings])
  const [open, setOpen] = useState<string | null>(null)
  const root = useRef<HTMLElement>(null)
  const returnTo = useRef<string | null>(null)
  const day = open ? days.find((d) => d.day === open) : undefined // an emptied day falls back to the list
  if (open && !day) {
    returnTo.current ??= '' // no row to return to; the effect below focuses the heading
    setOpen(null)
  }

  const { remove, notice } = useUndoDelete<Reading>({
    what: 'Reading',
    name: () => 'the reading',
    onRemove,
    onRestore: ({ takenAt, sys, dia, pulse, note }) => onAdd({ takenAt, sys, dia, pulse, note }),
  })
  // Back (or an emptied day) lands on the list: return focus to that day's row, else the card heading.
  useEffect(() => {
    if (day) return
    const sel = returnTo.current && `[data-day="${returnTo.current}"]`
    const el = (sel && root.current?.querySelector<HTMLElement>(sel)) || null
    if (el) el.focus()
    else if (returnTo.current !== null) root.current?.querySelector<HTMLElement>('h2')?.focus()
    returnTo.current = null
  }, [day])

  return (
    <section className="card history" aria-label="History" ref={root}>
      <h2 className="card-title" tabIndex={-1}>History</h2>
      {notice}
      {day ? (
        <DayDetail day={day} onEdit={onUpdate} onDelete={(r) => void remove(r)} onClose={() => { returnTo.current = open; setOpen(null) }} />
      ) : (
        <HistoryList days={days} settings={settings} onOpen={setOpen} />
      )}
    </section>
  )
}
