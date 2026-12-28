import { describe, expect, it } from 'vitest'
import {
  isAdminOnlyPath,
  isAuthEntryPath,
  isAuthRequiredPath,
  isOwnerOnlyPath,
  isStudentOnlyPath,
  matchesPathPrefix,
  roleHomePath,
  safeNextPath,
} from './redirect'

describe('safeNextPath', () => {
  it('keeps same-origin relative paths with their query and hash', () => {
    expect(safeNextPath('/saved?view=list#top')).toBe('/saved?view=list#top')
    expect(safeNextPath('/add-listing')).toBe('/add-listing')
  })

  it.each([
    'https://evil.example',
    'http://evil.example/dashboard',
    '//evil.example',
    '///evil.example',
    '/\\evil.example',
    '\\\\evil.example',
    '/%2F%2Fevil.example',
    '/%5Cevil.example',
    'javascript:alert(1)',
    'dashboard',
    '',
    '   ',
    '/dashboard\r\nLocation: https://evil.example',
  ])('rejects unsafe redirect target %j', (value) => {
    expect(safeNextPath(value, '/dashboard')).toBe('/dashboard')
  })

  it('falls back for non-string and oversized values', () => {
    expect(safeNextPath(undefined, '/dashboard')).toBe('/dashboard')
    expect(safeNextPath(['/saved'], '/dashboard')).toBe('/dashboard')
    expect(safeNextPath(`/${'a'.repeat(3000)}`, '/dashboard')).toBe('/dashboard')
  })

  it('does not bounce back to auth entry pages', () => {
    expect(safeNextPath('/login', '/dashboard')).toBe('/dashboard')
    expect(safeNextPath('/signup?role=owner', '/dashboard')).toBe('/dashboard')
  })

  it('uses the provided fallback', () => {
    expect(safeNextPath('https://evil.example', '/onboarding')).toBe('/onboarding')
  })
})

describe('route guards', () => {
  it('matches whole path segments only', () => {
    expect(matchesPathPrefix('/admin', '/admin')).toBe(true)
    expect(matchesPathPrefix('/admin/users', '/admin')).toBe(true)
    expect(matchesPathPrefix('/administrator', '/admin')).toBe(false)
  })

  it('protects every account route', () => {
    for (const path of [
      '/dashboard',
      '/student',
      '/student/saved',
      '/owner',
      '/owner/listings',
      '/saved',
      '/chat',
      '/profile',
      '/add-listing',
      '/admin',
      '/admin/listings',
      '/onboarding',
    ]) {
      expect(isAuthRequiredPath(path)).toBe(true)
    }
    expect(isAuthRequiredPath('/')).toBe(false)
    expect(isAuthRequiredPath('/scout')).toBe(false)
    expect(isAuthRequiredPath('/listings/abc')).toBe(false)
  })

  it('maps each role to its own dashboard home', () => {
    expect(roleHomePath('student')).toBe('/student')
    expect(roleHomePath('owner')).toBe('/owner')
    expect(roleHomePath('admin')).toBe('/admin')
    expect(roleHomePath('unknown')).toBe('/student')
  })

  it('identifies student-only, owner-only, admin-only and auth-entry paths', () => {
    expect(isStudentOnlyPath('/student')).toBe(true)
    expect(isStudentOnlyPath('/student/saved')).toBe(true)
    expect(isStudentOnlyPath('/studentroom')).toBe(false)
    expect(isOwnerOnlyPath('/owner')).toBe(true)
    expect(isOwnerOnlyPath('/owner/listings/new')).toBe(true)
    expect(isOwnerOnlyPath('/add-listing')).toBe(true)
    expect(isOwnerOnlyPath('/add-listing/photos')).toBe(true)
    expect(isAdminOnlyPath('/admin')).toBe(true)
    expect(isAdminOnlyPath('/admin/listings')).toBe(true)
    expect(isAuthEntryPath('/login')).toBe(true)
    expect(isAuthEntryPath('/signup')).toBe(true)
    expect(isAuthEntryPath('/forgot-password')).toBe(false)
  })
})
