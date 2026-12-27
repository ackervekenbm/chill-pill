// Copyright © 2026 Bram Van Den Ackerveken (https://github.com/ackervekenbm)
// SPDX-License-Identifier: AGPL-3.0-or-later

import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { DEFAULT_SETTINGS } from '../../shared/types'
import { SettingsScreen } from './SettingsScreen'

const setup = (onSave = vi.fn().mockResolvedValue(undefined)) => {
  render(<SettingsScreen settings={DEFAULT_SETTINGS} onSave={onSave} />)
  return onSave
}

describe('SettingsScreen', () => {
  it('picking a theme applies and saves it', async () => {
    const onSave = setup()
    await userEvent.click(screen.getByRole('radio', { name: /Warm editorial/ }))
    expect(document.documentElement.dataset.theme).toBe('editorial')
    expect(onSave).toHaveBeenCalledWith({ ...DEFAULT_SETTINGS, theme: 'editorial' })
  })

  it('reverts the theme and shows the error when saving fails', async () => {
    document.documentElement.dataset.theme = 'calm'
    setup(vi.fn().mockRejectedValue(new Error('offline')))
    await userEvent.click(screen.getByRole('radio', { name: /Dark dashboard/ }))
    expect(await screen.findByRole('alert')).toHaveTextContent('offline')
    expect(document.documentElement.dataset.theme).toBe('calm')
    expect(screen.getByRole('radio', { name: /Clinical calm/ })).toBeChecked()
  })

  it('saves a valid target on blur', async () => {
    const onSave = setup()
    const sys = screen.getByLabelText('Systolic target')
    await userEvent.clear(sys)
    await userEvent.type(sys, '130')
    await userEvent.tab()
    await waitFor(() => expect(onSave).toHaveBeenCalledWith({ ...DEFAULT_SETTINGS, targetSys: 130 }))
  })

  it('picking a theme right after editing a target keeps the new target', async () => {
    const onSave = setup()
    const sys = screen.getByLabelText('Systolic target')
    await userEvent.clear(sys)
    await userEvent.type(sys, '130')
    await userEvent.click(screen.getByRole('radio', { name: /Warm editorial/ }))
    await waitFor(() => expect(onSave).toHaveBeenCalledTimes(2))
    expect(onSave).toHaveBeenLastCalledWith({ ...DEFAULT_SETTINGS, targetSys: 130, theme: 'editorial' })
  })

  it('does not save an out-of-range target', async () => {
    const onSave = setup()
    const sys = screen.getByLabelText('Systolic target')
    await userEvent.clear(sys)
    await userEvent.type(sys, '300')
    await userEvent.tab()
    expect(screen.getByRole('alert')).toBeInTheDocument()
    expect(onSave).not.toHaveBeenCalled()
  })

  it('names the range first when a target is both out of range and too low', async () => {
    setup()
    const sys = screen.getByLabelText('Systolic target')
    await userEvent.clear(sys)
    await userEvent.type(sys, '5')
    await userEvent.tab()
    expect(screen.getByRole('alert')).toHaveTextContent('Systolic must be 60–260')
  })

  it('requires systolic above diastolic', async () => {
    const onSave = setup()
    const sys = screen.getByLabelText('Systolic target')
    await userEvent.clear(sys)
    await userEvent.type(sys, '80')
    await userEvent.tab()
    expect(screen.getByRole('alert')).toHaveTextContent('Systolic target must be higher than diastolic')
    expect(onSave).not.toHaveBeenCalled()
  })

  it('takes over a change made on another device, and does not save the old values back', async () => {
    const onSave = vi.fn().mockResolvedValue(undefined)
    const { rerender } = render(<SettingsScreen settings={DEFAULT_SETTINGS} onSave={onSave} />)
    rerender(<SettingsScreen settings={{ theme: 'dashboard', targetSys: 130, targetDia: 80 }} onSave={onSave} />)
    expect(screen.getByRole('radio', { name: /Dark dashboard/ })).toBeChecked()
    await userEvent.click(screen.getByLabelText('Systolic target'))
    await userEvent.tab()
    expect(screen.getByLabelText('Systolic target')).toHaveValue('130')
    expect(onSave).not.toHaveBeenCalled()
  })

  it('keeps what is typed while the previous save is answered', async () => {
    const { rerender } = render(<SettingsScreen settings={DEFAULT_SETTINGS} onSave={() => new Promise(() => {})} />)
    const sys = screen.getByLabelText('Systolic target')
    await userEvent.clear(sys)
    await userEvent.type(sys, '130')
    await userEvent.tab()
    await userEvent.clear(sys)
    await userEvent.type(sys, '12')
    rerender(<SettingsScreen settings={{ ...DEFAULT_SETTINGS, targetSys: 130 }} onSave={vi.fn()} />)
    expect(sys).toHaveValue('12')
  })

  it('keeps a half-typed target when something else changed', async () => {
    const { rerender } = render(<SettingsScreen settings={DEFAULT_SETTINGS} onSave={vi.fn()} />)
    await userEvent.type(screen.getByLabelText('Systolic target'), '{Backspace}')
    rerender(<SettingsScreen settings={{ ...DEFAULT_SETTINGS, theme: 'editorial' }} onSave={vi.fn()} />)
    expect(screen.getByLabelText('Systolic target')).toHaveValue('13')
  })

  it('links to the export and the report', () => {
    setup()
    expect(screen.getByRole('link', { name: /Export CSV/ })).toHaveAttribute('href', '/api/export.csv')
    expect(screen.getByRole('link', { name: /Export CSV/ })).toHaveAttribute('download')
    expect(screen.getByRole('link', { name: /Doctor report/ })).toHaveAttribute('href', '/report')
  })

})

describe('About', () => {
  const href = (name: string | RegExp) => screen.getByRole('link', { name }).getAttribute('href')

  it('shows a local build as a development build and links the repo', () => {
    setup()
    const about = within(screen.getByRole('region', { name: 'About' }))
    expect(about.getByText('development build')).toBeInTheDocument()
    expect(href('ackervekenbm/chill-pill')).toBe('https://github.com/ackervekenbm/chill-pill')
    expect(href('Report an issue')).toBe('https://github.com/ackervekenbm/chill-pill/issues/new?template=bug.yml&version=dev')
    expect(href('ackervekenbm')).toBe('https://github.com/ackervekenbm')
    expect(href('AGPL-3.0-or-later')).toBe('https://github.com/ackervekenbm/chill-pill/blob/main/LICENSE')
  })

  it('links an image build to its commit', () => {
    const build = { sha: 'abcdef1234567890', time: '2026-11-19T14:05:00+01:00', repo: 'someone/chill-pill', license: '' }
    render(<SettingsScreen settings={DEFAULT_SETTINGS} onSave={vi.fn()} build={build} />)
    expect(href('abcdef1')).toBe('https://github.com/someone/chill-pill/commit/abcdef1234567890')
    expect(href('Report an issue')).toBe('https://github.com/someone/chill-pill/issues/new?template=bug.yml&version=abcdef1234567890')
    expect(screen.getByText(/19 Nov 2026/)).toBeInTheDocument()
    expect(screen.getByText('not chosen yet')).toBeInTheDocument()
    for (const a of within(screen.getByRole('region', { name: 'About' })).getAllByRole('link')) expect(a).toHaveAttribute('rel', 'noopener noreferrer')
  })
})
