"use client"

import * as React from "react"
import { useRouter } from "next/navigation"
import { toast } from "sonner"

import { useAuth } from "@/components/auth-provider"
import { ApiError } from "@/lib/api/types"

export function useApi() {
  const { token, logout } = useAuth()
  const router = useRouter()

  const withAuth = React.useCallback(
    async <T,>(fn: (token: string) => Promise<T>): Promise<T> => {
      if (!token) {
        router.replace("/login")
        throw new ApiError(401, "Not authenticated")
      }
      try {
        return await fn(token)
      } catch (error) {
        if (error instanceof ApiError && error.statusCode === 401) {
          logout()
          router.replace("/login")
          toast.error("Session expired. Please sign in again.")
        }
        throw error
      }
    },
    [token, logout, router]
  )

  return { token, withAuth }
}
