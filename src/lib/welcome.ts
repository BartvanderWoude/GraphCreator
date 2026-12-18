export const WELCOMED_KEY = 'graphcreator:welcomed'

export function safeLocalStorage(): Storage | null {
  try {
    return window.localStorage ?? null
  } catch {
    return null
  }
}

export function hasBeenWelcomed(
  storage: Pick<Storage, 'getItem'> | null,
): boolean {
  if (storage === null) return false
  try {
    return storage.getItem(WELCOMED_KEY) === '1'
  } catch {
    return false
  }
}

export function markWelcomed(storage: Pick<Storage, 'setItem'> | null): void {
  if (storage === null) return
  try {
    storage.setItem(WELCOMED_KEY, '1')
  } catch {}
}
