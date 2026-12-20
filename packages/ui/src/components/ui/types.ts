import type { IconName } from '../icons/artwork.ts'

/** Declarative command item rendered inside CcMenu (wraps Element Plus dropdown). */
export interface CcMenuItem {
  command: string | number
  label: string
  icon?: IconName
  disabled?: boolean
  divided?: boolean
  danger?: boolean
  hint?: string
}
