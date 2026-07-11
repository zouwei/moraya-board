// SPDX-License-Identifier: GPL-3.0-only
// Copyright (C) 2026 zouwei

import { describe, expect, it } from 'vitest'
import { elementsFromMarkdown, formulasFromMarkdown } from '../markdown'
import { extractMarkdown } from '../scene'
import { createEmptyScene } from '../scene'
import type { FormulaElement } from '../types'

describe('elementsFromMarkdown', () => {
  it('should turn a display math block into a display formula', () => {
    const els = elementsFromMarkdown('$$\n\\ce{2H2 + O2 -> 2H2O}\n$$')
    expect(els).toHaveLength(1)
    const f = els[0] as FormulaElement
    expect(f.type).toBe('formula')
    expect(f.display).toBe(true)
    expect(f.latex).toBe('\\ce{2H2 + O2 -> 2H2O}')
  })

  it('should turn a standalone inline formula into an inline formula', () => {
    const f = elementsFromMarkdown('$E = mc^2$')[0] as FormulaElement
    expect(f.type).toBe('formula')
    expect(f.display).toBe(false)
    expect(f.latex).toBe('E = mc^2')
  })

  it('should treat prose as a text element', () => {
    const els = elementsFromMarkdown('Balancing the equation:')
    expect(els[0]!.type).toBe('text')
  })

  it('should stack blocks vertically with increasing y', () => {
    const els = elementsFromMarkdown('First line\n\n$$x$$\n\nLast line')
    expect(els).toHaveLength(3)
    expect(els[0]!.y).toBeLessThan(els[1]!.y)
    expect(els[1]!.y).toBeLessThan(els[2]!.y)
  })

  it('should not misread a paragraph containing a mid-text $ as a formula', () => {
    const els = elementsFromMarkdown('costs $5 and $10')
    expect(els[0]!.type).toBe('text')
  })

  it('should round-trip with extractMarkdown', () => {
    const md = 'Balancing the equation:\n\n$$\n\\ce{2H2 + O2 -> 2H2O}\n$$\n\n$E = mc^2$'
    const scene = createEmptyScene()
    scene.elements.push(...elementsFromMarkdown(md))
    expect(extractMarkdown(scene)).toBe(md)
  })
})

describe('formulasFromMarkdown', () => {
  it('should return only formula elements', () => {
    const md = 'text\n\n$$a$$\n\nmore text\n\n$b$'
    const formulas = formulasFromMarkdown(md)
    expect(formulas).toHaveLength(2)
    expect(formulas.every((f) => f.type === 'formula')).toBe(true)
  })
})
