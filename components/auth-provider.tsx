"use client"

import * as React from "react"
import { useRouter } from "next/navigation"

import { api } from "@/lib/api"
import {
  clearAuth,
  getStoredToken,
  getStoredUser,
  persistAuth,
} from "@/lib/api/auth-storage"
import type { AuthUser, Role } from "@/lib/api/types"

type AuthContextValue = {
  user: AuthUser | null
  token: string | null
  ready: boolean
  login: (email: string, password: string) => Promise<void>
  register: (input: {
    name: string
    email: string
    password: string
    role?: Role
    hourlyRate?: number
  }) => Promise<void>
  logout: () => void
}

const AuthContext = React.createContext<AuthContextValue | null>(null)

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = React.useState<AuthUser | null>(null)
  const [token, setToken] = React.useState<string | null>(null)
  const [ready, setReady] = React.useState(false)

  React.useEffect(() => {
    setToken(getStoredToken())
    setUser(getStoredUser())
    setReady(true)
  }, [])

  const login = React.useCallback(async (email: string, password: string) => {
    const res = await api.login({ email, password })
    persistAuth(res.accessToken, res.user)
    setToken(res.accessToken)
    setUser(res.user)
  }, [])

  const register = React.useCallback(
    async (input: {
      name: string
      email: string
      password: string
      role?: Role
      hourlyRate?: number
    }) => {
      const res = await api.register(input)
      persistAuth(res.accessToken, res.user)
      setToken(res.accessToken)
      setUser(res.user)
    },
    []
  )

  const logout = React.useCallback(() => {
    clearAuth()
    setToken(null)
    setUser(null)
  }, [])

  const value = React.useMemo(
    () => ({ user, token, ready, login, register, logout }),
    [user, token, ready, login, register, logout]
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth() {
  const ctx = React.useContext(AuthContext)
  if (!ctx) {
    throw new Error("useAuth must be used within AuthProvider")
  }
  return ctx
}

export function useRequireAuth(redirectTo = "/login") {
  const auth = useAuth()
  const router = useRouter()

  React.useEffect(() => {
    if (auth.ready && !auth.token) {
      router.replace(redirectTo)
    }
  }, [auth.ready, auth.token, redirectTo, router])

  return auth
}
