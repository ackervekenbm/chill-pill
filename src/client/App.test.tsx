// Copyright © 2026 Bram Van Den Ackerveken (https://github.com/ackervekenbm)
// SPDX-License-Identifier: AGPL-3.0-or-later

import { act, fireEvent, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, it, vi } from 'vitest'
import { App } from './App'
import { fakeApi, medication, reading } from './test/fakeApi'

it('shows the shell already in the saved theme', async () => {
  fakeApi({ settings: { theme: 'dashboard', targetSys: 135, targetDia: 85 } })
  // Read the theme the instant the nav lands in the DOM: an effect that runs later (after paint) would still show 'calm' here.
  const themeWhenShown = await new Promise<string | undefined>((resolve) => {
    const mo = new MutationObserver(() => {
      if (!document.querySelector('nav[aria-label="Main"]')) return
      mo.disconnect()
      resolve(document.documentElement.dataset.theme)
    })
    mo.observe(document.body, { childList: true, subtree: true })
    render(<App />)
  })
  expect(themeWhenShown).toBe('dashboard')
  expect(screen.getByRole('navigation', { name: 'Main' })).toBeInTheDocument()
})

it('offers a retry when loading fails', async () => {
  const api = fakeApi()
  api.failNext(3)
  render(<App />)
  await userEvent.click(await screen.findByRole('button', { name: 'Try again' }))
  expect(await screen.findByRole('navigation', { name: 'Main' })).toBeInTheDocument()
})

const tab = (name: string) => screen.getByRole('button', { name })

it.each(['phone', 'desktop'])('keeps Undo for a deleted reading while another tab is open (%s)', async (device) => {
  if (device === 'desktop') vi.stubGlobal('matchMedia', () => ({ matches: true, addEventListener: () => {}, removeEventListener: () => {} }))
  const api = fakeApi({ readings: [reading({ takenAt: '2026-11-20T08:00' })] })
  render(<App />)
  await screen.findByRole('navigation', { name: 'Main' })
  if (device === 'phone') await userEvent.click(tab('History'))
  await userEvent.click(screen.getByRole('button', { name: /Fri 20 Nov/ }))
  await userEvent.click(screen.getByRole('button', { name: /^Delete/ }))
  await screen.findByRole('button', { name: 'Undo' })
  await userEvent.click(tab('Settings'))
  expect(screen.queryByRole('region', { name: 'History' })).toBeNull()
  await userEvent.click(screen.getByRole('button', { name: 'Undo' }))
  await waitFor(() => expect(api.readings()).toHaveLength(1))
})

it('keeps Undo for a deleted medication change while another tab is open', async () => {
  const api = fakeApi({ medications: [medication()] })
  render(<App />)
  await userEvent.click(await screen.findByRole('button', { name: 'Medication' }))
  await userEvent.click(screen.getByRole('button', { name: /^Delete/ }))
  await screen.findByRole('button', { name: 'Undo' })
  await userEvent.click(tab('Today'))
  expect(screen.queryByRole('region', { name: 'Medication' })).toBeNull()
  await userEvent.click(screen.getByRole('button', { name: 'Undo' }))
  await waitFor(() => expect(api.medications()).toHaveLength(1))
})

const typeReading = async () => {
  await screen.findByRole('navigation', { name: 'Main' })
  for (const [box, v] of [['SYS', '131'], ['DIA', '82'], ['PULSE', '64']]) await userEvent.type(screen.getByRole('textbox', { name: box }), v)
}

it('keeps a typed reading while another tab is open', async () => {
  fakeApi()
  render(<App />)
  await typeReading()
  await userEvent.click(tab('History'))
  expect(screen.queryByRole('textbox', { name: 'SYS' })).toBeNull()
  await userEvent.click(tab('Today'))
  expect(screen.getByRole('textbox', { name: 'SYS' })).toHaveValue('131')
})

it('forgets a picked time without a reading when another tab opens, and keeps one with a reading', async () => {
  fakeApi()
  render(<App />)
  await screen.findByRole('navigation', { name: 'Main' })
  const time = () => screen.getByLabelText('Time taken')
  const pick = () => fireEvent.change(time(), { target: { value: '2026-11-20T08:00' } })
  const visit = async () => { await userEvent.click(tab('History')); await userEvent.click(tab('Today')) }
  pick()
  await visit()
  expect(time()).not.toHaveValue('2026-11-20T08:00')
  // a message about that time goes with it
  await typeReading()
  fireEvent.change(time(), { target: { value: '0026-11-20T08:00' } })
  await userEvent.click(screen.getByRole('button', { name: 'Save reading 1' }))
  expect(screen.getByText('Check the year')).toBeInTheDocument()
  for (const name of ['SYS', 'DIA', 'PULSE']) await userEvent.clear(screen.getByRole('textbox', { name }))
  await visit()
  expect(screen.queryByText('Check the year')).toBeNull()
  pick()
  await userEvent.type(screen.getByRole('textbox', { name: 'SYS' }), '131')
  await visit()
  expect(time()).toHaveValue('2026-11-20T08:00')
})

it('still shows a failed save after a visit to another tab', async () => {
  const api = fakeApi()
  render(<App />)
  await typeReading()
  let answer!: () => void
  api.fetch.mockImplementationOnce(() => new Promise((r) => { answer = () => r(new Response('{"error":"database is locked"}', { status: 500 })) }))
  await userEvent.click(screen.getByRole('button', { name: 'Save reading 1' }))
  await userEvent.click(tab('History'))
  answer()
  await userEvent.click(tab('Today'))
  expect(await screen.findByRole('alert')).toHaveTextContent('database is locked')
  expect(screen.getByRole('textbox', { name: 'SYS' })).toHaveValue('131')
})

it('keeps a typed reading when the screen gets wide', async () => {
  const listeners: Array<() => void> = []
  const mq = { matches: false, addEventListener: (_: string, f: () => void) => { listeners.push(f) }, removeEventListener: () => {} }
  vi.stubGlobal('matchMedia', (q: string) => (q === '(min-width: 900px)' ? mq : { matches: false }))
  fakeApi()
  render(<App />)
  await typeReading()
  mq.matches = true
  act(() => listeners.forEach((f) => f()))
  expect(screen.queryByRole('button', { name: 'History' })).toBeNull()
  expect(screen.getByRole('textbox', { name: 'SYS' })).toHaveValue('131')
})

it('takes the Undo of a saved reading away with its tab, so it cannot cover the one for a delete', async () => {
  const api = fakeApi({ readings: [reading({ takenAt: '2026-11-20T08:00' })] })
  render(<App />)
  await typeReading()
  await userEvent.click(screen.getByRole('button', { name: 'Save reading 1' }))
  await screen.findByText('Saved reading 1')
  await userEvent.click(tab('History'))
  expect(screen.queryByText('Saved reading 1')).toBeNull()
  await userEvent.click(screen.getByRole('button', { name: /Fri 20 Nov/ }))
  await userEvent.click(screen.getByRole('button', { name: /^Delete/ }))
  await userEvent.click(await screen.findByRole('button', { name: 'Undo' }))
  await waitFor(() => expect(api.readings()).toHaveLength(2))
  await userEvent.click(tab('Today'))
  expect(screen.queryByText('Saved reading 1')).toBeNull()
})

it('is ready for typing again after a visit to another tab', async () => {
  fakeApi()
  render(<App />)
  await screen.findByRole('navigation', { name: 'Main' })
  await userEvent.click(tab('Settings'))
  await userEvent.click(tab('Today'))
  expect(screen.getByRole('textbox', { name: 'SYS' })).toHaveFocus()
})

it('opens a tab at the top', async () => {
  fakeApi()
  render(<App />)
  await screen.findByRole('navigation', { name: 'Main' })
  document.documentElement.scrollTop = 500
  await userEvent.click(tab('History'))
  expect(document.documentElement.scrollTop).toBe(0)
})

/** The connection drops during the save; `stored` says whether the server got it. It stays down until the returned function is called. */
const dropConnection = (api: ReturnType<typeof fakeApi>, stored: boolean) => {
  const answer = api.fetch.getMockImplementation()!
  let down = false
  api.fetch.mockImplementation(async (url, init) => {
    if (init?.method === 'POST') down = true
    if (init?.method === 'POST' && stored) await answer(url, init)
    if (down) throw new TypeError('network')
    return answer(url, init)
  })
  return () => { api.fetch.mockImplementation(answer) }
}

it('warns after a lost answer, and says so once the reading turns out to be saved', async () => {
  const api = fakeApi()
  render(<App />)
  await typeReading()
  const reconnect = dropConnection(api, true)
  await userEvent.click(screen.getByRole('button', { name: 'Save reading 1' }))
  expect(await screen.findByRole('alert')).toHaveTextContent('may already be saved')
  expect(screen.getByRole('textbox', { name: 'SYS' })).toHaveValue('131')
  reconnect()
  window.dispatchEvent(new Event('online'))
  await waitFor(() => expect(screen.getByRole('alert')).toHaveTextContent('131/82 is saved'))
  expect(api.readings()).toHaveLength(1)
  expect(screen.getByRole('textbox', { name: 'SYS' })).toHaveValue('')
  expect(screen.getByRole('button', { name: /^Save reading/ })).toBeDisabled()
})

it('reloads at once after a lost answer', async () => {
  const api = fakeApi()
  render(<App />)
  await typeReading()
  const answer = api.fetch.getMockImplementation()!
  api.fetch.mockImplementation(async (url, init) => {
    const res = await answer(url, init)
    if (init?.method === 'POST') throw new TypeError('network')
    return res
  })
  await userEvent.click(screen.getByRole('button', { name: 'Save reading 1' }))
  await waitFor(() => expect(screen.getByRole('alert')).toHaveTextContent('131/82 is saved'))
})

it('keeps the warning when the save never arrived, and saves on the next try', async () => {
  const api = fakeApi()
  render(<App />)
  await typeReading()
  const reconnect = dropConnection(api, false)
  await userEvent.click(screen.getByRole('button', { name: 'Save reading 1' }))
  await screen.findByRole('alert')
  reconnect()
  window.dispatchEvent(new Event('online'))
  await new Promise((r) => setTimeout(r, 20))
  expect(screen.getByRole('alert')).toHaveTextContent('may already be saved')
  await userEvent.click(screen.getByRole('button', { name: 'Save reading 1' }))
  await screen.findByRole('button', { name: 'Undo' })
  expect(screen.queryByRole('alert')).toBeNull()
  expect(api.readings()).toHaveLength(1)
})

/** The server stores the next write, but its answer never arrives. */
const loseNextAnswer = (api: ReturnType<typeof fakeApi>) => {
  const answer = api.fetch.getMockImplementation()!
  api.fetch.mockImplementation(async (url, init) => {
    const res = await answer(url, init)
    if (init?.method !== 'POST') return res
    api.fetch.mockImplementation(answer)
    throw new TypeError('network')
  })
}

it.each(['History', 'Medication'])('%s: warns that an undone delete may already be back when the answer got lost', async (name) => {
  const api = fakeApi({ readings: [reading()], medications: [medication()] })
  render(<App />)
  await userEvent.click(await screen.findByRole('button', { name }))
  if (name === 'History') await userEvent.click(screen.getByRole('button', { name: /Fri 20 Nov/ }))
  await userEvent.click(screen.getByRole('button', { name: /^Delete/ }))
  loseNextAnswer(api)
  await userEvent.click(await screen.findByRole('button', { name: 'Undo' }))
  const alert = await screen.findByRole('alert')
  expect(alert).toHaveTextContent('may already be back')
  expect(alert).not.toHaveTextContent("Couldn't restore")
  // the list was reloaded, so the restored entry is there to see
  expect(await screen.findByRole('button', { name: name === 'History' ? /Fri 20 Nov/ : /^Edit Started/ })).toBeInTheDocument()
})

it('leaves the form alone when it was changed before the reading turned out to be saved', async () => {
  const api = fakeApi()
  render(<App />)
  await typeReading()
  const reconnect = dropConnection(api, true)
  await userEvent.click(screen.getByRole('button', { name: 'Save reading 1' }))
  await screen.findByRole('alert')
  await userEvent.type(screen.getByRole('textbox', { name: 'PULSE' }), '{Backspace}8')
  reconnect()
  window.dispatchEvent(new Event('online'))
  await waitFor(() => expect(screen.getByRole('alert')).toHaveTextContent('131/82 is saved'))
  expect(screen.getByRole('textbox', { name: 'PULSE' })).toHaveValue('68')
})

it('leaves the error screen by itself once the connection is back', async () => {
  const api = fakeApi()
  api.failNext(3)
  render(<App />)
  await screen.findByRole('button', { name: 'Try again' })
  window.dispatchEvent(new Event('online'))
  expect(await screen.findByRole('navigation', { name: 'Main' })).toBeInTheDocument()
})

it('welcomes a new user with the themes, until there is a reading', async () => {
  fakeApi()
  const { unmount } = render(<App />)
  await userEvent.click(await screen.findByRole('radio', { name: 'Dark dashboard' }))
  await waitFor(() => expect(document.documentElement.dataset.theme).toBe('dashboard'))
  expect(screen.getByRole('radio', { name: 'Dark dashboard' })).toBeChecked()
  unmount()
  fakeApi({ readings: [reading({ takenAt: '2026-11-20T08:00' })] })
  render(<App />)
  await screen.findByRole('navigation', { name: 'Main' })
  expect(screen.queryByText('Welcome to Chill Pill')).toBeNull()
})
