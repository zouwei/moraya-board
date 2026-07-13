// SPDX-License-Identifier: GPL-3.0-only
// Copyright (C) 2026 zouwei
// Portions derived from Excalidraw (https://github.com/excalidraw/excalidraw),
// MIT License, Copyright (c) 2020 Excalidraw — arrow-to-shape binding adapted
// (and simplified) from packages/element/src/binding.ts.

/**
 * Arrow ↔ shape binding: an arrow endpoint bound to a shape keeps pointing at
 * it when the shape moves/resizes. v1 semantics are center-directed: the bound
 * endpoint sits on the segment from the arrow's free endpoint to the target's
 * center, pulled `gap` back from the target's edge (`focus` is stored for
 * future off-center fidelity; always 0 for now). Rotation of the target is
 * approximated by its axis-aligned bbox.
 *
 * All functions are pure; mutators return `{ before, after }` for `update` ops.
 */

import { reroute } from './elbow'
import { elementBBox, linearPoints, rectCenter, type Point, type Rect } from './geometry'
import type { ArrowBinding, BoardElement, BoardScene, ShapeElement } from './types'

export const BINDING_GAP = 6
/** Max distance from a shape edge for an arrow endpoint to auto-bind. */
export const BINDING_THRESHOLD = 12

type LinearShape = ShapeElement & { kind: 'arrow' | 'line' }

export function isBindableTarget(el: BoardElement): boolean {
  return (
    el.type === 'image' ||
    el.type === 'text' ||
    el.type === 'formula' ||
    (el.type === 'shape' && (el.kind === 'rect' || el.kind === 'ellipse' || el.kind === 'diamond'))
  )
}

function isLinear(el: BoardElement): el is LinearShape {
  return el.type === 'shape' && (el.kind === 'arrow' || el.kind === 'line')
}

/** Intersection of the segment from `from` toward `to` with a rect's boundary
 * (nearest to `from`), or null if it never crosses. */
function segmentRectIntersection(from: Point, to: Point, r: Rect): Point | null {
  const dx = to.x - from.x
  const dy = to.y - from.y
  let tMin = Infinity
  const consider = (t: number, x: number, y: number) => {
    if (t > 0 && t <= 1 && t < tMin && x >= r.x - 0.01 && x <= r.x + r.width + 0.01 && y >= r.y - 0.01 && y <= r.y + r.height + 0.01) {
      tMin = t
    }
  }
  if (dx !== 0) {
    for (const edgeX of [r.x, r.x + r.width]) {
      const t = (edgeX - from.x) / dx
      consider(t, edgeX, from.y + t * dy)
    }
  }
  if (dy !== 0) {
    for (const edgeY of [r.y, r.y + r.height]) {
      const t = (edgeY - from.y) / dy
      consider(t, from.x + t * dx, edgeY)
    }
  }
  if (!Number.isFinite(tMin)) return null
  return { x: from.x + tMin * dx, y: from.y + tMin * dy }
}

/** Same, for the ellipse inscribed in `r`. */
function segmentEllipseIntersection(from: Point, to: Point, r: Rect): Point | null {
  const cx = r.x + r.width / 2
  const cy = r.y + r.height / 2
  const rx = r.width / 2
  const ry = r.height / 2
  if (rx === 0 || ry === 0) return null
  // Normalize to the unit circle, solve |p0 + t·d|² = 1.
  const x0 = (from.x - cx) / rx
  const y0 = (from.y - cy) / ry
  const dx = (to.x - from.x) / rx
  const dy = (to.y - from.y) / ry
  const a = dx * dx + dy * dy
  const b = 2 * (x0 * dx + y0 * dy)
  const c = x0 * x0 + y0 * y0 - 1
  const disc = b * b - 4 * a * c
  if (a === 0 || disc < 0) return null
  const sq = Math.sqrt(disc)
  const ts = [(-b - sq) / (2 * a), (-b + sq) / (2 * a)].filter((t) => t > 0 && t <= 1)
  if (ts.length === 0) return null
  const t = Math.min(...ts)
  return { x: from.x + t * (to.x - from.x), y: from.y + t * (to.y - from.y) }
}

/** Same, for the diamond inscribed in `r` (4 edge segments). */
function segmentDiamondIntersection(from: Point, to: Point, r: Rect): Point | null {
  const cx = r.x + r.width / 2
  const cy = r.y + r.height / 2
  const verts: Point[] = [
    { x: cx, y: r.y },
    { x: r.x + r.width, y: cy },
    { x: cx, y: r.y + r.height },
    { x: r.x, y: cy },
  ]
  let best: Point | null = null
  let bestT = Infinity
  for (let i = 0; i < 4; i++) {
    const a = verts[i]!
    const b = verts[(i + 1) % 4]!
    // Segment-segment intersection (from→to) × (a→b).
    const d1x = to.x - from.x
    const d1y = to.y - from.y
    const d2x = b.x - a.x
    const d2y = b.y - a.y
    const denom = d1x * d2y - d1y * d2x
    if (denom === 0) continue
    const t = ((a.x - from.x) * d2y - (a.y - from.y) * d2x) / denom
    const u = ((a.x - from.x) * d1y - (a.y - from.y) * d1x) / denom
    if (t > 0 && t <= 1 && u >= 0 && u <= 1 && t < bestT) {
      bestT = t
      best = { x: from.x + t * d1x, y: from.y + t * d1y }
    }
  }
  return best
}

/** Boundary hit of the segment `from → to` against a bindable element. */
function boundaryIntersection(from: Point, to: Point, target: BoardElement): Point | null {
  const box = elementBBox(target)
  if (target.type === 'shape' && target.kind === 'ellipse') {
    return segmentEllipseIntersection(from, to, box)
  }
  if (target.type === 'shape' && target.kind === 'diamond') {
    return segmentDiamondIntersection(from, to, box)
  }
  return segmentRectIntersection(from, to, box)
}

/**
 * Where a bound endpoint should sit for `target`: on the line from `free`
 * (the arrow's other endpoint) to the target's center, pulled `gap` back
 * from the boundary toward `free`. Falls back to the boundary point (or
 * center) in degenerate cases.
 */
export function boundEndpoint(free: Point, target: BoardElement, gap: number): Point {
  const center = rectCenter(elementBBox(target))
  const hit = boundaryIntersection(free, center, target)
  if (!hit) return center
  const vx = free.x - hit.x
  const vy = free.y - hit.y
  const len = Math.hypot(vx, vy)
  if (len < 1e-6) return hit
  const k = Math.min(gap, len) / len
  return { x: hit.x + vx * k, y: hit.y + vy * k }
}

/**
 * Bind one endpoint of an arrow/line to a target shape. Returns the updated
 * arrow (with the endpoint snapped to the target's edge + gap), or null when
 * the element is not linear / target not bindable.
 */
export function bindArrow(
  arrow: ShapeElement,
  target: BoardElement,
  end: 'start' | 'end',
  gap: number = BINDING_GAP,
): ShapeElement | null {
  if (!isLinear(arrow) || !isBindableTarget(target) || target.id === arrow.id) return null
  const binding: ArrowBinding = { elementId: target.id, focus: 0, gap }
  const next: LinearShape = end === 'start' ? { ...arrow, startBinding: binding } : { ...arrow, endBinding: binding }
  return reanchor(next, { [target.id]: target })
}

/** Recompute a linear element's bound endpoints from its bindings. */
function reanchor(arrow: LinearShape, targets: Record<string, BoardElement | undefined>): LinearShape {
  // Absolute vertices (two-point line falls out of linearPoints as [start,end]).
  const abs = linearPoints(arrow)
  const n = abs.length

  // Elbow arrows: endpoints aim from each other (interior waypoints are stale),
  // then the whole orthogonal route is regenerated.
  if (arrow.elbow) {
    let s = abs[0]!
    let e = abs[n - 1]!
    const endT = arrow.endBinding && targets[arrow.endBinding.elementId]
    if (endT) e = boundEndpoint(s, endT, arrow.endBinding!.gap)
    const startT = arrow.startBinding && targets[arrow.startBinding.elementId]
    if (startT) s = boundEndpoint(e, startT, arrow.startBinding!.gap)
    const base = { ...arrow, x: s.x, y: s.y, width: e.x - s.x, height: e.y - s.y }
    delete base.points // reroute from the two endpoints, not the stale route
    return reroute(base) as LinearShape
  }

  // Each bound endpoint aims from its neighbouring vertex toward the target.
  const endTarget = arrow.endBinding && targets[arrow.endBinding.elementId]
  if (endTarget) abs[n - 1] = boundEndpoint(abs[n - 2]!, endTarget, arrow.endBinding!.gap)
  const startTarget = arrow.startBinding && targets[arrow.startBinding.elementId]
  if (startTarget) abs[0] = boundEndpoint(abs[1]!, startTarget, arrow.startBinding!.gap)
  // Re-origin at the (possibly moved) first vertex; keep interior vertices put.
  const ox = abs[0]!.x
  const oy = abs[0]!.y
  const last = abs[n - 1]!
  const next: LinearShape = { ...arrow, x: ox, y: oy, width: last.x - ox, height: last.y - oy }
  if (arrow.points && arrow.points.length >= 2) {
    next.points = abs.map((p) => [p.x - ox, p.y - oy] as [number, number])
  }
  return next
}

const near = (a: number, b: number) => Math.abs(a - b) < 0.25

/**
 * After elements move/resize, recompute every arrow bound to any of them.
 * Arrows included in `movedIds` themselves are skipped (they were dragged
 * as-is). Returns the `update` diff; empty when nothing changed.
 */
export function updateBoundArrows(
  scene: BoardScene,
  movedIds: Iterable<string>,
): { before: BoardElement[]; after: BoardElement[] } {
  const moved = new Set(movedIds)
  const byId = new Map(scene.elements.map((e) => [e.id, e]))
  const before: BoardElement[] = []
  const after: BoardElement[] = []
  for (const el of scene.elements) {
    if (!isLinear(el) || moved.has(el.id)) continue
    const refsMoved =
      (el.startBinding && moved.has(el.startBinding.elementId)) ||
      (el.endBinding && moved.has(el.endBinding.elementId))
    if (!refsMoved) continue
    const targets: Record<string, BoardElement | undefined> = {}
    if (el.startBinding) targets[el.startBinding.elementId] = byId.get(el.startBinding.elementId)
    if (el.endBinding) targets[el.endBinding.elementId] = byId.get(el.endBinding.elementId)
    const next = reanchor(el, targets)
    if (near(next.x, el.x) && near(next.y, el.y) && near(next.width, el.width) && near(next.height, el.height)) continue
    before.push(el)
    after.push(next)
  }
  return { before, after }
}

/**
 * Strip bindings that reference any of `deletedIds` (call before removing
 * elements so arrows don't point at ghosts). Returns the `update` diff.
 */
export function pruneBindings(
  scene: BoardScene,
  deletedIds: Iterable<string>,
): { before: BoardElement[]; after: BoardElement[] } {
  const gone = new Set(deletedIds)
  const before: BoardElement[] = []
  const after: BoardElement[] = []
  for (const el of scene.elements) {
    if (!isLinear(el) || gone.has(el.id)) continue
    const dropStart = el.startBinding && gone.has(el.startBinding.elementId)
    const dropEnd = el.endBinding && gone.has(el.endBinding.elementId)
    if (!dropStart && !dropEnd) continue
    before.push(el)
    const next = { ...el }
    if (dropStart) delete next.startBinding
    if (dropEnd) delete next.endBinding
    after.push(next)
  }
  return { before, after }
}
