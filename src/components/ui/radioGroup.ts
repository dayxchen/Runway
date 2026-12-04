import type { KeyboardEvent } from 'react'

/*
 * Keyboard support for custom radio groups (ARIA radiogroup pattern):
 * only the selected option is in the tab order, and arrow keys move the
 * selection. Used by ChipGroup and SegmentedControl.
 */

const NEXT_KEYS = ['ArrowRight', 'ArrowDown']
const PREV_KEYS = ['ArrowLeft', 'ArrowUp']

export function handleRadioKeyDown<T extends string>(
  event: KeyboardEvent<HTMLElement>,
  values: readonly T[],
  current: T,
  onChange: (value: T) => void,
): void {
  const index = values.indexOf(current)
  let next: number | null = null
  if (NEXT_KEYS.includes(event.key)) next = (index + 1) % values.length
  else if (PREV_KEYS.includes(event.key)) next = (index - 1 + values.length) % values.length
  else if (event.key === 'Home') next = 0
  else if (event.key === 'End') next = values.length - 1
  if (next === null) return

  event.preventDefault()
  onChange(values[next])
  // Move focus to the newly selected option.
  const options = event.currentTarget.querySelectorAll<HTMLElement>('[role="radio"]')
  options[next]?.focus()
}
