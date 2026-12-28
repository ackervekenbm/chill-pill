// Copyright © 2026 Bram Van Den Ackerveken (https://github.com/ackervekenbm)
// SPDX-License-Identifier: AGPL-3.0-or-later

import { act, fireEvent, render, screen } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import { UndoToast } from './UndoToast'

it('goes away by itself, but not while it is pointed at or focused', () => {
  vi.useFakeTimers()
  const onDone = vi.fn()
  render(<UndoToast message="Reading deleted" onUndo={() => {}} onDone={onDone} />)
  const undo = screen.getByRole('button', { name: 'Undo' })
  const wait = () => act(() => vi.advanceTimersByTime(6000))
  fireEvent.mouseEnter(screen.getByRole('status'))
  wait()
  act(() => undo.focus())
  fireEvent.mouseLeave(screen.getByRole('status')) // still focused
  wait()
  expect(onDone).not.toHaveBeenCalled()
  act(() => undo.blur())
  wait()
  expect(onDone).toHaveBeenCalledTimes(1)
})
