import { API_BASE } from "@/lib/constants"
import { getToken, clearToken } from "@/lib/authToken"

export async function fetchJson<T>(url: string, options?: RequestInit): Promise<T> {
  const token = getToken()
  const { headers, ...rest } = options ?? {}
  const res = await fetch(`${API_BASE}${url}`, {
    ...rest,
    headers: {
      "Content-Type": "application/json",
      ...(token ? { "X-Auth-Token": token } : {}),
      ...(headers as Record<string, string> | undefined),
    },
  })

  if (res.status === 401) {
    clearToken()
    window.dispatchEvent(new CustomEvent("auth:required"))
    throw new Error("Authentication required")
  }

  if (!res.ok) {
    const text = await res.text()
    let message = `API error: ${res.status}`
    try {
      const body = JSON.parse(text) as { error?: string }
      if (body.error) message = body.error
    } catch {
      // non-JSON error body
    }
    throw new Error(message)
  }

  return res.json()
}

export function getMediaUrl(path: string): string {
  const token = getToken()
  const base = getMediaBase()
  if (token) {
    const sep = path.includes("?") ? "&" : "?"
    return `${base}${path}${sep}token=${encodeURIComponent(token)}`
  }
  return `${base}${path}`
}

function getMediaBase(): string {
  const { protocol, hostname } = window.location
  if (protocol === "https:" && /Android/i.test(navigator.userAgent)) {
    const port = parseInt(window.location.port || "5000") + 1
    return `http://${hostname}:${port}/api`
  }
  return API_BASE
}
