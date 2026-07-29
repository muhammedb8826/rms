import { ApiError } from "@/lib/api/types"

const API_BASE =
  process.env.NEXT_PUBLIC_BASE_URL?.replace(/\/$/, "") ||
  "http://localhost:3001"

type RequestOptions = {
  method?: string
  body?: unknown
  token?: string | null
  query?: Record<string, string | number | undefined | null>
}

function buildUrl(path: string, query?: RequestOptions["query"]) {
  const url = new URL(
    path.startsWith("http") ? path : `${API_BASE}${path.startsWith("/") ? path : `/${path}`}`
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

export async function apiRequest<T>(
  path: string,
  options: RequestOptions = {}
): Promise<T> {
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

  if (response.status === 204) {
    return undefined as T
  }

  const text = await response.text()
  const data = text ? (JSON.parse(text) as unknown) : null

  if (!response.ok) {
    const err = data as {
      statusCode?: number
      message?: string | string[]
      error?: string
    } | null
    const message = Array.isArray(err?.message)
      ? err.message.join(", ")
      : err?.message || response.statusText || "Request failed"
    throw new ApiError(err?.statusCode ?? response.status, message, err?.error)
  }

  return data as T
}

export function getApiBaseUrl() {
  return API_BASE
}

export { API_BASE }
