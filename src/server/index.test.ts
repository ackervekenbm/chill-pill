// Copyright © 2026 Bram Van Den Ackerveken (https://github.com/ackervekenbm)
// SPDX-License-Identifier: AGPL-3.0-or-later

import { spawnSync } from 'node:child_process'
import { once } from 'node:events'
import net, { type AddressInfo } from 'node:net'
import { expect, it } from 'vitest'
import { tempDir } from './test/helpers'

it('exits with an error when its port is already in use', async () => {
  const other = net.createServer().listen(0, '127.0.0.1')
  await once(other, 'listening')
  try {
    const { port } = other.address() as AddressInfo
    const r = spawnSync(process.execPath, ['--import', 'tsx', 'src/server/index.ts'], {
      env: { ...process.env, HOST: '127.0.0.1', PORT: String(port), DATA_DIR: tempDir() },
      encoding: 'utf8',
      timeout: 15_000,
    })
    expect(r.stderr).toContain('EADDRINUSE')
    expect(r.stdout).not.toContain('listening')
    expect(r.status).toBe(1)
  } finally {
    other.close()
  }
}, 20_000)
