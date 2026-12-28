// Copyright © 2026 Bram Van Den Ackerveken (https://github.com/ackervekenbm)
// SPDX-License-Identifier: AGPL-3.0-or-later

import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react'
import { badYear, isFuture, nowLocal } from '../../shared/dates'
import type { NewReading, Reading } from '../../shared/types'
import { isLostAnswer } from '../api'
import { useNow } from '../useNow'
import { dayAverages } from '../../shared/stats'
import { checkReading, FIELDS, ReadingFields, type Field } from './ReadingFields'
import { UndoToast } from './UndoToast'

// A focus the user didn't tap gets no keyboard or caret on phones (iOS), only a ring that hides the – placeholder (#21).
const touch = () => typeof window.matchMedia === 'function' && window.matchMedia('(pointer: coarse)').matches

const sameEntry = (a: NewReading, b: NewReading) =>
  a.sys === b.sys && a.dia === b.dia && a.pulse === b.pulse && (a.note ?? null) === (b.note ?? null)

interface Props {
  readings: Reading[]
  /** False while the card is hidden behind another tab. */
  shown?: boolean
  onAdd: (r: NewReading) => Promise<Reading>
  onUndo: (id: number) => Promise<void>
}

export function TodayCard({ readings, shown = true, onAdd, onUndo }: Props) {
  const now = useNow()
  const [text, setText] = useState<Record<Field, string>>({ sys: '', dia: '', pulse: '' })
  const [note, setNote] = useState('')
  const [noteOpen, setNoteOpen] = useState(false)
  const [picked, setPicked] = useState<string | null>(null) // null = follow the clock
  const [saving, setSaving] = useState(false)
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [banner, setBanner] = useState<string | null>(null)
  const [lost, setLost] = useState<NewReading | null>(null) // sent, but no answer came back
  const [saved, setSaved] = useState<{ id: number; n: number } | null>(null)
  const sysRef = useRef<HTMLInputElement | null>(null)
  const inFlight = useRef(false)

  useEffect(() => {
    if (shown && !touch()) sysRef.current?.focus()
  }, [shown])

  const today = now.slice(0, 10)
  const day = useMemo(() => dayAverages(readings.filter((r) => r.takenAt.startsWith(today)))[0], [readings, today])
  const count = day?.count ?? 0
  const takenAt = picked ?? now

  const { parsed, diaExtra } = checkReading(text, takenAt, note)
  const valid = !!parsed?.success

  const edit = (f: Field, v: string) => {
    setText((t) => ({ ...t, [f]: v }))
    setErrors((e) => Object.fromEntries(Object.entries(e).filter(([k]) => k !== f)))
  }

  // The saved message goes with the tab: on another one its Undo would cover the Undo of a delete.
  if (!shown && saved) setSaved(null)
  // A time picked for a reading that was never typed must not stick to a later one.
  if (!shown && picked !== null && !note && FIELDS.every((f) => !text[f.key])) {
    setPicked(null)
    setErrors({})
  }

  const clearForm = () => {
    setText({ sys: '', dia: '', pulse: '' })
    setNote('')
    setNoteOpen(false)
    setPicked(null)
  }

  // The answer got lost, but a reload shows the reading: say so, and don't leave it ready to be saved twice.
  if (lost && readings.some((r) => r.takenAt === lost.takenAt && sameEntry(r, lost))) {
    setLost(null)
    setBanner(`The connection dropped, but ${lost.sys}/${lost.dia} is saved.`)
    if (parsed?.success && sameEntry(parsed.data, lost) && (picked ?? lost.takenAt) === lost.takenAt) clearForm()
  }

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (!parsed?.success || inFlight.current) return
    if (isFuture(parsed.data.takenAt, nowLocal())) return setErrors({ takenAt: 'Reading is in the future' })
    if (badYear(parsed.data.takenAt)) return setErrors({ takenAt: 'Check the year' })
    inFlight.current = true
    setSaving(true)
    setBanner(null)
    setLost(null)
    setErrors({})
    try {
      const r = await onAdd(parsed.data)
      clearForm()
      setSaved({ id: r.id, n: r.takenAt.startsWith(today) ? count + 1 : count })
      if (!touch()) sysRef.current?.focus()
    } catch (err) {
      const { field, message } = err as { field?: string; message?: string }
      if (isLostAnswer(err)) {
        setLost(parsed.data)
        setBanner(`${message} The reading may already be saved, so check before you save it again.`)
      } else if (field) setErrors({ [field]: message ?? 'Invalid value' })
      else setBanner(message ?? 'Could not save. Try again.')
    } finally {
      inFlight.current = false
      setSaving(false)
    }
  }

  const undo = async () => {
    if (!saved) return
    const { id } = saved
    setSaved(null)
    try {
      await onUndo(id)
    } catch (err) {
      setBanner(`Couldn't undo: ${(err as Error).message}`)
    }
  }

  const t = takenAt.slice(11, 16) || '--:--'
  const timeLabel = takenAt.startsWith(today) ? t : `${takenAt.slice(8, 10)}/${takenAt.slice(5, 7)} ${t}`

  return (
    <section className="card today" aria-label="Today">
      <div className="today-head">
        <div>
          <div className="label">Today{count > 0 ? ` · avg of ${count}` : ''}</div>
          {day ? (
            <div className="big" aria-label="Today's average">{Math.round(day.sys)}<span className="slash">/</span>{Math.round(day.dia)}<span className="unit">mmHg</span></div>
          ) : (
            <p className="today-hint">Your first reading of the day goes here</p>
          )}
        </div>
        <div className="dots" aria-hidden="true">
          {Array.from({ length: Math.max(3, count) }, (_, i) => <i key={i} className={i < count ? '' : 'off'} />)}
        </div>
      </div>

      <form onSubmit={(e) => void submit(e)} noValidate>
        <ReadingFields idPrefix="today" text={text} onChange={edit} errors={errors} diaExtra={diaExtra} sysRef={sysRef} />

        <div className="today-meta">
          <button type="button" className="link-btn" aria-expanded={noteOpen} onClick={() => setNoteOpen((o) => !o)}>
            {noteOpen ? '− note' : '+ note'}
          </button>
          <label className="time-chip chip">
            <span aria-hidden="true">{timeLabel} ✎</span>
            <input
              type="datetime-local"
              aria-label="Time taken"
              max={now}
              value={takenAt}
              onChange={(e) => { setPicked(e.target.value || null); setErrors({}) }}
            />
          </label>
        </div>
        {errors.takenAt && <div className="field-err">{errors.takenAt}</div>}
        {noteOpen && (
          <>
            <textarea className="note-box" aria-label="Note" rows={2} maxLength={280} value={note} onChange={(e) => setNote(e.target.value)} />
            {errors.note && <div className="field-err">{errors.note}</div>}
          </>
        )}

        {banner && <div className="banner-err" role="alert">{banner}</div>}
        <button type="submit" className="btn-primary save" disabled={!valid || saving}>
          {saving ? 'Saving…' : `Save reading ${count + 1}`}
        </button>
      </form>

      {saved && (
        <UndoToast key={saved.id} message={`Saved reading ${saved.n}`} onUndo={() => void undo()} onDone={() => setSaved(null)} />
      )}
    </section>
  )
}
