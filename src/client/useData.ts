// Copyright © 2026 Bram Van Den Ackerveken (https://github.com/ackervekenbm)
// SPDX-License-Identifier: AGPL-3.0-or-later

import { useCallback, useEffect, useRef, useState } from 'react'
import type { Medication, NewMedication, NewReading, Reading, ReadingPatch, Settings } from '../shared/types'
import { DEFAULT_SETTINGS } from '../shared/types'
import * as api from './api'

const byTime = (a: Reading, b: Reading) => a.takenAt.localeCompare(b.takenAt) || a.id - b.id
const byDate = (a: Medication, b: Medication) => a.date.localeCompare(b.date) || a.id - b.id

/**
 * The only place that talks to api.ts. Mutations reject on failure (callers
 * keep their typed values and show the error) and patch local state from the
 * server's answer instead of refetching.
 */
export function useData() {
  const [readings, setReadings] = useState<Reading[]>([])
  const [medications, setMedications] = useState<Medication[]>([])
  const [settings, setSettings] = useState<Settings>(DEFAULT_SETTINGS)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const writes = useRef({ open: 0, done: 0 })
  // Reload quietly. A failure keeps what is on screen (no error screen over typed values).
  const refresh = useCallback(() => {
    const { done } = writes.current
    Promise.all([api.getReadings(), api.getMedications(), api.getSettings()]).then(
      ([r, m, s]) => {
        // A save that overlaps this refresh makes its answer outdated: keep what the save put on screen.
        if (writes.current.open > 0 || writes.current.done !== done) return
        setReadings(r)
        setMedications(m)
        setSettings(s)
        setError(null)
      },
      () => {},
    )
  }, [])
  const write = useCallback(async <T,>(request: Promise<T>): Promise<T> => {
    writes.current.open++
    try {
      const answer = await request
      writes.current.done++
      return answer
    } catch (e) {
      if (api.isLostAnswer(e)) refresh() // it may have been stored: show what the server has
      throw e
    } finally {
      writes.current.open--
    }
  }, [refresh])

  const reload = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const [r, m, s] = await Promise.all([api.getReadings(), api.getMedications(), api.getSettings()])
      setReadings(r)
      setMedications(m)
      setSettings(s)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'could not load')
    } finally {
      setLoading(false)
    }
  }, [])

  // PWA resumed from the background, or the connection is back.
  useEffect(() => {
    const onVisible = () => {
      if (document.visibilityState === 'visible') refresh()
    }
    document.addEventListener('visibilitychange', onVisible)
    window.addEventListener('online', refresh)
    return () => {
      document.removeEventListener('visibilitychange', onVisible)
      window.removeEventListener('online', refresh)
    }
  }, [refresh])

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- initial load
    void reload()
  }, [reload])

  const addReading = useCallback(async (r: NewReading) => {
    const created = await write(api.addReading(r))
    setReadings((all) => [...all, created].sort(byTime))
    return created
  }, [write])
  const updateReading = useCallback(async (id: number, p: ReadingPatch) => {
    const updated = await write(api.patchReading(id, p))
    setReadings((all) => all.map((x) => (x.id === id ? updated : x)).sort(byTime))
    return updated
  }, [write])
  const removeReading = useCallback(async (id: number) => {
    await write(api.deleteReading(id))
    setReadings((all) => all.filter((x) => x.id !== id))
  }, [write])
  const addMedication = useCallback(async (m: NewMedication) => {
    const created = await write(api.addMedication(m))
    setMedications((all) => [...all, created].sort(byDate))
    return created
  }, [write])
  const updateMedication = useCallback(async (id: number, p: Partial<NewMedication>) => {
    const updated = await write(api.patchMedication(id, p))
    setMedications((all) => all.map((x) => (x.id === id ? updated : x)).sort(byDate))
    return updated
  }, [write])
  const removeMedication = useCallback(async (id: number) => {
    await write(api.deleteMedication(id))
    setMedications((all) => all.filter((x) => x.id !== id))
  }, [write])
  const saveSettings = useCallback(async (s: Settings) => {
    const saved = await write(api.putSettings(s))
    setSettings(saved)
    return saved
  }, [write])

  return {
    readings, medications, settings, loading, error,
    addReading, updateReading, removeReading,
    addMedication, updateMedication, removeMedication,
    saveSettings, reload,
  }
}

export type Data = ReturnType<typeof useData>
