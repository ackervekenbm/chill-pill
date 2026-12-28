// Copyright © 2026 Bram Van Den Ackerveken (https://github.com/ackervekenbm)
// SPDX-License-Identifier: AGPL-3.0-or-later

import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'

interface Props {
  message: string
  onUndo: () => void
  onDone: () => void
}

export function UndoToast({ message, onUndo, onDone }: Props) {
  const [held, setHeld] = useState(false) // while pointed at or focused, so it can't vanish under you
  useEffect(() => {
    if (held) return
    const t = setTimeout(() => onDone(), 6000)
    return () => clearTimeout(t)
  // eslint-disable-next-line react-hooks/exhaustive-deps -- a new onDone must not restart the timer; the caller's key does
  }, [held])
  // On the body, so it stays visible when its card's tab is hidden.
  return createPortal(
    <div
      className="toast" role="status"
      onMouseEnter={() => setHeld(true)} onMouseLeave={(e) => setHeld(e.currentTarget.contains(document.activeElement))} onFocus={() => setHeld(true)} onBlur={(e) => setHeld(e.currentTarget.matches(':hover'))}
    >
      <span>{message}</span>
      <button type="button" className="toast-undo" onClick={onUndo}>Undo</button>
    </div>,
    document.body,
  )
}
