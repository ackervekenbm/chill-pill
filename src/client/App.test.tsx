// Copyright © 2026 Bram Van Den Ackerveken (https://github.com/ackervekenbm)
// SPDX-License-Identifier: AGPL-3.0-or-later

import { render, screen, waitFor } from '@testing-library/react'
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
  await userEvent.click(screen.getByRole('button', { name: 'Delete' }))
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
