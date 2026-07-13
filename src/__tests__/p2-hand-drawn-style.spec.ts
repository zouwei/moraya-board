// SPDX-License-Identifier: GPL-3.0-only
// Copyright (C) 2026 zouwei

import { describe, expect, it } from 'vitest'
import { renderElement } from '../render'
import { seedFromId } from '../rough-shape'
import { applyStyle, elementStyleProps, readStyle, toolStyleProps } from '../style'
import type { ShapeElement } from '../types'

const rect = (over: Partial<ShapeElement> = {}): ShapeElement => ({
  id: 'r1', type: 'shape', kind: 'rect', x: 0, y: 0, width: 40, height: 30, strokeWidth: 2, ...over,
})
const arrow = (over: Partial<ShapeElement> = {}): ShapeElement => ({
  id: 'a1', type: 'shape', kind: 'arrow', x: 0, y: 0, width: 100, height: 0, strokeWidth: 2, ...over,
})

describe('backward compatibility (no style fields = clean render)', () => {
  it('renders a plain <rect> when sloppiness is absent', () => {
    const svg = renderElement(rect())
    expect(svg).toContain('<rect')
    expect(svg).not.toContain('<path')
  })
  it('keeps the legacy arrow marker when no arrowhead is set', () => {
    expect(renderElement(arrow())).toContain('marker-end="url(#mboard-arrow)"')
  })
})

describe('hand-drawn (sloppiness > 0)', () => {
  it('renders rough <path>s instead of a primitive', () => {
    const svg = renderElement(rect({ sloppiness: 1, fill: '#a5d8ff', fillStyle: 'hachure' }))
    expect(svg).toContain('<path')
    expect(svg).not.toContain('<rect')
  })
  it('is deterministic per element id (stable seed)', () => {
    expect(seedFromId('abc')).toBe(seedFromId('abc'))
    expect(seedFromId('abc')).not.toBe(seedFromId('abd'))
    const a = renderElement(rect({ id: 'x', sloppiness: 2 }))
    const b = renderElement(rect({ id: 'x', sloppiness: 2 }))
    expect(a).toBe(b)
  })
})

describe('stroke style + edges', () => {
  it('applies a dasharray for dashed / dotted', () => {
    expect(renderElement(rect({ strokeStyle: 'dashed' }))).toContain('stroke-dasharray=')
    expect(renderElement(rect({ strokeStyle: 'dotted' }))).toContain('stroke-dasharray=')
    expect(renderElement(rect())).not.toContain('stroke-dasharray=')
  })
  it('rounds corners for edges=round', () => {
    const svg = renderElement(rect({ edges: 'round', width: 100, height: 100 }))
    expect(svg).toMatch(/rx="1[0-9]/) // ~18 for a 100px box
  })
})

describe('arrowheads', () => {
  it('renders a filled triangle head', () => {
    const svg = renderElement(arrow({ endArrowhead: 'triangle' }))
    expect(svg).toContain('<path')
    expect(svg).not.toContain('marker-end')
  })
  it('renders a dot head as a circle', () => {
    expect(renderElement(arrow({ endArrowhead: 'dot' }))).toContain('<circle')
  })
  it('renders both ends when start is set', () => {
    const svg = renderElement(arrow({ startArrowhead: 'bar', endArrowhead: 'arrow' }))
    expect(svg).toContain('<line') // bar head is a line
    expect(svg).toContain('<path') // arrow head is a path
  })
})

describe('style plumbing', () => {
  it('exposes the new controls for shapes vs lines', () => {
    expect(toolStyleProps('rect')).toEqual(
      ['color', 'fill', 'fillStyle', 'strokeWidth', 'strokeStyle', 'sloppiness', 'edges', 'opacity'],
    )
    expect(toolStyleProps('arrow')).toContain('arrowhead')
    expect(elementStyleProps(rect())).toContain('sloppiness')
  })
  it('applyStyle stamps shape style; readStyle reads it back', () => {
    const styled = applyStyle(rect(), { sloppiness: 2, strokeStyle: 'dashed', edges: 'round', fillStyle: 'crossHatch' }) as ShapeElement
    expect(styled).toMatchObject({ sloppiness: 2, strokeStyle: 'dashed', edges: 'round', fillStyle: 'crossHatch' })
    const read = readStyle(styled)
    expect(read).toMatchObject({ sloppiness: 2, strokeStyle: 'dashed', edges: 'round', fillStyle: 'crossHatch' })
  })
  it('applyStyle maps arrowhead onto a line/arrow only', () => {
    expect((applyStyle(arrow(), { arrowhead: 'triangle' }) as ShapeElement).endArrowhead).toBe('triangle')
    expect((applyStyle(rect(), { arrowhead: 'triangle' }) as ShapeElement).endArrowhead).toBeUndefined()
  })
})
