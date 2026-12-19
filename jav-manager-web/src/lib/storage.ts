function safeGet(store: Storage, key: string): string | null {
  try { return store.getItem(key) } catch { return null }
}

function safeSet(store: Storage, key: string, value: string) {
  try { store.setItem(key, value) } catch { /* ignore */ }
}

function safeRemove(store: Storage, key: string) {
  try { store.removeItem(key) } catch { /* ignore */ }
}

export const localStore = {
  get: (key: string) => safeGet(localStorage, key),
  set: (key: string, value: string) => safeSet(localStorage, key, value),
  remove: (key: string) => safeRemove(localStorage, key),
}

export const sessionStore = {
  get: (key: string) => safeGet(sessionStorage, key),
  set: (key: string, value: string) => safeSet(sessionStorage, key, value),
  remove: (key: string) => safeRemove(sessionStorage, key),
}
