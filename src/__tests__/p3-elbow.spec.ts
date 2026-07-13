// SPDX-License-Identifier: GPL-3.0-only
// Copyright (C) 2026 zouwei

import { describe, expect, it } from 'vitest'
import { bindArrow, updateBoundArrows } from '../binding'
import { reroute, routeElbow } from '../elbow'
import { linearPoints } from '../geometry'
import { applyStyle } from '../style'
import type { BoardScene, ShapeElement } from '../types'

const rect = (id: string, x: number, y: number, w = 60, h = 40): ShapeElement => ({
  id, type: 'shape', kind: 'rect', x, y, width: w, height: h, strokeWidth: 2,
})
const arrow = (id: string, x: number, y: number, w: number, h: number, over: Partial<ShapeElement> = {}): ShapeElement => ({
  id, type: 'shape', kind: 'arrow', x, y, width: w, height: h, strokeWidth: 2, ...over,
})
const sceneOf = (els: BoardScene['elements']): BoardScene => ({
  type: 'moraya-board', version: 1, elements: els, appState: { width: 1600, height: 900 },
})

// segments are orthogonal if each consecutive pair shares an x or a y
const isOrthogonal = (pts: Array<{ x: number; y: number }>) =>
  pts.slice(1).every((p, i) => Math.abs(p.x - pts[i]!.x) < 0.5 || Math.abs(p.y - pts[i]!.y) < 0.5)

describe('elbow arrows', () => {
  it('routes a horizontal-dominant Z through the mid-x', () => {
    const r = routeElbow({ x: 0, y: 0 }, { x: 100, y: 40 })
    expect(r).toEqual([{ x: 0, y: 0 }, { x: 50, y: 0 }, { x: 50, y: 40 }, { x: 100, y: 40 }])
    expect(isOrthogonal(r)).toBe(true)
  })

  it('routes a vertical-dominant Z through the mid-y', () => {
    const r = routeElbow({ x: 0, y: 0 }, { x: 40, y: 100 })
    expect(r).toEqual([{ x: 0, y: 0 }, { x: 0, y: 50 }, { x: 40, y: 50 }, { x: 40, y: 100 }])
  })

  it('degenerates to a straight segment when already aligned', () => {
    expect(routeElbow({ x: 0, y: 10 }, { x: 100, y: 10 })).toEqual([{ x: 0, y: 10 }, { x: 100, y: 10 }])
  })

  it('reroute() rewrites an elbow arrow to an orthogonal path', () => {
    const el = reroute(arrow('a', 0, 0, 100, 60, { elbow: true }))
    expect(el.points!.length).toBe(4)
    expect(isOrthogonal(linearPoints(el))).toBe(true)
  })

  it('applyStyle toggling elbow on reroutes; off keeps the flag cleared', () => {
    const on = applyStyle(arrow('a', 0, 0, 100, 60), { elbow: true }) as ShapeElement
    expect(on.elbow).toBe(true)
    expect(on.points!.length).toBeGreaterThan(2)
    const off = applyStyle(on, { elbow: false }) as ShapeElement
    expect(off.elbow).toBeUndefined()
  })

  it('keeps the route orthogonal after a bound shape moves', () => {
    const a = arrow('a', 0, 0, 100, 60, { elbow: true })
    const routed = reroute(a)
    const box = rect('box', 260, 0)
    const bound = bindArrow(routed, box, 'end')!
    const scene = sceneOf([{ ...box, x: 500 }, bound])
    const { after } = updateBoundArrows(scene, ['box'])
    const next = after[0] as ShapeElement
    expect(isOrthogonal(linearPoints(next))).toBe(true)
  })
})
