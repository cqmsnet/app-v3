#!/usr/bin/env node
/**
 * Run the full local v2 migration dry run: reset, profile, people, transactions,
 * validation.
 *
 * Usage:
 *   npm run migrate:v2-dry-run
 *   npm run migrate:v2-dry-run -- --reset
 *
 * Without --reset the run is idempotent on top of the current local database.
 * With --reset the local D1 store is recreated from migrations first, proving
 * the migration is repeatable from scratch.
 */

import { execFileSync } from 'node:child_process'

const reset = process.argv.includes('--reset')

const run = (script, args = []) => {
  console.log(`\n=== ${script} ${args.join(' ')} ===`)
  execFileSync('npm', ['run', script, ...(args.length ? ['--', ...args] : [])], {
    stdio: 'inherit',
    cwd: process.cwd(),
  })
}

if (reset) run('db:reset:local')
run('migrate:v2-profile')
run('migrate:v2-teachers')
run('migrate:v2-students')
run('migrate:v2-staff')
run('migrate:v2-transactions')
run('migrate:v2-validate')
run('migrate:v2-reconcile')
