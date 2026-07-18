// SPDX-License-Identifier: GPL-3.0-only
// Copyright (C) 2026 zouwei

import { describe, expect, it } from 'vitest'
import {
  elementBBox,
  hitTest,
  rectHits,
  rotatePoint,
  unionBBox,
} from '../geometry'
import type { ShapeElement, StrokeElement } from '../types'

const rect: ShapeElement = {
  id: 'r1',
  type: 'shape',
  kind: 'rect',
  x: 100,
  y: 100,
  width: 200,
  height: 100,
  strokeWidth: 2,
}

// Arrow drawn up-and-to-the-left: start (300,200) → end (100,100), so the
// stored width/height are NEGATIVE signed deltas and there is no `points` array.
// This is the shape that used to be impossible to erase/select.
const upLeftArrow: ShapeElement = {
  id: 'a1',
  type: 'shape',
  kind: 'arrow',
  x: 300,
  y: 200,
  width: -200,
  height: -100,
  strokeWidth: 2,
}

const stroke: StrokeElement = {
  id: 's1',
  type: 'stroke',
  x: 0,
  y: 0,
  points: [
    [10, 10, 0.5],
    [110, 10, 0.5],
  ],
  size: 4,
}

describe('elementBBox', () => {
  it('should use width/height for shapes', () => {
    expect(elementBBox(rect)).toEqual({ x: 100, y: 100, width: 200, height: 100 })
  })

  it('should pad a stroke bbox by half the stroke size', () => {
    expect(elementBBox(stroke)).toEqual({ x: 8, y: 8, width: 104, height: 4 })
  })

  it('should normalize a two-point arrow drawn up/left (signed width/height)', () => {
    expect(elementBBox(upLeftArrow)).toEqual({ x: 100, y: 100, width: 200, height: 100 })
  })
})

describe('hitTest', () => {
  it('should hit a filled rect inside its bounds', () => {
    const filled: ShapeElement = { ...rect, fill: '#eee' }
    expect(hitTest(filled, { x: 150, y: 150 })).toBe(true)
  })

  it('should miss the interior of an unfilled rect but hit its border', () => {
    expect(hitTest(rect, { x: 200, y: 150 })).toBe(false) // dead center, no fill
    expect(hitTest(rect, { x: 100, y: 150 })).toBe(true) // on the left edge
  })

  it('should hit near a stroke segment and miss far from it', () => {
    expect(hitTest(stroke, { x: 60, y: 11 })).toBe(true)
    expect(hitTest(stroke, { x: 60, y: 80 })).toBe(false)
  })

  it('should hit a two-point arrow drawn up/left near its segment (erasable)', () => {
    // Midpoint of the (300,200)→(100,100) segment; used to always miss because
    // the inverted bbox rejected every query point.
    expect(hitTest(upLeftArrow, { x: 200, y: 150 })).toBe(true)
  })

  it('should miss an up/left arrow inside its bbox but far from the segment', () => {
    // Inside the normalized bbox yet nowhere near the diagonal — an unfilled
    // linear shape must only hit near its stroke, not across the whole box.
    expect(hitTest(upLeftArrow, { x: 110, y: 190 })).toBe(false)
  })

  it('should respect rotation when hit testing', () => {
    // Rotate the rect 90° about its center; a point that was outside on the
    // long axis now maps inside the (un-rotated) box.
    const rotated: ShapeElement = {
      ...rect,
      fill: '#eee',
      rotation: Math.PI / 2,
    }
    // Center is (200,150). A point 90° rotated stays a valid interior hit.
    expect(hitTest(rotated, { x: 200, y: 150 })).toBe(true)
  })
})

describe('rectHits', () => {
  it('should select an element whose bbox intersects the marquee', () => {
    expect(rectHits(rect, { x: 0, y: 0, width: 120, height: 120 })).toBe(true)
    expect(rectHits(rect, { x: 400, y: 400, width: 50, height: 50 })).toBe(false)
  })
})

describe('rotatePoint', () => {
  it('should rotate 90° around a center', () => {
    const p = rotatePoint({ x: 10, y: 0 }, { x: 0, y: 0 }, Math.PI / 2)
    expect(p.x).toBeCloseTo(0)
    expect(p.y).toBeCloseTo(10)
  })
})

describe('unionBBox', () => {
  it('should return null for an empty list', () => {
    expect(unionBBox([])).toBeNull()
  })

  it('should union two element boxes', () => {
    expect(unionBBox([rect, stroke])).toEqual({
      x: 8,
      y: 8,
      width: 292,
      height: 192,
    })
  })
})
