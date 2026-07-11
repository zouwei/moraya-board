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

const ELEMENT_TYPES = new Set<string>([
  'stroke',
  'shape',
  'text',
  'formula',
  'image',
])

function isElement(value: unknown): value is BoardElement {
  if (typeof value !== 'object' || value === null) return false
  const el = value as Record<string, unknown>
  return (
    typeof el.id === 'string' &&
    typeof el.x === 'number' &&
    typeof el.y === 'number' &&
    typeof el.type === 'string' &&
    ELEMENT_TYPES.has(el.type)
  )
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
 * reading order (top-to-bottom, then left-to-right). Strokes, shapes and
 * images are intentionally skipped — they live in the board file, which the
 * Markdown document references as an image.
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
