#!/usr/bin/env node
/**
 * Reject destructive SQL in Drizzle migrations.
 *
 * An approved rebuild migration must include:
 *   -- destructive-approved: <reason>
 */

import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'

const directory = 'packages/db/migrations'
const destructive = [
  /\bdrop\s+table\b/i,
  /\bdrop\s+column\b/i,
  /\balter\s+table\b[\s\S]*?\bdrop\b/i,
  /\bdelete\s+from\b/i,
  /\btruncate\s+table\b/i,
]

const failures = []
for (const file of readdirSync(directory).filter((name) => name.endsWith('.sql'))) {
  const text = readFileSync(join(directory, file), 'utf8')
  const approved = /--\s*destructive-approved\s*:/i.test(text)
  if (approved) continue
  for (const pattern of destructive) {
    if (pattern.test(text)) {
      failures.push(`${file}: ${pattern}`)
    }
  }
}

if (failures.length > 0) {
  console.error('Destructive migration statements found:')
  for (const failure of failures) console.error(`- ${failure}`)
  console.error(
    'Add `-- destructive-approved: <reason>` only for reviewed rebuild migrations.',
  )
  process.exit(1)
}

console.log('Migration safety check passed.')
