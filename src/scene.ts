// SPDX-License-Identifier: GPL-3.0-only
// Copyright (C) 2026 zouwei

import {
  SCENE_TYPE,
  SCENE_VERSION,
  type BoardElement,
  type BoardScene,
} from './types'

/** Default logical canvas (16:9 teaching board). */
export const DEFAULT_CANVAS = { width: 1600, height: 900 } as const

export function createEmptyScene(): BoardScene {
  return {
    type: SCENE_TYPE,
    version: SCENE_VERSION,
    elements: [],
    appState: { ...DEFAULT_CANVAS },
  }
}

// SCENE_VERSION stays 1: `video`/`audio` are additive element types, so a
// board WITHOUT media remains byte-compatible with older readers. A board that
// DOES contain media is rejected wholesale by pre-0.8.0 readers (isBoardScene
// hard-rejects unknown element types) — an accepted trade-off; bumping the
// version instead would break even non-media boards for older readers.
const ELEMENT_TYPES = new Set<string>([
  'stroke',
  'shape',
  'text',
  'formula',
  'image',
  'video',
  'audio',
  // `custom` is additive like `video`/`audio` (SCENE_VERSION stays 1); a board
  // WITHOUT custom nodes remains byte-compatible with older readers.
  'custom',
])

function isElement(value: unknown): value is BoardElement {
  if (typeof value !== 'object' || value === null) return false
  const el = value as Record<string, unknown>
  if (
    typeof el.id !== 'string' ||
    typeof el.x !== 'number' ||
    typeof el.y !== 'number' ||
    typeof el.type !== 'string' ||
    !ELEMENT_TYPES.has(el.type)
  ) {
    return false
  }
  // Custom nodes must carry a string `kind`; without it the placeholder
  // renderer and bbox have nothing to key on. Other fields stay opaque.
  if (el.type === 'custom' && typeof el.kind !== 'string') return false
  return true
}

/**
 * Structural validation for scene JSON recovered from a `.mboard.svg`
 * payload. Forward-compatibility rule: a HIGHER version than we know is
 * rejected (caller should offer view-only fallback); unknown extra fields
 * at any level are ignored, not rejected.
 */
export function isBoardScene(value: unknown): value is BoardScene {
  if (typeof value !== 'object' || value === null) return false
  const scene = value as Record<string, unknown>
  if (scene.type !== SCENE_TYPE) return false
  if (scene.version !== SCENE_VERSION) return false
  if (!Array.isArray(scene.elements) || !scene.elements.every(isElement)) {
    return false
  }
  const app = scene.appState
  if (typeof app !== 'object' || app === null) return false
  const { width, height } = app as Record<string, unknown>
  return typeof width === 'number' && typeof height === 'number'
}

/**
 * Board → Markdown extraction (spec §3): structured elements only, in
 * reading order (top-to-bottom, then left-to-right). Strokes, shapes, images,
 * video and audio are intentionally skipped — they live in the board file,
 * which the Markdown document references as an image.
 */
export function extractMarkdown(scene: BoardScene): string {
  const structured = scene.elements
    .filter((el) => el.type === 'formula' || el.type === 'text')
    .sort((a, b) => a.y - b.y || a.x - b.x)

  const blocks = structured.map((el) => {
    if (el.type === 'formula') {
      return el.display ? `$$\n${el.latex}\n$$` : `$${el.latex}$`
    }
    return el.text
  })
  return blocks.join('\n\n')
}
