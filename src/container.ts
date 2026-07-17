// SPDX-License-Identifier: GPL-3.0-only
// Copyright (C) 2026 zouwei
// Portions derived from Excalidraw (https://github.com/excalidraw/excalidraw),
// MIT License, Copyright (c) 2020 Excalidraw — container-bound text label model
// adapted (and simplified) from packages/element/src/textElement.ts.

/**
 * Container-bound text: a text element whose `containerId` points at a shape.
 * The label stays centered in the container's bounding box, follows it on
 * move/resize, and is deleted with it. v1 keeps the label as an independent
 * element (own entry in the scene) bound only by `containerId` — no reflow /
 * auto-wrap to the container width yet.
 *
 * All functions are pure; mutators return `{ before, after }` for `update` ops.
 */

import { elementBBox, rectCenter } from './geometry'
import type { BoardElement, BoardScene, TextElement } from './types'

/** A shape/image/formula can host a centered label. */
export function isContainerTarget(el: BoardElement): boolean {
  return (
    el.type === 'image' ||
    el.type === 'formula' ||
    (el.type === 'shape' && (el.kind === 'rect' || el.kind === 'ellipse' || el.kind === 'diamond'))
  )
}

/**
 * Top-left position that places `text` inside `container` (uses measured size).
 * Horizontally always centered; vertically honors `text.verticalAlign`
 * (top / middle / bottom), defaulting to middle.
 */
export function centeredIn(text: TextElement, container: BoardElement): { x: number; y: number } {
  const box = elementBBox(container)
  const c = rectCenter(box)
  const w = text.measured?.width ?? 0
  const h = text.measured?.height ?? 0
  const pad = 6
  const va = text.verticalAlign ?? 'middle'
  const y =
    va === 'top' ? box.y + pad : va === 'bottom' ? box.y + box.height - h - pad : c.y - h / 2
  return { x: c.x - w / 2, y }
}

const near = (a: number, b: number) => Math.abs(a - b) < 0.25

/**
 * After containers move/resize, recompute the position of every label bound to
 * any of them. Labels included in `movedIds` themselves are skipped (they were
 * dragged directly). Returns the `update` diff; empty when nothing changed.
 */
export function updateContainerLabels(
  scene: BoardScene,
  movedIds: Iterable<string>,
): { before: BoardElement[]; after: BoardElement[] } {
  const moved = new Set(movedIds)
  const byId = new Map(scene.elements.map((e) => [e.id, e]))
  const before: BoardElement[] = []
  const after: BoardElement[] = []
  for (const el of scene.elements) {
    if (el.type !== 'text' || !el.containerId || moved.has(el.id)) continue
    if (!moved.has(el.containerId)) continue
    const container = byId.get(el.containerId)
    if (!container) continue
    const pos = centeredIn(el, container)
    if (near(pos.x, el.x) && near(pos.y, el.y)) continue
    before.push(el)
    after.push({ ...el, x: pos.x, y: pos.y })
  }
  return { before, after }
}

/**
 * Labels whose container is in `deletedIds` (call before removing elements so
 * orphan labels go with them). Returns the label elements to delete.
 */
export function pruneContainerLabels(scene: BoardScene, deletedIds: Iterable<string>): TextElement[] {
  const gone = new Set(deletedIds)
  const orphans: TextElement[] = []
  for (const el of scene.elements) {
    if (el.type === 'text' && el.containerId && gone.has(el.containerId) && !gone.has(el.id)) {
      orphans.push(el)
    }
  }
  return orphans
}

/** The label bound to `containerId`, if any. */
export function labelOf(scene: BoardScene, containerId: string): TextElement | undefined {
  return scene.elements.find(
    (e): e is TextElement => e.type === 'text' && e.containerId === containerId,
  )
}
