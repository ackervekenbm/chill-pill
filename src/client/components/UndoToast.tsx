// Copyright © 2026 Bram Van Den Ackerveken (https://github.com/ackervekenbm)
// SPDX-License-Identifier: AGPL-3.0-or-later

import { useEffect } from 'react'
import { createPortal } from 'react-dom'

interface Props {
  message: string
  onUndo: () => void
  onDone: () => void
  timeoutMs?: number
}

export function UndoToast({ message, onUndo, onDone, timeoutMs = 6000 }: Props) {
  useEffect(() => {
    const t = setTimeout(() => onDone(), timeoutMs)
    return () => clearTimeout(t)
  // eslint-disable-next-line react-hooks/exhaustive-deps -- restart only when the toast is replaced (keyed by the caller)
  }, [timeoutMs])
  // On the body, so it stays visible when its card's tab is hidden.
  return createPortal(
    <div className="toast" role="status">
      <span>{message}</span>
      <button type="button" className="toast-undo" onClick={onUndo}>Undo</button>
    </div>,
    document.body,
  )
}
