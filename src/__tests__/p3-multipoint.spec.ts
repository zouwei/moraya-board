// SPDX-License-Identifier: GPL-3.0-only
// Copyright (C) 2026 zouwei

import { describe, expect, it } from 'vitest'
import { bindArrow, updateBoundArrows } from '../binding'
import { elementBBox, hitTest, linearPoints } from '../geometry'
import { renderElement } from '../render'
import type { BoardScene, ShapeElement } from '../types'

const poly = (id: string, points: Array<[number, number]>, over: Partial<ShapeElement> = {}): ShapeElement => {
  const last = points[points.length - 1]!
  return {
    id, type: 'shape', kind: 'arrow', x: 0, y: 0, width: last[0], height: last[1],
    strokeWidth: 2, points, ...over,
  }
}
const rect = (id: string, x: number, y: number, w = 40, h = 30): ShapeElement => ({
  id, type: 'shape', kind: 'rect', x, y, width: w, height: h, strokeWidth: 2,
})
const sceneOf = (els: BoardScene['elements']): BoardScene => ({
  type: 'moraya-board', version: 1, elements: els, appState: { width: 1600, height: 900 },
})

describe('multi-point linear', () => {
  it('linearPoints defaults to the two-point segment without explicit points', () => {
    const line: ShapeElement = { id: 'l', type: 'shape', kind: 'line', x: 10, y: 20, width: 100, height: 40, strokeWidth: 2 }
    expect(linearPoints(line)).toEqual([{ x: 10, y: 20 }, { x: 110, y: 60 }])
  })

  it('linearPoints resolves explicit vertices relative to (x,y)', () => {
    const p = poly('a', [[0, 0], [50, 0], [50, 50]], { x: 10, y: 10 })
    expect(linearPoints(p)).toEqual([{ x: 10, y: 10 }, { x: 60, y: 10 }, { x: 60, y: 60 }])
  })

  it('bbox of a multi-point line spans all vertices (normalized)', () => {
    const p = poly('a', [[0, 0], [80, -30], [40, 60]])
    expect(elementBBox(p)).toEqual({ x: 0, y: -30, width: 80, height: 90 })
  })

  it('hit-tests the bend, not just the endpoints', () => {
    const p = poly('a', [[0, 0], [100, 0], [100, 100]], { fill: undefined })
    // On the second (vertical) segment, away from the (x,y)→end diagonal.
    expect(hitTest(p, { x: 100, y: 50 }, 4)).toBe(true)
    // Off every segment.
    expect(hitTest(p, { x: 20, y: 60 }, 4)).toBe(false)
  })

  it('renders a multi-point arrow as a <path> with an explicit arrowhead', () => {
    const svg = renderElement(poly('a', [[0, 0], [50, 0], [50, 50]]))
    expect(svg).toContain('<path')
    expect(svg).not.toContain('marker-end') // n>2 arrows draw an explicit head
  })

  it('draws a polyline path by default and a smooth (cubic) curve when edges=round', () => {
    const pts: Array<[number, number]> = [[0, 0], [50, 0], [50, 50]]
    // Default (sharp): straight segments → a line-to command, no cubic curve.
    const sharp = renderElement(poly('a', pts, { edges: 'sharp' }))
    expect(sharp).toMatch(/L50 0/)
    expect(sharp).not.toContain('C')
    // Curve mode (round): Catmull-Rom → cubic 'C' segments, the 3rd point bends it.
    const curved = renderElement(poly('a', pts, { edges: 'round' }))
    expect(curved).toContain('C')
  })

  it('renders a two-point arrow as a <line> keeping the legacy marker', () => {
    const line: ShapeElement = { id: 'l', type: 'shape', kind: 'arrow', x: 0, y: 0, width: 100, height: 0, strokeWidth: 2 }
    const svg = renderElement(line)
    expect(svg).toContain('<line')
    expect(svg).toContain('marker-end')
  })

  it('rebinds a multi-point arrow endpoint to a moved shape, keeping interior bends', () => {
    const arrow = poly('a', [[0, 0], [60, 0], [120, 0]], { x: 0, y: 0 })
    const box = rect('box', 200, -15)
    const bound = bindArrow(arrow, box, 'end')!
    const scene = sceneOf([{ ...box, x: 200 }, bound])
    // Move the box further right and recompute.
    const moved = { ...box, x: 400 }
    const scene2 = sceneOf([moved, bound])
    const { after } = updateBoundArrows(scene2, ['box'])
    const next = after[0] as ShapeElement
    expect(next.points!.length).toBe(3)
    // Interior vertex stays; endpoint tracks toward the moved box.
    const abs = linearPoints(next)
    expect(abs[2]!.x).toBeGreaterThan(abs[1]!.x)
    void scene
  })
})
