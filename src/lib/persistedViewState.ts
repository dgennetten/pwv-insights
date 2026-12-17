import { useEffect, useState, type Dispatch, type SetStateAction } from 'react'

/**
 * Ephemeral list/table UI state (sort, filters, scroll) that should survive
 * component unmount — e.g. list → detail → back — within the same tab.
 *
 * Uses an in-memory cache plus sessionStorage so React remounts and in-app
 * route changes both restore the same values for the lifetime of the tab.
 */

const memory = new Map<string, unknown>()

export function readPersistedViewState<T>(key: string): T | undefined {
  if (memory.has(key)) return memory.get(key) as T
  try {
    const raw = sessionStorage.getItem(key)
    if (raw == null) return undefined
    const parsed = JSON.parse(raw) as T
    memory.set(key, parsed)
    return parsed
  } catch {
    return undefined
  }
}

export function writePersistedViewState<T>(key: string, value: T): void {
  memory.set(key, value)
  try {
    sessionStorage.setItem(key, JSON.stringify(value))
  } catch {
    /* private mode / quota */
  }
}

/**
 * React state that rehydrates from {@link readPersistedViewState} and writes
 * back on every change. `defaults` supply any keys missing from stored JSON.
 */
export function usePersistedViewState<T extends object>(
  key: string,
  defaults: T,
): [T, Dispatch<SetStateAction<T>>] {
  const [state, setState] = useState<T>(() => {
    const stored = readPersistedViewState<Partial<T>>(key)
    if (!stored || typeof stored !== 'object' || Array.isArray(stored)) return defaults
    return { ...defaults, ...stored }
  })

  useEffect(() => {
    writePersistedViewState(key, state)
  }, [key, state])

  return [state, setState]
}
