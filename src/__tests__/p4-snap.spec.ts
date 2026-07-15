// SPDX-License-Identifier: GPL-3.0-only
// Copyright (C) 2026 zouwei

import { describe, expect, it } from 'vitest'
import type { Rect } from '../geometry'
import { alignmentSnap, distributionSnap } from '../snap'

const r = (x: number, y: number, w = 40, h = 30): Rect => ({ x, y, width: w, height: h })

describe('alignmentSnap', () => {
  it('returns no snap when nothing is within threshold', () => {
    const res = alignmentSnap(r(0, 0), [r(500, 500)], 6)
    expect(res).toEqual({ dx: 0, dy: 0, guides: [] })
  })

  it('snaps a left edge onto another left edge and emits a vertical guide', () => {
    // moving left x=3, other left x=0 → dx = -3, guide at x=0
    const res = alignmentSnap(r(3, 100), [r(0, 0)], 6)
    expect(res.dx).toBe(-3)
    expect(res.dy).toBe(0)
    expect(res.guides).toHaveLength(1)
    expect(res.guides[0]).toMatchObject({ axis: 'x', at: 0 })
  })

  it('snaps centers on both axes', () => {
    // moving center (x): 2+40/2=22; other center 20 → dx=-2
    // moving center (y): 2+30/2=17; other center 15 → dy=-2
    const res = alignmentSnap(r(2, 2), [r(0, 0)], 6)
    expect(res.dx).toBe(-2)
    expect(res.dy).toBe(-2)
    expect(res.guides.map((g) => g.axis).sort()).toEqual(['x', 'y'])
  })

  it('picks the nearest of several candidate edges', () => {
    // moving left x=10; a wide box whose only near edge is its left at 13 (Δ3);
    // its center (63) and right (113) are far, so dx = 3.
    const res = alignmentSnap(r(10, 200), [r(13, 0, 100, 30)], 6)
    expect(res.dx).toBe(3)
  })

  it('extends the guide across the moving box and matched box', () => {
    const res = alignmentSnap(r(0, 100, 40, 20), [r(0, 0, 40, 30)], 6)
    const g = res.guides.find((x) => x.axis === 'x')!
    // spans y 0 (other top) … 120 (moving bottom)
    expect(g.start).toBe(0)
    expect(g.end).toBe(120)
  })
})

describe('distributionSnap', () => {
  // A at x0..40, C at x160..200, same row (y 0..30). B (40 wide) dragged between.
  const A = r(0, 0, 40, 30)
  const C = r(160, 0, 40, 30)

  it('centers the moving box between two in-line neighbors (equal gaps)', () => {
    // Ideal center: gap on each side = (160-40-40)/2 = 40 → B.x = 40+40 = 80.
    // Drag B to x=83 (3 off) → snaps to 80.
    const res = distributionSnap(r(83, 0, 40, 30), [A, C], 6)
    expect(res.dx).toBe(-3)
    expect(res.dy).toBe(0)
    expect(res.guides).toHaveLength(1)
    expect(res.guides[0]).toMatchObject({ axis: 'x', gaps: [[40, 80], [120, 160]] })
  })

  it('does not snap when out of threshold', () => {
    const res = distributionSnap(r(120, 0, 40, 30), [A, C], 6) // far from center 80
    expect(res).toEqual({ dx: 0, dy: 0, guides: [] })
  })

  it('ignores neighbors not in line (no vertical overlap)', () => {
    const far = r(160, 500, 40, 30) // C moved to a different row
    const res = distributionSnap(r(83, 0, 40, 30), [A, far], 6)
    expect(res.dx).toBe(0)
  })

  it('extends a series: matches an adjacent gap past the end', () => {
    // A x0..40, B x80..120 → gap 40. Drop M (40 wide) to the right of B; the
    // same-gap position is x = 120 + 40 = 160. Drag near it (x=157) → snap +3.
    const A = r(0, 0, 40, 30)
    const B = r(80, 0, 40, 30)
    const res = distributionSnap(r(157, 0, 40, 30), [A, B], 6)
    expect(res.dx).toBe(3)
    expect(res.guides[0]?.gaps).toContainEqual([120, 160]) // the new equal gap
  })

  it('distributes vertically too', () => {
    const top = r(0, 0, 30, 40)
    const bot = r(0, 160, 30, 40)
    // center y = (40+160-40)/2 = 80; drag to 78 → +2
    const res = distributionSnap(r(0, 78, 30, 40), [top, bot], 6)
    expect(res.dy).toBe(2)
    expect(res.guides[0]?.axis).toBe('y')
  })
})
