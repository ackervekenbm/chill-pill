// Copyright © 2026 Bram Van Den Ackerveken (https://github.com/ackervekenbm)
// SPDX-License-Identifier: AGPL-3.0-or-later

import path from 'node:path'
import { createApp } from './app'
import { openDb } from './db'
import { env, envInt } from './env'

const db = openDb(env('DATA_DIR', path.join(process.cwd(), 'data')))
const app = createApp({ db, clientDist: path.join(process.cwd(), 'dist'), allowedHosts: process.env.ALLOWED_HOSTS })

const host = env('HOST', '0.0.0.0')
const port = envInt('PORT', 3000)
const server = app.listen(port, host, (err) => {
  // Express 5 reports startup errors (port in use, no permission) here too.
  if (err) {
    console.error('chill-pill could not start:', err)
    process.exit(1)
  }
  console.log(`chill-pill listening on http://${host}:${port}`)
})

let shuttingDown = false

function shutdown(signal: string): void {
  if (shuttingDown) return
  shuttingDown = true
  console.log(`${signal} received, shutting down`)
  server.close(() => {
    db.close()
    process.exit(0)
  })
  server.closeIdleConnections()
  setTimeout(() => process.exit(1), 10_000).unref()
}

process.on('SIGTERM', () => shutdown('SIGTERM'))
process.on('SIGINT', () => shutdown('SIGINT'))
