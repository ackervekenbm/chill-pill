// Copyright © 2026 Bram Van Den Ackerveken (https://github.com/ackervekenbm)
// SPDX-License-Identifier: AGPL-3.0-or-later

import { useRef, useState, type ReactNode } from 'react'
import { isLostAnswer } from './api'
import { UndoToast } from './components/UndoToast'

interface Options<T> {
  /** What was deleted, for the toast: "Reading". */
  what: string
  /** The entry in a sentence: "the reading". */
  name: (item: T) => string
  onRemove: (id: number) => Promise<unknown>
  /** Adds the entry again. */
  onRestore: (item: T) => Promise<unknown>
}

/** Delete at once, with Undo for a few seconds and Retry when that fails. Render `notice` in the card. */
export function useUndoDelete<T extends { id: number }>({ what, name, onRemove, onRestore }: Options<T>): { remove: (item: T) => Promise<void>; notice: ReactNode } {
  const [deleted, setDeleted] = useState<{ item: T; n: number } | null>(null)
  const [failed, setFailed] = useState<{ item: T; lost: boolean } | null>(null)
  const [error, setError] = useState<string | null>(null)
  const deleting = useRef(new Set<number>()) // ids on their way out, so a second tap doesn't fail on the first

  const remove = async (item: T) => {
    if (deleting.current.has(item.id)) return
    deleting.current.add(item.id)
    setError(null)
    try {
      await onRemove(item.id)
      setDeleted((d) => ({ item, n: (d?.n ?? 0) + 1 }))
    } catch (e) {
      setError(`Couldn't delete: ${(e as Error).message}`)
    } finally {
      deleting.current.delete(item.id)
    }
  }
  const restore = async (item: T) => {
    setDeleted(null)
    setFailed(null)
    setError(null)
    try {
      await onRestore(item)
    } catch (e) {
      setFailed({ item, lost: isLostAnswer(e) }) // keep the values so Retry can try again
    }
  }

  const notice = (
    <>
      {error && <div className="banner-err" role="alert">{error}</div>}
      {failed && (
        <div className="banner-err" role="alert">
          {failed.lost
            ? `The connection dropped, so ${name(failed.item)} may already be back. Check the list before you retry.`
            : `Couldn't restore ${name(failed.item)}.`}{' '}
          <button type="button" className="link-btn" onClick={() => void restore(failed.item)}>Retry</button>
          <button type="button" className="link-btn" onClick={() => setFailed(null)}>Dismiss</button>
        </div>
      )}
      {deleted && <UndoToast key={deleted.n} message={`${what} deleted`} onUndo={() => void restore(deleted.item)} onDone={() => setDeleted(null)} />}
    </>
  )
  return { remove, notice }
}
