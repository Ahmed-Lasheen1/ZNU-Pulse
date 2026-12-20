import { FALLBACK_STAGE } from '@/services/content/examStages'

export const MODULE_DEFAULTS = { color: '#38bdf8', icon: '📚', status: 'active' } as const
export const SUBJECT_DEFAULTS = { icon: '📖', color: '#34d399', type: 'both' } as const
export const LESSON_FALLBACK_ICON = '📘'

// Allowed shape of a module slug; matches the modules_slug_format database constraint.
export const SLUG_PATTERN = /^[a-z0-9]+(-[a-z0-9]+)*$/

// Lowercases and trims a name so duplicates compare equal.
export function normalizeName(name: string) {
  return name.trim().toLowerCase()
}

// Turns a name into a URL-safe slug; names with no Latin letters give an empty string.
export function slugifyName(name: string) {
  return name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '')
}

// Color used for exam stages that no longer have a matching definition (same as the global fallback stage).
export const FALLBACK_STAGE_COLOR: string = FALLBACK_STAGE.color
