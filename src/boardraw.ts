// SPDX-License-Identifier: GPL-3.0-only
// Copyright (C) 2026 zouwei

/**
 * `.boardraw` — the editable document source format: plain, human-readable
 * scene JSON (NOT the self-contained SVG). A Markdown document embeds a board
 * as `![](x.boardraw)`; a Markdown client renders it to a picture by calling
 * `boardrawToSvg` here (rendering is @moraya/board's job — hosts inject this
 * into their editor's image pipeline rather than reimplementing it).
 *
 * `parseBoardraw` also accepts the legacy self-contained SVG (`.mboard.svg`),
 * so old files keep opening.
 */

import { renderSceneToSvg } from './render'
import { isBoardScene } from './scene'
import { extractSceneFromSvg } from './payload'
import type { BoardScene } from './types'

/** Serialize a scene to the `.boardraw` source (pretty JSON for readable diffs). */
export function serializeBoardraw(scene: BoardScene): string {
  return JSON.stringify(scene, null, 2)
}

/**
 * Parse a `.boardraw` file. Tries JSON first (the current format), then falls
 * back to a legacy self-contained SVG payload. Returns null if neither yields
 * a valid scene.
 */
export function parseBoardraw(text: string): BoardScene | null {
  const trimmed = text.trimStart()
  if (trimmed.startsWith('{')) {
    try {
      const value = JSON.parse(text)
      if (isBoardScene(value)) return value
    } catch {
      /* not JSON — fall through to the SVG path */
    }
  }
  return extractSceneFromSvg(text)
}

/**
 * Render a `.boardraw` file's bytes to an SVG string for display in a Markdown
 * document (or anywhere a picture is needed). Returns null for invalid input.
 */
export function boardrawToSvg(text: string): string | null {
  const scene = parseBoardraw(text)
  return scene ? renderSceneToSvg(scene) : null
}
