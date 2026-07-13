// SPDX-License-Identifier: GPL-3.0-only
// Copyright (C) 2026 zouwei
// Portions derived from Excalidraw (https://github.com/excalidraw/excalidraw),
// MIT License, Copyright (c) 2020 Excalidraw — elbow (orthogonal) arrow concept
// adapted (and greatly simplified) from packages/element/src/elbowArrow.ts.

/**
 * Elbow arrows: line/arrow whose `points` are an auto-generated right-angle
 * (Manhattan) route between the two endpoints. v1 uses a single-jog Z route
 * split at the midpoint of the dominant axis — no obstacle avoidance, no
 * heading-aware clearance (a deliberate simplification; boxes can be crossed).
 * The route is recomputed whenever an endpoint moves (see `binding.reanchor`).
 */

import { linearPoints, type Point } from './geometry'
import type { ShapeElement } from './types'

/** Orthogonal waypoints from `start` to `end`: a right-angle Z (or a straight
 *  segment when the two points already share a row/column). */
export function routeElbow(start: Point, end: Point): Point[] {
  const dx = end.x - start.x
  const dy = end.y - start.y
  if (Math.abs(dx) < 1 || Math.abs(dy) < 1) return [start, end]
  if (Math.abs(dx) >= Math.abs(dy)) {
    const mx = start.x + dx / 2
    return [start, { x: mx, y: start.y }, { x: mx, y: end.y }, end]
  }
  const my = start.y + dy / 2
  return [start, { x: start.x, y: my }, { x: end.x, y: my }, end]
}

/**
 * Rewrite an elbow line/arrow's `points` as the orthogonal route between its
 * current endpoints. No-op for non-elbow or non-linear elements.
 */
export function reroute(el: ShapeElement): ShapeElement {
  if (!el.elbow || (el.kind !== 'line' && el.kind !== 'arrow')) return el
  const pts = linearPoints(el)
  const s = pts[0]!
  const e = pts[pts.length - 1]!
  const route = routeElbow(s, e)
  const points = route.map((p) => [p.x - s.x, p.y - s.y] as [number, number])
  const last = points[points.length - 1]!
  return { ...el, x: s.x, y: s.y, width: last[0], height: last[1], points }
}
