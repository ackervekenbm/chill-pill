// Copyright © 2026 Bram Van Den Ackerveken (https://github.com/ackervekenbm)
// SPDX-License-Identifier: AGPL-3.0-or-later

/** An en-GB date formatter, in UTC unless told otherwise. en-GB abbreviates September to 'Sept'; this keeps every month at three letters. */
export function dateFormat(options: Intl.DateTimeFormatOptions): (d: number | Date) => string {
  const f = new Intl.DateTimeFormat('en-GB', { timeZone: 'UTC', ...options })
  return (d) => f.format(d).replace('Sept', 'Sep')
}
