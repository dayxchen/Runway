/*
 * The only place the app reads or writes data.
 *
 * Every function is async even though localStorage is synchronous, so that
 * swapping this file for Supabase in Phase 7 doesn't change any component.
 * Components import these functions; they never touch localStorage directly.
 */
import { DEFAULT_CATEGORIES } from './categories'
import type { Category } from './types'

const KEYS = {
  categories: 'sts:categories:v1',
} as const

export class StorageError extends Error {
  constructor(message: string, options?: ErrorOptions) {
    super(message, options)
    this.name = 'StorageError'
  }
}

function read<T>(key: string): T | null {
  let raw: string | null
  try {
    raw = localStorage.getItem(key)
  } catch (cause) {
    // Thrown when storage is blocked, e.g. some private browsing modes.
    throw new StorageError("This browser isn't letting the app save data.", { cause })
  }
  if (raw === null) return null
  try {
    return JSON.parse(raw) as T
  } catch (cause) {
    throw new StorageError('Saved data looks damaged and could not be read.', { cause })
  }
}

function write(key: string, value: unknown): void {
  try {
    localStorage.setItem(key, JSON.stringify(value))
  } catch (cause) {
    throw new StorageError("Couldn't save. Your device may be out of space.", { cause })
  }
}

// --- Categories ---

/** Returns the user's categories, seeding the defaults on first use. */
export async function listCategories(): Promise<Category[]> {
  const stored = read<Category[]>(KEYS.categories)
  if (stored) return stored
  write(KEYS.categories, DEFAULT_CATEGORIES)
  return DEFAULT_CATEGORIES
}
