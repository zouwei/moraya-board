// SPDX-License-Identifier: GPL-3.0-only
// Copyright (C) 2026 zouwei

import { describe, expect, it } from 'vitest'
import { centeredIn } from '../container'
import { renderElement } from '../render'
import { applyStyle, elementStyleProps, readStyle } from '../style'
import type { ShapeElement, TextElement } from '../types'

const arrow = (over: Partial<ShapeElement> = {}): ShapeElement => ({
  id: 'a',
  type: 'shape',
  kind: 'arrow',
  x: 0,
  y: 0,
  width: 100,
  height: 0,
  strokeWidth: 2,
  ...over,
})

describe('secondary tool panel — start arrowhead', () => {
  it('applyStyle sets the start decoration on a line/arrow', () => {
    const out = applyStyle(arrow(), { startArrowhead: 'dot' }) as ShapeElement
    expect(out.startArrowhead).toBe('dot')
  })

  it('readStyle round-trips the start arrowhead (defaults to none)', () => {
    expect(readStyle(arrow()).startArrowhead).toBe('none')
    expect(readStyle(arrow({ startArrowhead: 'bar' })).startArrowhead).toBe('bar')
  })

  it('startArrowhead does not apply to non-linear shapes', () => {
    const rect: ShapeElement = { id: 'r', type: 'shape', kind: 'rect', x: 0, y: 0, width: 40, height: 30, strokeWidth: 2 }
    const out = applyStyle(rect, { startArrowhead: 'dot' }) as ShapeElement
    expect(out.startArrowhead).toBeUndefined()
  })

  it('renders both start and end arrowheads when both are set', () => {
    const svg = renderElement(arrow({ startArrowhead: 'dot', endArrowhead: 'arrow' }))
    expect(svg).toContain('<circle') // start dot head
    expect(svg).toContain('<path') // end arrow head
  })

  it('setting only a start head still draws the default end head and drops the legacy marker', () => {
    const svg = renderElement(arrow({ startArrowhead: 'dot' }))
    expect(svg).toContain('<circle') // start dot
    expect(svg).toContain('<path') // explicit default end arrow (no longer via marker-end)
    expect(svg).not.toContain('marker-end') // legacy marker suppressed to avoid a double head
  })
})

describe('secondary tool panel — curved routing (edges: round)', () => {
  // A bare line (no arrowheads) so the only path in the SVG is the body itself.
  const poly = (edges: 'sharp' | 'round'): ShapeElement =>
    arrow({ kind: 'line', points: [[0, 0], [50, 0], [50, 50]], width: 50, height: 50, edges })

  it('a multi-point line with edges=round renders a smooth cubic-bezier path', () => {
    const svg = renderElement(poly('round'))
    expect(svg).toContain('C') // cubic bezier segment
    expect(svg).not.toMatch(/L\d/) // no straight line-to segments in the body path
  })

  it('a multi-point line with edges=sharp stays a polyline', () => {
    const svg = renderElement(poly('sharp'))
    expect(svg).toMatch(/L\d/) // straight line-to segments
  })

  it('readStyle exposes edges so the routing control can show curved vs straight', () => {
    expect(readStyle(poly('round')).edges).toBe('round')
    expect(readStyle(poly('sharp')).edges).toBe('sharp')
  })
})

describe('secondary tool panel — text vertical align (container labels)', () => {
  const container: ShapeElement = { id: 'c', type: 'shape', kind: 'rect', x: 0, y: 0, width: 200, height: 100, strokeWidth: 2 }
  const label = (va?: 'top' | 'middle' | 'bottom', bound = true): TextElement => ({
    id: 't',
    type: 'text',
    text: 'hi',
    fontSize: 20,
    x: 0,
    y: 0,
    width: 40,
    height: 24,
    measured: { width: 40, height: 24 },
    ...(bound ? { containerId: 'c' } : {}),
    ...(va ? { verticalAlign: va } : {}),
  })

  it('centeredIn places the label at top / middle / bottom of the container', () => {
    expect(centeredIn(label('middle'), container).y).toBeCloseTo(38) // (100-24)/2
    expect(centeredIn(label('top'), container).y).toBeCloseTo(6) // top + pad
    expect(centeredIn(label('bottom'), container).y).toBeCloseTo(70) // 100-24-6
    // Horizontal stays centered regardless of vertical align.
    expect(centeredIn(label('bottom'), container).x).toBeCloseTo(80) // (200-40)/2
  })

  it('verticalAlign only applies to a container-bound label, not free text', () => {
    expect((applyStyle(label('middle', true), { verticalAlign: 'top' }) as TextElement).verticalAlign).toBe('top')
    expect((applyStyle(label(undefined, false), { verticalAlign: 'top' }) as TextElement).verticalAlign).toBeUndefined()
  })

  it('the panel exposes the vertical-align control only for bound labels', () => {
    expect(elementStyleProps(label('middle', true))).toContain('verticalAlign')
    expect(elementStyleProps(label(undefined, false))).not.toContain('verticalAlign')
    expect(readStyle(label('bottom', true)).verticalAlign).toBe('bottom')
    expect(readStyle(label(undefined, false)).verticalAlign).toBeUndefined()
  })
})
