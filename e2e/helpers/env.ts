import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'

let loaded = false

/** Loads web/.env.local into process.env without overriding existing values. */
export function loadTestEnv() {
  if (loaded) return process.env
  loaded = true

  try {
    const raw = readFileSync(resolve(process.cwd(), 'web/.env.local'), 'utf8')
    for (const line of raw.split(/\r?\n/)) {
      const trimmed = line.trim()
      if (!trimmed || trimmed.startsWith('#') || !trimmed.includes('=')) continue
      const index = trimmed.indexOf('=')
      const key = trimmed.slice(0, index).trim()
      let value = trimmed.slice(index + 1).trim()
      if (
        (value.startsWith('"') && value.endsWith('"')) ||
        (value.startsWith("'") && value.endsWith("'"))
      ) {
        value = value.slice(1, -1)
      }
      if (key && !(key in process.env)) process.env[key] = value
    }
  } catch {
    // Fall back to variables already present in the environment (CI).
  }

  return process.env
}

export function requireEnv(name: string) {
  const value = loadTestEnv()[name]?.trim()
  if (!value) {
    throw new Error(`${name} is required for the end-to-end tests (see docs/AUTH_SETUP.md).`)
  }
  return value
}
