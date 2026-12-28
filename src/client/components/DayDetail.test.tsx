// Copyright © 2026 Bram Van Den Ackerveken (https://github.com/ackervekenbm)
// SPDX-License-Identifier: AGPL-3.0-or-later

import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, it, vi } from 'vitest'
import { addDays, nowLocal } from '../../shared/dates'
import { dayAverages } from '../../shared/stats'
import { ApiError } from '../api'
import { reading } from '../test/fakeApi'
import { DayDetail } from './DayDetail'
import { HistoryPanel } from './HistoryPanel'
import { useData } from '../useData'
import { fakeApi } from '../test/fakeApi'
import { DEFAULT_SETTINGS } from '../../shared/types'

const rs = [
  reading({ id: 1, takenAt: '2026-11-20T08:00', sys: 150, dia: 95, pulse: 70, note: 'after a walk' }),
  reading({ id: 2, takenAt: '2026-11-20T19:30', sys: 140, dia: 91, pulse: 72 }),
  reading({ id: 3, takenAt: '2026-11-18', sys: 120, dia: 78, pulse: 60 }),
]
const day = (day: string) => dayAverages(rs).find((d) => d.day === day)!
const setup = (d = day('2026-11-20'), over: Partial<Parameters<typeof DayDetail>[0]> = {}) => {
  const p = { onEdit: vi.fn(async (id: number) => reading({ id })), onDelete: vi.fn(), onClose: vi.fn() }
  render(<DayDetail day={d} {...p} {...over} />)
  return p
}
const box = (n: string) => screen.getByRole('textbox', { name: n })

it('lists the day readings with times, note, and a dash for date-only', () => {
  setup()
  expect(screen.getByText('08:00')).toBeInTheDocument()
  expect(screen.getByText('19:30')).toBeInTheDocument()
  expect(screen.getByText('after a walk')).toBeInTheDocument()
})
it('shows a dash instead of a time for a date-only reading', () => {
  setup(day('2026-11-18'))
  expect(screen.getByText('—')).toBeInTheDocument()
})
it('goes back', async () => {
  const p = setup()
  await userEvent.click(screen.getByRole('button', { name: /back/i }))
  expect(p.onClose).toHaveBeenCalled()
})
it('edits values and saves a patch', async () => {
  const p = setup()
  await userEvent.click(screen.getAllByRole('button', { name: /^Edit/ })[0])
  await userEvent.clear(box('SYS'))
  await userEvent.type(box('SYS'), '138')
  await userEvent.click(screen.getByRole('button', { name: 'Save' }))
  expect(p.onEdit).toHaveBeenCalledWith(1, expect.objectContaining({ sys: 138, dia: 95, pulse: 70, takenAt: '2026-11-20T08:00', note: 'after a walk' }))
})
it('keeps a date-only reading date-only when saved without a time', async () => {
  const p = setup(day('2026-11-18'))
  await userEvent.click(screen.getByRole('button', { name: /^Edit/ }))
  await userEvent.clear(box('PULSE'))
  await userEvent.type(box('PULSE'), '64')
  await userEvent.click(screen.getByRole('button', { name: 'Save' }))
  expect(p.onEdit).toHaveBeenCalledWith(3, expect.objectContaining({ takenAt: '2026-11-18', pulse: 64 }))
})
it('keeps typed values and alerts when the save fails', async () => {
  setup(day('2026-11-20'), { onEdit: vi.fn().mockRejectedValue(new ApiError(0, "Can't reach Chill Pill.")) })
  await userEvent.click(screen.getAllByRole('button', { name: /^Edit/ })[0])
  await userEvent.clear(box('SYS'))
  await userEvent.type(box('SYS'), '138')
  await userEvent.click(screen.getByRole('button', { name: 'Save' }))
  expect(await screen.findByRole('alert')).toHaveTextContent("Can't reach")
  expect(box('SYS')).toHaveValue('138')
})
it('refuses to move a reading into the future', async () => {
  const p = setup()
  await userEvent.click(screen.getAllByRole('button', { name: /^Edit/ })[0])
  fireEvent.change(screen.getByLabelText('Date'), { target: { value: addDays(nowLocal(), 1) } })
  await userEvent.click(screen.getByRole('button', { name: 'Save' }))
  expect(screen.getByText('Reading is in the future')).toBeInTheDocument()
  expect(p.onEdit).not.toHaveBeenCalled()
})
it('refuses a year typed with two digits', async () => {
  const p = setup()
  await userEvent.click(screen.getAllByRole('button', { name: /^Edit/ })[0])
  fireEvent.change(screen.getByLabelText('Date'), { target: { value: '0026-11-20' } })
  await userEvent.click(screen.getByRole('button', { name: 'Save' }))
  expect(screen.getByText('Check the year')).toBeInTheDocument()
  expect(p.onEdit).not.toHaveBeenCalled()
})
it('still edits a reading whose time is ahead after travelling west', async () => {
  const takenAt = `${addDays(nowLocal(), 1)}T08:00`
  const p = setup(dayAverages([reading({ id: 7, takenAt })])[0])
  await userEvent.click(screen.getByRole('button', { name: /^Edit/ }))
  await userEvent.type(screen.getByRole('textbox', { name: 'Note' }), 'on the plane')
  await userEvent.click(screen.getByRole('button', { name: 'Save' }))
  expect(p.onEdit).toHaveBeenCalledWith(7, expect.objectContaining({ takenAt, note: 'on the plane' }))
})
it('blocks Save on an invalid value', async () => {
  setup()
  await userEvent.click(screen.getAllByRole('button', { name: /^Edit/ })[0])
  await userEvent.clear(box('DIA'))
  await userEvent.type(box('DIA'), '160')
  expect(screen.getByRole('button', { name: 'Save' })).toBeDisabled()
})
it('cancel leaves the reading alone', async () => {
  const p = setup()
  await userEvent.click(screen.getAllByRole('button', { name: /^Edit/ })[0])
  await userEvent.click(screen.getByRole('button', { name: 'Cancel' }))
  expect(p.onEdit).not.toHaveBeenCalled()
  expect(screen.getAllByRole('button', { name: /^Edit/ })).toHaveLength(2)
})

function Harness() {
  const d = useData()
  return d.loading ? null : (
    <HistoryPanel readings={d.readings} settings={DEFAULT_SETTINGS} onAdd={d.addReading} onUpdate={d.updateReading} onRemove={d.removeReading} />
  )
}

it('moves a reading to another day when its date is edited, dropping the emptied day', async () => {
  fakeApi({ readings: rs })
  render(<Harness />)
  await userEvent.click(await screen.findByRole('button', { name: /Wed 18 Nov/ }))
  await userEvent.click(screen.getByRole('button', { name: /^Edit/ }))
  const date = screen.getByLabelText('Date')
  await userEvent.clear(date)
  await userEvent.type(date, '2026-11-19')
  await userEvent.click(screen.getByRole('button', { name: 'Save' }))
  // the old day is now empty, so the panel falls back to the list
  const list = await screen.findAllByRole('button', { name: /Nov/ })
  expect(list.map((b) => b.textContent)).toEqual([expect.stringContaining('Fri 20 Nov'), expect.stringContaining('Thu 19 Nov')])
})

it('deletes immediately with Undo that re-adds the same reading', async () => {
  const api = fakeApi({ readings: rs })
  render(<Harness />)
  await userEvent.click(await screen.findByRole('button', { name: /Wed 18 Nov/ }))
  await userEvent.click(screen.getByRole('button', { name: /^Delete/ }))
  expect(api.calls.some((c) => c.method === 'DELETE' && c.path === '/api/readings/3')).toBe(true)
  await userEvent.click(await screen.findByRole('button', { name: 'Undo' }))
  await waitFor(() => expect(api.calls.some((c) => c.method === 'POST' && (c.body as { takenAt: string }).takenAt === '2026-11-18')).toBe(true))
  const post = api.calls.find((c) => c.method === 'POST')!
  expect(post.body).toEqual({ takenAt: '2026-11-18', sys: 120, dia: 78, pulse: 60, note: null })
  expect(within(document.body).queryByRole('button', { name: 'Undo' })).toBeNull()
})

it('says which reading Edit and Delete are for', () => {
  setup()
  const names = screen.getAllByRole('button', { name: /^(Edit|Delete)/ }).map((b) => b.getAttribute('aria-label'))
  expect(new Set(names).size).toBe(names.length)
  expect(names[0]).toMatch(/^Edit \d+\/\d+ at \d\d:\d\d$/)
})

it('requires a time on a timed reading', async () => {
  setup()
  await userEvent.click(screen.getAllByRole('button', { name: /^Edit/ })[0])
  await userEvent.clear(screen.getByLabelText('Time'))
  expect(screen.getByRole('alert')).toHaveTextContent('Time required')
  expect(screen.getByRole('button', { name: 'Save' })).toBeDisabled()
})
it('rejects 1e2 like the Today card does', async () => {
  setup()
  await userEvent.click(screen.getAllByRole('button', { name: /^Edit/ })[0])
  await userEvent.clear(box('SYS'))
  await userEvent.type(box('SYS'), '1e2')
  expect(screen.getByText(/numbers only/i)).toBeInTheDocument()
  expect(screen.getByRole('button', { name: 'Save' })).toBeDisabled()
})
it('does not flash a range error while DIA is cleared or one digit in', async () => {
  setup()
  await userEvent.click(screen.getAllByRole('button', { name: /^Edit/ })[0])
  await userEvent.clear(box('DIA'))
  await userEvent.type(box('DIA'), '9')
  expect(document.querySelector('.field-err:not(:empty)')).toBeNull()
  expect(screen.getByRole('button', { name: 'Save' })).toBeDisabled()
})
it('returns focus to the Edit button after cancel, and to the heading on open', async () => {
  setup()
  expect(screen.getByRole('heading', { name: /Nov/ })).toHaveFocus()
  await userEvent.click(screen.getAllByRole('button', { name: /^Edit/ })[1])
  await userEvent.click(screen.getByRole('button', { name: 'Cancel' }))
  expect(screen.getAllByRole('button', { name: /^Edit/ })[1]).toHaveFocus()
})
it('puts focus back on the day row after Back', async () => {
  fakeApi({ readings: rs })
  render(<Harness />)
  const row = await screen.findByRole('button', { name: /Wed 18 Nov/ })
  await userEvent.click(row)
  await userEvent.click(screen.getByRole('button', { name: /back/i }))
  expect(screen.getByRole('button', { name: /Wed 18 Nov/ })).toHaveFocus()
})
it('keeps the deleted reading for a retry when Undo fails', async () => {
  const api = fakeApi({ readings: rs })
  render(<Harness />)
  await userEvent.click(await screen.findByRole('button', { name: /Wed 18 Nov/ }))
  await userEvent.click(screen.getByRole('button', { name: /^Delete/ }))
  api.failNext(1)
  await userEvent.click(await screen.findByRole('button', { name: 'Undo' }))
  await userEvent.click(await screen.findByRole('button', { name: 'Retry' }))
  await waitFor(() => expect(screen.queryByRole('alert')).toBeNull())
  expect(await screen.findByRole('button', { name: /Wed 18 Nov/ })).toBeInTheDocument()
})
it('a double tap on Delete deletes once, without an error', async () => {
  const api = fakeApi({ readings: rs })
  render(<Harness />)
  await userEvent.click(await screen.findByRole('button', { name: /Wed 18 Nov/ }))
  const del = screen.getByRole('button', { name: /^Delete/ })
  fireEvent.click(del)
  fireEvent.click(del)
  await screen.findByRole('button', { name: 'Undo' })
  expect(api.writes()).toHaveLength(1)
  expect(screen.queryByRole('alert')).toBeNull()
})
