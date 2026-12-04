#!/usr/bin/env node
/**
 * Reset the local D1 database and re-apply all migrations.
 *
 * Usage:
 *   npm run db:reset:local
 *
 * This only touches `apps/api/.wrangler/state/v3/d1`, which is the Miniflare
 * local D1 store. It never touches a remote Cloudflare database.
 */

import { rmSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import { resolve } from 'node:path'

const d1State = resolve('apps/api/.wrangler/state/v3/d1')

rmSync(d1State, { recursive: true, force: true })
console.log(`Removed local D1 state: ${d1State}`)

execFileSync('npm', ['run', 'db:migrate:local'], {
  stdio: 'inherit',
  cwd: process.cwd(),
})

console.log('Local D1 reset and migrations applied.')
