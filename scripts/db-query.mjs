#!/usr/bin/env node
/**
 * Run SQL against the linked Supabase project through the Management API.
 *
 * Usage:
 *   node scripts/db-query.mjs "select now();"
 *   node scripts/db-query.mjs --file supabase/migrations/0001_initial_schema.sql
 *   node scripts/db-query.mjs --advisors
 *
 * Reads SUPABASE_ACCESS_TOKEN and NEXT_PUBLIC_SUPABASE_URL from
 * web/.env.local (git-ignored). Never prints the token.
 */
import { readFileSync, existsSync } from 'node:fs'
import { resolve } from 'node:path'

const envPath = resolve('web/.env.local')
if (existsSync(envPath)) process.loadEnvFile(envPath)

const token = process.env.SUPABASE_ACCESS_TOKEN
const url = process.env.NEXT_PUBLIC_SUPABASE_URL

if (!token) {
  console.error('Missing SUPABASE_ACCESS_TOKEN in web/.env.local')
  process.exit(1)
}
if (!url) {
  console.error('Missing NEXT_PUBLIC_SUPABASE_URL in web/.env.local')
  process.exit(1)
}

const ref = new URL(url).hostname.split('.')[0]
const api = `https://api.supabase.com/v1/projects/${ref}`
const headers = {
  Authorization: `Bearer ${token}`,
  'Content-Type': 'application/json',
}

const args = process.argv.slice(2)

if (args[0] === '--advisors') {
  const response = await fetch(`${api}/advisors/security`, { headers })
  const body = await response.text()
  console.log(response.ok ? JSON.stringify(JSON.parse(body), null, 2) : body)
  process.exit(response.ok ? 0 : 1)
}

const sql =
  args[0] === '--file'
    ? `begin;\n${readFileSync(resolve(args[1]), 'utf8')}\ncommit;`
    : args.join(' ')

if (!sql.trim()) {
  console.error('Provide SQL as an argument or use --file <path>.')
  process.exit(1)
}

const response = await fetch(`${api}/database/query`, {
  method: 'POST',
  headers,
  body: JSON.stringify({ query: sql }),
  signal: AbortSignal.timeout(180_000),
})

const body = await response.text()
if (!response.ok) {
  console.error(`HTTP ${response.status}`)
  console.error(body)
  process.exit(1)
}

console.log(body)
