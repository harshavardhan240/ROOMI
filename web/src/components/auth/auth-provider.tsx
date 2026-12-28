'use client'

import { createContext, useContext } from 'react'
import type { Role } from '@roomi/shared/constants'

export interface AuthUser {
  id: string
  fullName: string
  email: string
  role: Role
  avatarUrl: string | null
}

interface AuthContextValue {
  user: AuthUser | null
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined)

export function AuthProvider({
  initialUser,
  children,
}: {
  initialUser: AuthUser | null
  children: React.ReactNode
}) {
  return <AuthContext.Provider value={{ user: initialUser }}>{children}</AuthContext.Provider>
}

export function useAuth() {
  const context = useContext(AuthContext)
  if (!context) {
    throw new Error('useAuth must be used inside <AuthProvider>.')
  }
  return context
}
