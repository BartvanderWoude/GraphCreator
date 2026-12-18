export const LESSONS_DONE_KEY = 'graphcreator:lessons-done'

export function readLessonsDone(
  storage: Pick<Storage, 'getItem'> | null,
): Set<string> {
  const done = new Set<string>()
  if (storage === null) return done
  try {
    const text = storage.getItem(LESSONS_DONE_KEY)
    if (text === null) return done
    const stored: unknown = JSON.parse(text)
    if (!Array.isArray(stored)) return done
    for (const item of stored) if (typeof item === 'string') done.add(item)
    return done
  } catch {
    return new Set()
  }
}

export function writeLessonsDone(
  storage: Pick<Storage, 'setItem'> | null,
  done: ReadonlySet<string>,
): void {
  if (storage === null) return
  try {
    storage.setItem(LESSONS_DONE_KEY, JSON.stringify([...done].sort()))
  } catch {}
}
