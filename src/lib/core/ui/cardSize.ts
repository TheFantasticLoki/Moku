import type { LibraryCardSize } from '#lib/types/settings.ts'
import { settingsState } from '#lib/state/settings.svelte.ts'

// Narrowest a library card is laid out at; the grid stretches cards to fill each row.
const CARD_WIDTHS: Record<Exclude<LibraryCardSize, 'custom'>, number> = { small: 115, medium: 145, large: 185, huge: 230 }

// Fork: a width of the user's own, between these.
export const CARD_WIDTH_MIN = 100
export const CARD_WIDTH_MAX = 300

export function clampCardWidth(n: number | undefined): number {
  return Number.isFinite(n) ? Math.min(CARD_WIDTH_MAX, Math.max(CARD_WIDTH_MIN, Math.round(n!))) : CARD_WIDTHS.medium
}

// Read here rather than passed in, so every grid that takes a size gets the custom width without changing.
export function cardWidth(size: LibraryCardSize | undefined): number {
  if (size === 'custom') return clampCardWidth(settingsState.settings.libraryCardWidth)
  return CARD_WIDTHS[size ?? 'medium']
}

// Browse grids keep their own denser widths, scaled by the same amount.
export function cardScale(size: LibraryCardSize | undefined): number {
  return cardWidth(size) / CARD_WIDTHS.medium
}
