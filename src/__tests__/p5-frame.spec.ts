// SPDX-License-Identifier: GPL-3.0-only
// Copyright (C) 2026 zouwei

import { describe, expect, it } from 'vitest'
import { frameChildren, frameClipMap, isFrame } from '../frame'
import { elementBBox, hitTest } from '../geometry'
import { renderElement, renderSceneToSvg } from '../render'
import type { BoardScene, FrameElement, ShapeElement } from '../types'

const frame = (x: number, y: number, w: number, h: number, over: Partial<FrameElement> = {}): FrameElement => ({
  id: 'f', type: 'frame', x, y, width: w, height: h, ...over,
})
const rect = (id: string, x: number, y: number, w = 30, h = 20): ShapeElement => ({
  id, type: 'shape', kind: 'rect', x, y, width: w, height: h, strokeWidth: 2,
})
const sceneOf = (els: BoardScene['elements']): BoardScene => ({
  type: 'moraya-board', version: 1, elements: els, appState: { width: 1600, height: 900 },
})

describe('frame element', () => {
  it('has a rectangular bbox', () => {
    expect(elementBBox(frame(10, 20, 200, 120))).toEqual({ x: 10, y: 20, width: 200, height: 120 })
  })

  it('renders a labeled border', () => {
    const svg = renderElement(frame(0, 0, 100, 80, { name: '第一节' }))
    expect(svg).toContain('mboard-frame')
    expect(svg).toContain('第一节')
    expect(svg).toContain('fill="none"') // border only, no fill
  })

  it('is hit on its border and label, but not its interior', () => {
    const f = frame(100, 100, 200, 120)
    expect(hitTest(f, { x: 100, y: 100 }, 4)).toBe(true) // corner (border)
    expect(hitTest(f, { x: 105, y: 92 }, 4)).toBe(true) // label tab above top-left
    expect(hitTest(f, { x: 200, y: 160 }, 4)).toBe(false) // interior → falls through
  })

  it('collects children whose center is inside the frame', () => {
    const scene = sceneOf([
      frame(0, 0, 200, 200),
      rect('in', 50, 50), // center (65,60) inside
      rect('out', 400, 400), // outside
    ])
    const kids = frameChildren(scene, 'f').map((e) => e.id)
    expect(kids).toEqual(['in'])
  })

  it('never treats a frame as its own child', () => {
    const scene = sceneOf([frame(0, 0, 300, 300), { ...frame(10, 10, 50, 50), id: 'f2' }])
    expect(frameChildren(scene, 'f').some((e) => e.type === 'frame')).toBe(false)
  })

  it('isFrame narrows the type', () => {
    expect(isFrame(frame(0, 0, 10, 10))).toBe(true)
    expect(isFrame(rect('r', 0, 0))).toBe(false)
  })

  it('maps only inside elements to their innermost frame', () => {
    const scene = sceneOf([frame(0, 0, 200, 200), rect('in', 50, 50), rect('out', 400, 400)])
    const m = frameClipMap(scene)
    expect(m.get('in')).toBe('f')
    expect(m.has('out')).toBe(false)
  })

  it('renderSceneToSvg clips frame content and leaves outside content unclipped', () => {
    const scene = sceneOf([frame(0, 0, 200, 200), rect('in', 50, 50), rect('out', 400, 400)])
    const svg = renderSceneToSvg(scene, { embedScene: false })
    expect(svg).toContain('clipPath id="mboard-fclip-f"')
    expect(svg).toContain('clip-path="url(#mboard-fclip-f)"') // the inside rect is wrapped
    // exactly one element is clipped (the inside rect, not the frame or 'out')
    expect(svg.match(/clip-path="url\(#mboard-fclip-f\)"/g)?.length).toBe(1)
  })
})
