"use client"

import * as React from "react"
import { ApprovalDialog } from "@/components/waiter-switch"
import { getApiBaseUrl } from "@/lib/api/client"
import { useRouter } from "next/navigation"

import {
  clearAuth,
  getStoredToken,
  getStoredUser,
} from "@/lib/api/auth-storage"
import type { AuthUser } from "@/lib/api/types"

type AuthContextValue = {
  user: AuthUser | null
  token: string | null
  ready: boolean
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

  const logout = React.useCallback(() => {
    if (getStoredUser()?.terminalId)
      void fetch(getApiBaseUrl() + "/auth/pos/lock", {
        method: "POST",
        headers: { Authorization: "Bearer " + getStoredToken() },
        keepalive: true,
      }).catch(() => {})
    clearAuth()
    setToken(null)
    setUser(null)
  }, [])

  React.useEffect(() => {
    if (!user?.terminalId || !token) return
    const delay = (user.terminalTimeout || 30) * 1000
    let timer: number
    let last = 0
    let stopped = false
    function lock() {
      if (stopped) return
      stopped = true
      logout()
      location.replace("/login")
    }
    function touch() {
      const now = Date.now()
      if (stopped) return
      if (last && now - last >= delay) {
        lock()
        return
      }
      last = now
      clearTimeout(timer)
      timer = window.setTimeout(lock, delay)
      if (now - sent < Math.min(4000, delay / 3)) return
      sent = now
      fetch(getApiBaseUrl() + "/auth/pos/touch", {
        method: "POST",
        headers: { Authorization: "Bearer " + token },
      })
        .then((r) => {
          if (!r.ok) lock()
        })
        .catch(lock)
    }
    let sent = 0
    const events = ["pointerdown", "keydown", "wheel", "touchmove"]
    events.forEach((name) => window.addEventListener(name, touch))
    touch()
    return () => {
      stopped = true
      clearTimeout(timer)
      events.forEach((name) => window.removeEventListener(name, touch))
    }
  }, [token, user, logout])
  const value = React.useMemo(
    () => ({ user, token, ready, logout }),
    [user, token, ready, logout],
  )

  return (
    <AuthContext.Provider value={value}>
      {children}
      {user?.terminalId && <ApprovalDialog />}
    </AuthContext.Provider>
  )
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
