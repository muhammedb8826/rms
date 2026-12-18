import { clearAuth } from "@/lib/api/auth-storage"
import { ApiError } from "@/lib/api/types"

const API_BASE =
  process.env.NEXT_PUBLIC_BASE_URL?.replace(/\/$/, "") ||
  "http://localhost:3001"

function handleAccess(response: Response, path: string) {
  if (typeof window !== "undefined") {
    if (response.status === 402 && location.pathname !== "/subscription")
      location.replace("/subscription")
    if (
      response.status === 401 &&
      !path.startsWith("/auth/pos/") &&
      location.pathname !== "/login"
    ) {
      clearAuth()
      location.replace("/login")
    }
  }
}

type RequestOptions = {
  method?: string
  body?: unknown
  token?: string | null
  query?: Record<string, string | number | undefined | null>
}

type ApiEnvelope<T> = {
  success: boolean
  data: T
  meta?: {
    page: number
    limit: number
    total: number
    totalPages: number
    hasNextPage: boolean
    hasPreviousPage: boolean
  }
  message?: string
  statusCode?: number
  error?: string
}

function buildUrl(path: string, query?: RequestOptions["query"]) {
  const url = new URL(
    path.startsWith("http")
      ? path
      : `${API_BASE}${path.startsWith("/") ? path : `/${path}`}`,
  )
  if (query) {
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value))
      }
    }
  }
  return url.toString()
}

function unwrapPayload<T>(payload: unknown): T {
  if (
    payload &&
    typeof payload === "object" &&
    "success" in payload &&
    "data" in payload &&
    (payload as ApiEnvelope<T>).success === true
  ) {
    return (payload as ApiEnvelope<T>).data
  }
  return payload as T
}

export async function apiRequest<T>(
  path: string,
  options: RequestOptions = {},
): Promise<T> {
  const { method = "GET", body, token, query } = options
  const headers: HeadersInit = {
    "Content-Type": "application/json",
  }
  if (token) {
    headers.Authorization = `Bearer ${token}`
  }

  const send = () =>
    fetch(buildUrl(path, query), {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined,
    })
  let response = await send()
  if (response.status === 428 && token && typeof window !== "undefined") {
    const approval = await new Promise<{ id: string; pin: string } | null>(
      (resolve) =>
        window.dispatchEvent(
          new CustomEvent("manager-approval", { detail: { resolve, path } }),
        ),
    )
    if (!approval) throw Error("Approval cancelled")
    headers["x-supervisor"] = approval.id
    headers["x-supervisor-pin"] = approval.pin
    response = await send()
  }

  if (response.status === 204) {
    return undefined as T
  }

  const text = await response.text()
  const payload = text ? (JSON.parse(text) as unknown) : null

  handleAccess(response, path)
  if (!response.ok) {
    const err = payload as {
      statusCode?: number
      message?: string | string[]
      error?: string
    } | null
    const message = Array.isArray(err?.message)
      ? err.message.join(", ")
      : err?.message || response.statusText || "Request failed"
    throw new ApiError(err?.statusCode ?? response.status, message, err?.error)
  }

  return unwrapPayload<T>(payload)
}

export async function apiRequestWithMeta<T>(
  path: string,
  options: RequestOptions = {},
): Promise<{
  data: T
  meta?: ApiEnvelope<T>["meta"]
  message?: string
}> {
  const { method = "GET", body, token, query } = options
  const headers: HeadersInit = {
    "Content-Type": "application/json",
  }
  if (token) {
    headers.Authorization = `Bearer ${token}`
  }

  const response = await fetch(buildUrl(path, query), {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  })

  const text = await response.text()
  const payload = text ? (JSON.parse(text) as unknown) : null

  handleAccess(response, path)
  if (!response.ok) {
    const err = payload as {
      statusCode?: number
      message?: string | string[]
      error?: string
    } | null
    const message = Array.isArray(err?.message)
      ? err.message.join(", ")
      : err?.message || response.statusText || "Request failed"
    throw new ApiError(err?.statusCode ?? response.status, message, err?.error)
  }

  if (
    payload &&
    typeof payload === "object" &&
    "success" in payload &&
    (payload as ApiEnvelope<T>).success
  ) {
    const envelope = payload as ApiEnvelope<T>
    return {
      data: envelope.data,
      meta: envelope.meta,
      message: envelope.message,
    }
  }

  return { data: payload as T }
}

export function getApiBaseUrl() {
  return API_BASE
}

/** Resolve relative `/uploads/...` paths against the API origin. */
export function resolveMediaUrl(url?: string | null): string | null {
  if (!url) return null
  if (/^https?:\/\//i.test(url) || url.startsWith("data:")) return url
  if (url.startsWith("/")) return `${API_BASE}${url}`
  return url
}

export async function apiUpload<T>(
  path: string,
  file: File,
  token?: string | null,
  fieldName = "file",
): Promise<T> {
  const headers: HeadersInit = {}
  if (token) {
    headers.Authorization = `Bearer ${token}`
  }

  const body = new FormData()
  body.append(fieldName, file)

  const response = await fetch(buildUrl(path), {
    method: "POST",
    headers,
    body,
  })

  const text = await response.text()
  const payload = text ? (JSON.parse(text) as unknown) : null

  handleAccess(response, path)
  if (!response.ok) {
    const err = payload as {
      statusCode?: number
      message?: string | string[]
      error?: string
    } | null
    const message = Array.isArray(err?.message)
      ? err.message.join(", ")
      : err?.message || response.statusText || "Upload failed"
    throw new ApiError(err?.statusCode ?? response.status, message, err?.error)
  }

  return unwrapPayload<T>(payload)
}

export { API_BASE }
