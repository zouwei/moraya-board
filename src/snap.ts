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

// --- Distribution (equal-gap) snapping -----------------------------------

/** An equal-gap indicator: two spans of the same length along `axis`, drawn at
 *  perpendicular coordinate `at`. */
export interface GapGuide {
  axis: 'x' | 'y'
  at: number
  gaps: Array<[number, number]>
}

export interface DistributionResult {
  dx: number
  dy: number
  guides: GapGuide[]
}

const overlapsY = (a: Rect, b: Rect) => a.y < b.y + b.height && b.y < a.y + a.height
const overlapsX = (a: Rect, b: Rect) => a.x < b.x + b.width && b.x < a.x + a.width

/**
 * Snap the moving box, on one axis, to sit centered between two in-line others
 * so the gaps on both sides are equal. `lead`/`trail`/`size`/`pos` project a
 * Rect onto that axis. Returns the smallest-delta snap within `threshold`.
 */
function snapAxisGap(
  m: Rect,
  inline: Rect[],
  ax: { lead: (r: Rect) => number; trail: (r: Rect) => number; size: (r: Rect) => number; pos: (r: Rect) => number },
  threshold: number,
): { d: number; gaps: Array<[number, number]> } | null {
  const mSize = ax.size(m)
  const mPos = ax.pos(m)
  const cands: Array<{ target: number; gaps: Array<[number, number]> }> = []

  // Case 1 — centered between two in-line others (equal gaps on both sides).
  for (const a of inline) {
    for (const b of inline) {
      if (a === b) continue
      const aTrail = ax.trail(a)
      const bLead = ax.lead(b)
      if (aTrail >= bLead) continue // a must be fully "before" b
      const target = (aTrail + bLead - mSize) / 2
      if (target < aTrail || target + mSize > bLead) continue // m wouldn't fit
      cands.push({ target, gaps: [[aTrail, target], [target + mSize, bLead]] })
    }
  }

  // Case 2 — extend a series: an adjacent pair's gap, repeated past either end.
  const sorted = [...inline].sort((x, y) => ax.lead(x) - ax.lead(y))
  for (let i = 0; i < sorted.length - 1; i++) {
    const a = sorted[i]!
    const b = sorted[i + 1]!
    const aTrail = ax.trail(a)
    const bLead = ax.lead(b)
    const g = bLead - aTrail
    if (g <= 0) continue
    const tR = ax.trail(b) + g // m to the right of b, same gap
    cands.push({ target: tR, gaps: [[aTrail, bLead], [ax.trail(b), tR]] })
    const tL = ax.lead(a) - g - mSize // m to the left of a, same gap
    cands.push({ target: tL, gaps: [[tL + mSize, ax.lead(a)], [aTrail, bLead]] })
  }

  let best: { d: number; gaps: Array<[number, number]> } | null = null
  for (const c of cands) {
    const d = c.target - mPos
    if (Math.abs(d) <= threshold && (!best || Math.abs(d) < Math.abs(best.d))) {
      best = { d, gaps: c.gaps }
    }
  }
  return best
}

/**
 * Equal-gap distribution snapping: while dragging, snap the moving box to sit
 * centered between two other elements that are in line with it (overlapping on
 * the perpendicular axis), and report the two equal gaps to draw. Pure.
 */
export function distributionSnap(moving: Rect, others: Rect[], threshold = 6): DistributionResult {
  const sx = snapAxisGap(moving, others.filter((o) => overlapsY(moving, o)), {
    lead: (r) => r.x, trail: (r) => r.x + r.width, size: (r) => r.width, pos: (r) => r.x,
  }, threshold)
  const sy = snapAxisGap(moving, others.filter((o) => overlapsX(moving, o)), {
    lead: (r) => r.y, trail: (r) => r.y + r.height, size: (r) => r.height, pos: (r) => r.y,
  }, threshold)
  const dx = sx?.d ?? 0
  const dy = sy?.d ?? 0
  const guides: GapGuide[] = []
  if (sx) guides.push({ axis: 'x', at: moving.y + dy + moving.height / 2, gaps: sx.gaps })
  if (sy) guides.push({ axis: 'y', at: moving.x + dx + moving.width / 2, gaps: sy.gaps })
  return { dx, dy, guides }
}
