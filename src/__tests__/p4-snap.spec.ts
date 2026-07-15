// SPDX-License-Identifier: GPL-3.0-only
// Copyright (C) 2026 zouwei

import { describe, expect, it } from 'vitest'
import type { Rect } from '../geometry'
import { alignmentSnap } from '../snap'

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
