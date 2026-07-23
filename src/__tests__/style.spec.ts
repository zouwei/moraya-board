// SPDX-License-Identifier: GPL-3.0-only
// Copyright (C) 2026 zouwei

import { describe, expect, it } from 'vitest'
import {
  DEFAULT_TOOL_STYLE,
  NO_FILL,
  STROKE_WIDTHS,
  applyStyle,
  bringToFront,
  elementStyleProps,
  readStyle,
  readStyleCommon,
  reorder,
  sendToBack,
  toolStyleProps,
} from '../style'
import type {
  BoardScene,
  ShapeElement,
  StrokeElement,
  TextElement,
} from '../types'

const stroke = (over: Partial<StrokeElement> = {}): StrokeElement => ({
  id: 's1',
  type: 'stroke',
  x: 0,
  y: 0,
  points: [[0, 0, 0.5]],
  size: 4,
  ...over,
})
const shape = (over: Partial<ShapeElement> = {}): ShapeElement => ({
  id: 'r1',
  type: 'shape',
  kind: 'rect',
  x: 0,
  y: 0,
  width: 10,
  height: 10,
  strokeWidth: 2,
  ...over,
})
const text = (over: Partial<TextElement> = {}): TextElement => ({
  id: 't1',
  type: 'text',
  x: 0,
  y: 0,
  text: 'hi',
  fontSize: 20,
  ...over,
})

describe('toolStyleProps', () => {
  it('gives the pen color/width/pressure/opacity but not fill', () => {
    expect(toolStyleProps('pen')).toEqual(['color', 'strokeWidth', 'pressure', 'opacity'])
  })
  it('gives closed shapes a background fill control', () => {
    expect(toolStyleProps('rect')).toContain('fill')
    expect(toolStyleProps('ellipse')).toContain('fill')
  })
  it('omits fill for line/arrow', () => {
    expect(toolStyleProps('line')).not.toContain('fill')
    expect(toolStyleProps('arrow')).not.toContain('fill')
  })
  it('offers arrowheads for arrow but NOT for line', () => {
    expect(toolStyleProps('arrow')).toContain('arrowhead')
    expect(toolStyleProps('line')).not.toContain('arrowhead')
  })
  it('offers the polyline↔curve (edges) toggle to both line and arrow', () => {
    expect(toolStyleProps('line')).toContain('edges')
    expect(toolStyleProps('arrow')).toContain('edges')
  })
  it('returns nothing for non-drawing tools', () => {
    expect(toolStyleProps('select')).toEqual([])
    expect(toolStyleProps('eraser')).toEqual([])
  })
})

describe('elementStyleProps', () => {
  it('never offers pressure on an existing element', () => {
    expect(elementStyleProps(stroke())).not.toContain('pressure')
  })
  it('offers fill only on rect/ellipse shapes', () => {
    expect(elementStyleProps(shape({ kind: 'rect' }))).toContain('fill')
    expect(elementStyleProps(shape({ kind: 'line' }))).not.toContain('fill')
  })
  it('offers arrowheads when editing an arrow but not a line', () => {
    expect(elementStyleProps(shape({ kind: 'arrow' }))).toContain('arrowhead')
    expect(elementStyleProps(shape({ kind: 'line' }))).not.toContain('arrowhead')
    // both still get the polyline↔curve toggle
    expect(elementStyleProps(shape({ kind: 'line' }))).toContain('edges')
    expect(elementStyleProps(shape({ kind: 'arrow' }))).toContain('edges')
  })
})

describe('applyStyle', () => {
  it('maps the logical width bucket to stroke.size', () => {
    const out = applyStyle(stroke(), { strokeWidth: 'bold' }) as StrokeElement
    expect(out.size).toBe(STROKE_WIDTHS.bold.stroke)
  })
  it('maps the logical width bucket to shape.strokeWidth', () => {
    const out = applyStyle(shape(), { strokeWidth: 'thin' }) as ShapeElement
    expect(out.strokeWidth).toBe(STROKE_WIDTHS.thin.shape)
  })
  it('sets color and opacity on any element', () => {
    const out = applyStyle(text(), { color: '#f00', opacity: 0.5 })
    expect(out.color).toBe('#f00')
    expect(out.opacity).toBe(0.5)
  })
  it('applies fill only to shapes and drops NO_FILL to undefined', () => {
    expect((applyStyle(shape(), { fill: '#0f0' }) as ShapeElement).fill).toBe('#0f0')
    expect((applyStyle(shape({ fill: '#0f0' }), { fill: NO_FILL }) as ShapeElement).fill).toBeUndefined()
    // stroke ignores fill
    expect('fill' in applyStyle(stroke(), { fill: '#0f0' })).toBe(false)
  })
  it('does not mutate the input', () => {
    const el = stroke()
    applyStyle(el, { color: '#123' })
    expect(el.color).toBeUndefined()
  })
  it('applies an arrowhead to an arrow but never to a line', () => {
    // A line must stay headless even under the default `arrowhead: 'arrow'`.
    expect((applyStyle(shape({ kind: 'line' }), { arrowhead: 'arrow' }) as ShapeElement).endArrowhead).toBeUndefined()
    expect((applyStyle(shape({ kind: 'arrow' }), { arrowhead: 'arrow' }) as ShapeElement).endArrowhead).toBe('arrow')
  })
})

describe('readStyle', () => {
  it('reverses stroke.size to the nearest bucket', () => {
    expect(readStyle(stroke({ size: STROKE_WIDTHS.bold.stroke })).strokeWidth).toBe('bold')
    expect(readStyle(stroke({ size: STROKE_WIDTHS.medium.stroke })).strokeWidth).toBe('medium')
  })
  it('reports NO_FILL for a shape without fill', () => {
    expect(readStyle(shape()).fill).toBe(NO_FILL)
  })
  it('defaults opacity to 1 when absent', () => {
    expect(readStyle(text()).opacity).toBe(1)
  })
})

describe('readStyleCommon', () => {
  it('keeps only fields all elements agree on', () => {
    const a = stroke({ id: 'a', color: '#111', size: STROKE_WIDTHS.thin.stroke })
    const b = stroke({ id: 'b', color: '#111', size: STROKE_WIDTHS.bold.stroke })
    const common = readStyleCommon([a, b])
    expect(common.color).toBe('#111')
    expect(common.strokeWidth).toBeUndefined() // differ → omitted
  })
})

const sceneOf = (els: BoardScene['elements']): BoardScene => ({
  type: 'moraya-board',
  version: 1,
  elements: els,
  appState: { width: 1600, height: 900 },
})

describe('reorder', () => {
  it('bringToFront gives the selected the highest z', () => {
    const a = stroke({ id: 'a', z: 0 })
    const b = stroke({ id: 'b', z: 1 })
    const c = stroke({ id: 'c', z: 2 })
    const { after } = bringToFront(sceneOf([a, b, c]), ['a'])
    const za = after.find((e) => e.id === 'a')!.z!
    expect(za).toBeGreaterThan(2 - 1) // ends up last in order → z 2
  })
  it('sendToBack gives the selected the lowest z', () => {
    const a = stroke({ id: 'a', z: 0 })
    const b = stroke({ id: 'b', z: 1 })
    const c = stroke({ id: 'c', z: 2 })
    const { after } = sendToBack(sceneOf([a, b, c]), ['c'])
    expect(after.find((e) => e.id === 'c')!.z).toBe(0)
  })
  it('bringForward moves one step and swaps with the neighbor', () => {
    const a = stroke({ id: 'a', z: 0 })
    const b = stroke({ id: 'b', z: 1 })
    const c = stroke({ id: 'c', z: 2 })
    const { after } = reorder(sceneOf([a, b, c]), ['a'], 'forward')
    const map = new Map(after.map((e) => [e.id, e.z]))
    expect(map.get('a')).toBe(1)
    expect(map.get('b')).toBe(0)
  })
  it('returns only changed elements and does not mutate', () => {
    const a = stroke({ id: 'a', z: 0 })
    const b = stroke({ id: 'b', z: 1 })
    const { before, after } = bringToFront(sceneOf([a, b]), ['b'])
    // b is already on top → nothing changes
    expect(before).toHaveLength(0)
    expect(after).toHaveLength(0)
  })
})

describe('text font / align style', () => {
  it('exposes font controls for the text tool and text elements', () => {
    expect(toolStyleProps('text')).toEqual(['color', 'fontFamily', 'fontSize', 'textAlign', 'opacity'])
    expect(elementStyleProps(text())).toContain('fontFamily')
    expect(elementStyleProps(text())).toContain('textAlign')
  })
  it('applies fontFamily/fontSize/textAlign to text only', () => {
    const out = applyStyle(text(), { fontFamily: 'serif', fontSize: 32, textAlign: 'center' })
    expect(out).toMatchObject({ fontFamily: 'serif', fontSize: 32, textAlign: 'center' })
    // fontFamily/textAlign don't leak onto a stroke; fontSize is text/formula only
    const st = applyStyle(stroke(), { fontFamily: 'serif', textAlign: 'center', fontSize: 40 })
    expect('fontFamily' in st).toBe(false)
    expect('textAlign' in st).toBe(false)
    expect('fontSize' in st).toBe(false)
  })
  it('reads font fields back from a text element', () => {
    const s = readStyle(text({ fontSize: 32, fontFamily: 'serif', textAlign: 'right' }))
    expect(s).toMatchObject({ fontSize: 32, fontFamily: 'serif', textAlign: 'right' })
  })
})

describe('DEFAULT_TOOL_STYLE', () => {
  it('starts opaque, medium, no fill, pressure on', () => {
    expect(DEFAULT_TOOL_STYLE).toMatchObject({
      opacity: 1,
      strokeWidth: 'medium',
      fill: NO_FILL,
      pressure: true,
    })
  })
})
