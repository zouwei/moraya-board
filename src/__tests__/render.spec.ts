// SPDX-License-Identifier: GPL-3.0-only
// Copyright (C) 2026 zouwei

import { describe, expect, it } from 'vitest'
import { escapeXml, renderElement, renderSceneToSvg } from '../render'
import { extractSceneFromSvg } from '../payload'
import { createEmptyScene } from '../scene'
import type {
  FormulaElement,
  ShapeElement,
  StrokeElement,
  TextElement,
} from '../types'

describe('escapeXml', () => {
  it('should escape the five XML metacharacters', () => {
    expect(escapeXml(`<a href="x" foo='b' & c>`)).toBe(
      '&lt;a href=&quot;x&quot; foo=&apos;b&apos; &amp; c&gt;',
    )
  })
})

describe('renderElement', () => {
  it('should render a stroke as a filled path', () => {
    const stroke: StrokeElement = {
      id: 's1',
      type: 'stroke',
      x: 5,
      y: 5,
      points: [
        [0, 0, 0.5],
        [10, 10, 0.5],
      ],
      size: 4,
    }
    const svg = renderElement(stroke)
    expect(svg).toContain('<path')
    expect(svg).toContain('fill=')
    expect(svg).toContain('translate(5 5)')
  })

  it('should render an arrow shape with the marker reference', () => {
    const arrow: ShapeElement = {
      id: 'a1',
      type: 'shape',
      kind: 'arrow',
      x: 0,
      y: 0,
      width: 100,
      height: 0,
      strokeWidth: 2,
    }
    expect(renderElement(arrow)).toContain('marker-end="url(#mboard-arrow)"')
  })

  it('should escape text content', () => {
    const text: TextElement = {
      id: 't1',
      type: 'text',
      x: 0,
      y: 0,
      text: 'a < b & c',
      fontSize: 16,
    }
    const svg = renderElement(text)
    expect(svg).toContain('&lt; b &amp; c')
    expect(svg).not.toContain('a < b')
  })

  it('should render a formula with a foreignObject and a LaTeX-source fallback', () => {
    const formula: FormulaElement = {
      id: 'f1',
      type: 'formula',
      x: 0,
      y: 0,
      latex: '\\ce{2H2 + O2 -> 2H2O}',
      display: true,
      fontSize: 24,
    }
    const svg = renderElement(formula)
    expect(svg).toContain('<foreignObject')
    expect(svg).toContain('katex')
    expect(svg).toContain('<switch>')
    // fallback carries the escaped LaTeX source
    expect(svg).toContain('\\ce')
  })

  it('should apply fontFamily and text-anchor for aligned text', () => {
    const svg = renderElement({
      id: 't3',
      type: 'text',
      x: 0,
      y: 0,
      text: 'hi',
      fontSize: 20,
      fontFamily: 'Georgia, serif',
      textAlign: 'center',
      measured: { width: 40, height: 26 },
    })
    expect(svg).toContain('font-family="Georgia, serif"')
    expect(svg).toContain('text-anchor="middle"')
  })

  it('wraps an element with a safe link in an <a>, and drops unsafe schemes', () => {
    const base = { id: 'r9', type: 'shape', kind: 'rect', x: 0, y: 0, width: 10, height: 10, strokeWidth: 2 } as const
    expect(renderElement({ ...base, link: 'https://example.com' })).toContain(
      '<a href="https://example.com" target="_blank" rel="noopener noreferrer">',
    )
    // eslint-disable-next-line no-script-url
    expect(renderElement({ ...base, link: 'javascript:alert(1)' })).not.toContain('<a ')
  })

  it('should apply the formula color to the KaTeX wrapper and fallback', () => {
    const formula: FormulaElement = {
      id: 'f2',
      type: 'formula',
      x: 0,
      y: 0,
      latex: 'x^2',
      display: false,
      fontSize: 20,
      color: '#e5484d',
    }
    const svg = renderElement(formula)
    expect(svg).toContain('color:#e5484d') // KaTeX inherits it
    expect(svg).toContain('fill="#e5484d"') // <text> fallback
  })
})

describe('renderSceneToSvg', () => {
  it('should embed a recoverable scene by default', () => {
    const scene = createEmptyScene()
    scene.elements.push({
      id: 'f1',
      type: 'formula',
      x: 10,
      y: 10,
      latex: 'E=mc^2',
      display: false,
      fontSize: 20,
    })
    const svg = renderSceneToSvg(scene)
    expect(svg).toContain('viewBox="0 0 1600 900"')
    expect(extractSceneFromSvg(svg)).toEqual(scene)
  })

  it('should omit the scene payload when embedScene is false', () => {
    const svg = renderSceneToSvg(createEmptyScene(), { embedScene: false })
    expect(extractSceneFromSvg(svg)).toBeNull()
  })

  it('should paint strokes before formulas (layer order)', () => {
    const scene = createEmptyScene()
    scene.elements.push(
      {
        id: 'f1',
        type: 'formula',
        x: 0,
        y: 0,
        latex: 'x',
        display: false,
        fontSize: 20,
      },
      { id: 's1', type: 'stroke', x: 0, y: 0, points: [[0, 0, 0.5]], size: 3 },
    )
    const svg = renderSceneToSvg(scene, { embedScene: false })
    expect(svg.indexOf('mboard-strokes')).toBeLessThan(
      svg.indexOf('mboard-formulas'),
    )
  })
})
