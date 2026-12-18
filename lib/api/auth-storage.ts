import type { AuthUser } from "@/lib/api/types"

const TOKEN_KEY = "restaurant.accessToken"
const USER_KEY = "restaurant.user"

export function getStoredToken(): string | null {
  if (typeof window === "undefined") return null
  return authStorage().getItem(TOKEN_KEY)
}

export function getStoredUser(): AuthUser | null {
  if (typeof window === "undefined") return null
  const raw = authStorage().getItem(USER_KEY)
  if (!raw) return null
  try {
    return JSON.parse(raw) as AuthUser
  } catch {
    return null
  }
}

export function persistAuth(accessToken: string, user: AuthUser) {
  localStorage.removeItem(TOKEN_KEY)
  localStorage.removeItem(USER_KEY)
  authStorage().setItem(TOKEN_KEY, accessToken)
  authStorage().setItem(USER_KEY, JSON.stringify(user))
}

export function clearAuth() {
  authStorage().removeItem(TOKEN_KEY)
  authStorage().removeItem(USER_KEY)
}

function authStorage() {
  return sessionStorage
}
