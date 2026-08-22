/**
 * 滚动位置存取（sessionStorage，按 key 隔离各页面）。
 * 约定：导航离开前 save，POP 返回时 load 后立即 clear（一次性消费）。
 */

export function saveScrollPos(key: string, value: number) {
  try {
    sessionStorage.setItem(key, String(value))
  } catch {
    // ignore
  }
}

export function loadScrollPos(key: string): number | null {
  try {
    const raw = sessionStorage.getItem(key)
    if (raw === null) return null
    const value = Number(raw)
    return Number.isFinite(value) && value >= 0 ? value : null
  } catch {
    return null
  }
}

export function clearScrollPos(key: string) {
  try {
    sessionStorage.removeItem(key)
  } catch {
    // ignore
  }
}
