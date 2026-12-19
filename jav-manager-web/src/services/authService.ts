import { fetchJson } from "./api"
import { setToken } from "@/lib/authToken"

export { clearToken, getToken, isAuthenticated, setToken } from "@/lib/authToken"

export async function login(password: string): Promise<{ token: string; expiresAt: string }> {
  const res = await fetchJson<{ token: string; expiresAt: string }>("/auth/login", {
    method: "POST",
    body: JSON.stringify({ password }),
  })
  setToken(res.token, res.expiresAt)
  return res
}

export async function getAuthStatus(): Promise<{ hasPassword: boolean; activeSessions: number }> {
  return fetchJson("/auth/status")
}

export async function setPasswordViaSettings(password: string): Promise<void> {
  await fetchJson("/settings/password", {
    method: "PUT",
    body: JSON.stringify({ password }),
  })
}

export async function getNetworkInfo(): Promise<{
  localIPs: string[]
  port: number
  portForwardingDetected: boolean
}> {
  return fetchJson("/settings/network-info")
}

export async function getSessions(): Promise<{
  id: number
  deviceType: string
  createdAt: string
  expiresAt: string
  lastActiveAt: string
}[]> {
  return fetchJson("/settings/sessions")
}

export async function revokeSession(id: number): Promise<void> {
  await fetchJson(`/settings/sessions/${id}`, { method: "DELETE" })
}

export async function revokeAllSessions(): Promise<void> {
  await fetchJson("/settings/sessions", { method: "DELETE" })
}
