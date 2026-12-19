import { sessionStore } from "./storage"

/**
 * 滚动位置存取（sessionStorage，按 key 隔离各页面）。
 * 约定：离开前 save，POP 回来时 load 后立即 clear，一次性消费。
 */

export function saveScrollPos(key: string, value: number) {
  sessionStore.set(key, String(value))
}

export function loadScrollPos(key: string): number | null {
  const raw = sessionStore.get(key)
  if (raw === null) return null
  const value = Number(raw)
  return Number.isFinite(value) && value >= 0 ? value : null
}

export function clearScrollPos(key: string) {
  sessionStore.remove(key)
}
