// SPDX-License-Identifier: GPL-3.0-only
// Copyright (C) 2026 zouwei

import { describe, expect, it } from 'vitest'
import { alignElements, distributeElements } from '../align'
import {
  bindArrow,
  boundEndpoint,
  pruneBindings,
  updateBoundArrows,
} from '../binding'
import {
  expandSelectionToGroups,
  groupElements,
  ungroupElements,
} from '../groups'
import { renderElement } from '../render'
import { createEmptyScene } from '../scene'
import { applyStyle, elementStyleProps } from '../style'
import type { BoardScene, ShapeElement } from '../types'

const rect = (id: string, x: number, y: number, w = 40, h = 30, over: Partial<ShapeElement> = {}): ShapeElement => ({
  id, type: 'shape', kind: 'rect', x, y, width: w, height: h, strokeWidth: 2, ...over,
})
const arrow = (id: string, x: number, y: number, w: number, h: number, over: Partial<ShapeElement> = {}): ShapeElement => ({
  id, type: 'shape', kind: 'arrow', x, y, width: w, height: h, strokeWidth: 2, ...over,
})
const sceneOf = (els: BoardScene['elements']): BoardScene => ({
  type: 'moraya-board', version: 1, elements: els, appState: { width: 1600, height: 900 },
})

describe('groups', () => {
  it('groups ≥2 elements under a shared id and ungroups them back', () => {
    const els = [rect('a', 0, 0), rect('b', 100, 0)]
    const { after } = groupElements(els, 'g1')
    expect(after.every((e) => e.groupIds?.includes('g1'))).toBe(true)
    const undone = ungroupElements(after)
    expect(undone.after.every((e) => e.groupIds === undefined)).toBe(true)
  })
  it('is a no-op for fewer than two elements', () => {
    expect(groupElements([rect('a', 0, 0)], 'g').after).toHaveLength(0)
  })
  it('expands a selection to the whole outermost group', () => {
    const grouped = groupElements([rect('a', 0, 0), rect('b', 100, 0)], 'g1').after
    const scene = sceneOf([...grouped, rect('c', 200, 0)])
    const sel = expandSelectionToGroups(scene, ['a'])
    expect([...sel].sort()).toEqual(['a', 'b'])
  })
})

describe('align / distribute', () => {
  it('aligns left to the selection bounds', () => {
    const { after } = alignElements([rect('a', 10, 0), rect('b', 50, 40)], 'left')
    expect(after.every((e) => e.x === 10)).toBe(true)
  })
  it('aligns centerY', () => {
    const { after } = alignElements([rect('a', 0, 0, 40, 20), rect('b', 100, 60, 40, 40)], 'centerY')
    const centers = after.map((e) => e.y + (e as ShapeElement).height / 2)
    expect(centers[0]).toBeCloseTo(centers[1]!)
  })
  it('moves grouped members rigidly as one unit', () => {
    // Group sits below the loose element so aligning 'top' moves the group.
    const grouped = groupElements([rect('a', 0, 50), rect('b', 60, 50)], 'g').after
    const loose = rect('c', 300, 0)
    const { after } = alignElements([...grouped, loose], 'top')
    const a = after.find((e) => e.id === 'a')!
    const b = after.find((e) => e.id === 'b')!
    // Group translated together: relative offset preserved, both at top.
    expect(b.x - a.x).toBe(60)
    expect(a.y).toBe(0)
    expect(b.y).toBe(0)
  })
  it('distributes 3 elements with equal gaps (ends stay put)', () => {
    const els = [rect('a', 0, 0, 20, 20), rect('b', 30, 0, 20, 20), rect('c', 200, 0, 20, 20)]
    const { after } = distributeElements(els, 'horizontal')
    const xs = new Map(after.map((e) => [e.id, e.x]))
    const ax = xs.get('a') ?? 0
    const bx = xs.get('b')!
    const cx = xs.get('c') ?? 200
    expect(ax).toBe(0)
    expect(cx).toBe(200)
    expect(bx - (ax + 20)).toBeCloseTo(cx - (bx + 20))
  })
  it('requires ≥3 for distribute', () => {
    expect(distributeElements([rect('a', 0, 0), rect('b', 10, 0)], 'horizontal').after).toHaveLength(0)
  })
})

describe('binding', () => {
  it('binds an arrow end to a rect and snaps the endpoint to edge+gap', () => {
    const target = rect('t', 100, 0, 40, 40)
    const ar = arrow('ar', 0, 20, 90, 0) // free end at (90,20), aiming right at target
    const bound = bindArrow(ar, target, 'end', 6)!
    expect(bound.endBinding?.elementId).toBe('t')
    // Endpoint sits gap=6 left of the target's left edge (x=100) at mid-height.
    expect(bound.x + bound.width).toBeCloseTo(94, 0)
    expect(bound.y + bound.height).toBeCloseTo(20, 0)
  })
  it('follows the shape when it moves (updateBoundArrows)', () => {
    const target = rect('t', 100, 0, 40, 40)
    const bound = bindArrow(arrow('ar', 0, 20, 90, 0), target, 'end')!
    const movedTarget = { ...target, y: 100 }
    const scene = sceneOf([movedTarget, bound])
    const { before, after } = updateBoundArrows(scene, ['t'])
    expect(before.map((e) => e.id)).toEqual(['ar'])
    const next = after[0] as ShapeElement
    const endY = next.y + next.height
    // Arrow tip now points toward the moved shape (y 100..140).
    expect(endY).toBeGreaterThan(60)
  })
  it('does not touch arrows the user dragged themselves', () => {
    const target = rect('t', 100, 0, 40, 40)
    const bound = bindArrow(arrow('ar', 0, 20, 90, 0), target, 'end')!
    const scene = sceneOf([target, bound])
    expect(updateBoundArrows(scene, ['ar']).after).toHaveLength(0)
  })
  it('prunes bindings that reference deleted elements', () => {
    const target = rect('t', 100, 0, 40, 40)
    const bound = bindArrow(arrow('ar', 0, 20, 90, 0), target, 'end')!
    const scene = sceneOf([target, bound])
    const { after } = pruneBindings(scene, ['t'])
    expect((after[0] as ShapeElement).endBinding).toBeUndefined()
  })
  it('computes ellipse and diamond edge intersections', () => {
    const ell = rect('e', 100, 0, 40, 40, { kind: 'ellipse' })
    const pE = boundEndpoint({ x: 0, y: 20 }, ell, 0)
    expect(pE.x).toBeCloseTo(100, 0) // ellipse leftmost point at mid-height
    const dia = rect('d', 100, 0, 40, 40, { kind: 'diamond' })
    const pD = boundEndpoint({ x: 0, y: 20 }, dia, 0)
    expect(pD.x).toBeCloseTo(100, 0) // diamond left vertex at mid-height
  })
})

describe('diamond', () => {
  it('renders a polygon and supports fill via applyStyle', () => {
    const d = rect('d', 0, 0, 40, 40, { kind: 'diamond' })
    expect(renderElement(d)).toContain('<polygon')
    expect(elementStyleProps(d)).toContain('fill')
    const filled = applyStyle(d, { fill: '#a5d8ff' }) as ShapeElement
    expect(renderElement(filled)).toContain('fill="#a5d8ff"')
  })
  it('keeps old scenes valid (new fields all optional)', () => {
    const s = createEmptyScene()
    s.elements.push(rect('a', 0, 0))
    expect(() => renderElement(s.elements[0]!)).not.toThrow()
  })
})
