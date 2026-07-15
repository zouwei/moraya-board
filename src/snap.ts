// SPDX-License-Identifier: GPL-3.0-only
// Copyright (C) 2026 zouwei
// Portions derived from Excalidraw (https://github.com/excalidraw/excalidraw),
// MIT License, Copyright (c) 2020 Excalidraw — object-snapping concept adapted
// (and simplified) from packages/element/src/snapping.ts.

/**
 * Object alignment snapping for live drags. Given the moving element's bbox and
 * the other elements' bboxes, `alignmentSnap` returns the small delta that
 * snaps the moving box's edges/centers onto a nearby element's edges/centers,
 * plus the guide lines to draw. Pure — the host applies the delta to the drag
 * and renders the guides. Threshold is in scene units (host passes ~px/zoom).
 */

import type { Rect } from './geometry'

export interface AlignGuide {
  axis: 'x' | 'y'
  /** The shared coordinate (x for a vertical guide, y for a horizontal one). */
  at: number
  /** Extent of the guide line along the other axis. */
  start: number
  end: number
}

export interface AlignResult {
  dx: number
  dy: number
  guides: AlignGuide[]
}

const edgesX = (r: Rect) => [r.x, r.x + r.width / 2, r.x + r.width]
const edgesY = (r: Rect) => [r.y, r.y + r.height / 2, r.y + r.height]

/** Best single-axis snap: smallest edge-to-edge delta within `threshold`. */
function bestSnap(movingEdges: number[], others: Rect[], edgesOf: (r: Rect) => number[], threshold: number) {
  let d = Infinity
  let at = 0
  for (const me of movingEdges) {
    for (const o of others) {
      for (const oe of edgesOf(o)) {
        const delta = oe - me
        if (Math.abs(delta) <= threshold && Math.abs(delta) < Math.abs(d)) {
          d = delta
          at = oe
        }
      }
    }
  }
  return d === Infinity ? null : { d, at }
}

export function alignmentSnap(moving: Rect, others: Rect[], threshold = 6): AlignResult {
  const sx = bestSnap(edgesX(moving), others, edgesX, threshold)
  const sy = bestSnap(edgesY(moving), others, edgesY, threshold)
  const dx = sx?.d ?? 0
  const dy = sy?.d ?? 0
  const guides: AlignGuide[] = []
  const EPS = 0.5

  if (sx) {
    // Vertical guide spanning the snapped box + every other box that shares it.
    const matched = others.filter((o) => edgesX(o).some((e) => Math.abs(e - sx.at) < EPS))
    const ys = [moving.y + dy, moving.y + moving.height + dy, ...matched.flatMap((o) => [o.y, o.y + o.height])]
    guides.push({ axis: 'x', at: sx.at, start: Math.min(...ys), end: Math.max(...ys) })
  }
  if (sy) {
    const matched = others.filter((o) => edgesY(o).some((e) => Math.abs(e - sy.at) < EPS))
    const xs = [moving.x + dx, moving.x + moving.width + dx, ...matched.flatMap((o) => [o.x, o.x + o.width])]
    guides.push({ axis: 'y', at: sy.at, start: Math.min(...xs), end: Math.max(...xs) })
  }
  return { dx, dy, guides }
}
