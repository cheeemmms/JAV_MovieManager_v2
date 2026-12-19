import { localStore } from "./storage"

const TOKEN_KEY = "jav-manager-auth-token"
const EXPIRES_KEY = "jav-manager-auth-expires"

export function getToken(): string | null {
  return localStore.get(TOKEN_KEY)
}

export function setToken(token: string, expiresAt: string) {
  localStore.set(TOKEN_KEY, token)
  localStore.set(EXPIRES_KEY, expiresAt)
}

export function clearToken() {
  localStore.remove(TOKEN_KEY)
  localStore.remove(EXPIRES_KEY)
}

export function isAuthenticated(): boolean {
  const token = getToken()
  if (!token) return false
  const expires = localStore.get(EXPIRES_KEY)
  if (expires && new Date(expires) < new Date()) {
    clearToken()
    return false
  }
  return true
}
