/*
 * Light / dark appearance. The choice is "system", "light" or "dark";
 * it's applied as <html data-theme="light|dark">, and index.css swaps the
 * color tokens. "system" follows the phone and updates when it changes.
 */
import { getThemePreference, saveThemePreference } from './storage'
import type { ThemePreference } from './types'

const darkQuery = () => window.matchMedia('(prefers-color-scheme: dark)')

export function resolveTheme(preference: ThemePreference): 'light' | 'dark' {
  if (preference !== 'system') return preference
  return darkQuery().matches ? 'dark' : 'light'
}

function applyTheme(preference: ThemePreference): void {
  const root = document.documentElement
  // Switch instantly: without this, every element with a color transition
  // fades from the old theme separately, and the page looks broken for a moment.
  root.dataset.themeSwitching = ''
  root.dataset.theme = resolveTheme(preference)
  requestAnimationFrame(() => requestAnimationFrame(() => delete root.dataset.themeSwitching))
}

/** Call once before the app renders, so there's no flash of the wrong theme. */
export function initTheme(): void {
  applyTheme(getThemePreference())
  darkQuery().addEventListener('change', () => {
    if (getThemePreference() === 'system') applyTheme('system')
  })
}

export function setTheme(preference: ThemePreference): void {
  saveThemePreference(preference)
  applyTheme(preference)
}
