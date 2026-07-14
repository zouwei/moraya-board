// SPDX-License-Identifier: GPL-3.0-only
// Copyright (C) 2026 zouwei

import { describe, expect, it } from 'vitest'
import { renderElement } from '../render'
import type { ShapeElement } from '../types'

const rect = (over: Partial<ShapeElement> = {}): ShapeElement => ({
  id: 'r', type: 'shape', kind: 'rect', x: 10, y: 20, width: 100, height: 60, strokeWidth: 2, ...over,
})

describe('flip transform', () => {
  it('adds a horizontal mirror around the bbox center', () => {
    // center = (60, 50)
    const svg = renderElement(rect({ flipX: true }))
    expect(svg).toContain('scale(-1 1)')
    expect(svg).toContain('translate(60 50)')
    expect(svg).toContain('translate(-60 -50)')
  })

  it('adds a vertical mirror', () => {
    expect(renderElement(rect({ flipY: true }))).toContain('scale(1 -1)')
  })

  it('composes flip after rotation', () => {
    const svg = renderElement(rect({ rotation: Math.PI / 2, flipX: true }))
    const t = svg.match(/transform="([^"]+)"/)?.[1] ?? ''
    expect(t.indexOf('rotate(')).toBeGreaterThanOrEqual(0)
    expect(t.indexOf('rotate(')).toBeLessThan(t.indexOf('scale('))
  })

  it('emits no transform when neither flipped nor rotated (backward compatible)', () => {
    expect(renderElement(rect())).not.toContain('transform=')
  })

  it('a locked flag does not affect rendering', () => {
    expect(renderElement(rect({ locked: true }))).toBe(renderElement(rect()))
  })
})
