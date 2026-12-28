// Copyright © 2026 Bram Van Den Ackerveken (https://github.com/ackervekenbm)
// SPDX-License-Identifier: AGPL-3.0-or-later

import { nowLocal } from '../shared/dates'
import type { NewReading } from '../shared/types'
import { newReadingSchema } from '../shared/validation'

const isEmpty = (v: unknown) => v === null || v === undefined || v === ''

// Excel serial days count from 1899-12-30 (UTC); Date cells are already UTC midnight.
const toDay = (v: unknown): string | null => {
  const d = v instanceof Date ? v : typeof v === 'number' ? new Date(Date.UTC(1899, 11, 30) + v * 86400000) : null
  // Year 1900 on: a number too small for a date is no date.
  return d && d.getTime() >= Date.UTC(1900, 0, 1) ? d.toISOString().slice(0, 10) : null
}

export function parseSheet(rows: unknown[][]): { readings: NewReading[]; problems: string[] } {
  const readings: NewReading[] = []
  const problems: string[] = []
  const today = nowLocal().slice(0, 10)
  for (const [n, row] of rows.slice(1).entries()) {
    const takenAt = toDay(row[0])
    if (!takenAt) {
      if (row.slice(1, 10).some((v) => !isEmpty(v))) problems.push(`row ${n + 2}: values but no valid date (got "${String(row[0] ?? '')}")`)
      continue
    }
    for (let i = 0; i < 3; i++) {
      const triple = row.slice(1 + i * 3, 4 + i * 3)
      while (triple.length < 3) triple.push(null)
      const filled = triple.filter((v) => !isEmpty(v)).length
      if (filled === 0) continue
      const label = `${takenAt} reading ${i + 1}`
      if (filled < 3) problems.push(`${label}: incomplete`)
      else if (!triple.every((v) => typeof v === 'number' && Number.isInteger(v))) problems.push(`${label}: not a whole number`)
      else if (takenAt > today) problems.push(`${label}: date is in the future`)
      else {
        const r = newReadingSchema.safeParse({ takenAt, sys: triple[0], dia: triple[1], pulse: triple[2] })
        if (r.success) readings.push(r.data)
        else problems.push(`${label}: ${r.error.issues[0].path.join('.')}: ${r.error.issues[0].message}`)
      }
    }
  }
  return { readings, problems }
}
