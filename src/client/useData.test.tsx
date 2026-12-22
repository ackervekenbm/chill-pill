// Copyright © 2026 Bram Van Den Ackerveken (https://github.com/ackervekenbm)
// SPDX-License-Identifier: AGPL-3.0-or-later

import { act, renderHook, waitFor } from '@testing-library/react'
import { expect, it } from 'vitest'
import { fakeApi, reading } from './test/fakeApi'
import { addReading } from './api'
import { useData } from './useData'

const NEW = { takenAt: '2026-11-21T08:00', sys: 130, dia: 85, pulse: 65 }

it('adds a reading and re-sorts when an edit moves its date', async () => {
  fakeApi({ readings: [reading({ id: 1, takenAt: '2026-11-20T08:00' }), reading({ id: 2, takenAt: '2026-11-22T08:00' })] })
  const { result } = renderHook(() => useData())
  await waitFor(() => expect(result.current.loading).toBe(false))
  let id = 0
  await act(async () => {
    id = (await result.current.addReading(NEW)).id
  })
  expect(result.current.readings.map((r) => r.takenAt.slice(0, 10))).toEqual(['2026-11-20', '2026-11-21', '2026-11-22'])
  await act(async () => {
    await result.current.updateReading(id, { takenAt: '2026-11-19T08:00' })
  })
  expect(result.current.readings.map((r) => r.id)).toEqual([id, 1, 2])
})

it('a rejected mutation leaves state unchanged', async () => {
  const api = fakeApi({ readings: [reading()] })
  const { result } = renderHook(() => useData())
  await waitFor(() => expect(result.current.loading).toBe(false))
  api.failNext()
  await act(async () => {
    await expect(result.current.addReading(NEW)).rejects.toThrow()
  })
  expect(result.current.readings).toHaveLength(1)
})

it('refreshes silently when the app becomes visible again, and keeps state if that fails', async () => {
  const api = fakeApi({ readings: [reading({ id: 1 })] })
  const { result } = renderHook(() => useData())
  await waitFor(() => expect(result.current.loading).toBe(false))
  await addReading(NEW)
  await act(async () => {
    document.dispatchEvent(new Event('visibilitychange'))
  })
  await waitFor(() => expect(result.current.readings).toHaveLength(2))
  api.failNext()
  await act(async () => {
    document.dispatchEvent(new Event('visibilitychange'))
  })
  expect(result.current.error).toBeNull()
  expect(result.current.readings).toHaveLength(2)
})

it('ignores a refresh that was overtaken by a save', async () => {
  const api = fakeApi({ readings: [reading({ id: 1 })] })
  const { result } = renderHook(() => useData())
  await waitFor(() => expect(result.current.loading).toBe(false))
  const answer = api.fetch.getMockImplementation()!
  let release!: () => void
  const held = new Promise<void>((r) => { release = r })
  api.fetch.mockImplementation(async (url, init) => {
    const res = await answer(url, init) // the server answers now, the answer arrives late
    if (!init?.method) await held
    return res
  })
  act(() => void document.dispatchEvent(new Event('visibilitychange')))
  await act(async () => void (await result.current.addReading(NEW)))
  expect(result.current.readings).toHaveLength(2)
  await act(async () => {
    release()
    await new Promise((r) => setTimeout(r))
  })
  expect(result.current.readings).toHaveLength(2)
})

it('does not list a reading twice when a refresh brings it before the save is answered', async () => {
  const api = fakeApi({ readings: [reading({ id: 1 })] })
  const { result } = renderHook(() => useData())
  await waitFor(() => expect(result.current.loading).toBe(false))
  const answer = api.fetch.getMockImplementation()!
  let release!: () => void
  const held = new Promise<void>((r) => { release = r })
  api.fetch.mockImplementation(async (url, init) => {
    const res = await answer(url, init)
    if (init?.method === 'POST') await held
    return res
  })
  let saving!: Promise<unknown>
  await act(async () => {
    saving = result.current.addReading(NEW)
    document.dispatchEvent(new Event('visibilitychange'))
    await new Promise((r) => setTimeout(r))
  })
  await act(async () => {
    release()
    await saving
  })
  expect(result.current.readings.map((r) => r.id)).toEqual([1, 2])
})
