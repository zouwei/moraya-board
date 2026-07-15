// SPDX-License-Identifier: GPL-3.0-only
// Copyright (C) 2026 zouwei

import { describe, expect, it } from 'vitest'
import { renderElement } from '../render'
import type { ImageElement } from '../types'

const img = (over: Partial<ImageElement> = {}): ImageElement => ({
  id: 'i', type: 'image', src: 'data:image/png;base64,AAAA', x: 0, y: 0, width: 100, height: 100, ...over,
})

describe('image crop', () => {
  it('renders a plain <image> when uncropped (backward compatible)', () => {
    const svg = renderElement(img())
    expect(svg).toContain('<image')
    expect(svg).not.toContain('clip-path')
    expect(svg).not.toContain('clipPath')
  })

  it('clips and scales the source for a centered half crop', () => {
    // crop the middle 50% → full image is 2× the box, offset by -25% of full.
    const svg = renderElement(img({ crop: { x: 0.25, y: 0.25, width: 0.5, height: 0.5 } }))
    expect(svg).toContain('clipPath id="mboard-crop-i"')
    expect(svg).toContain('clip-path="url(#mboard-crop-i)"')
    expect(svg).toContain('width="200"') // fullW = 100 / 0.5
    expect(svg).toContain('x="-50"') // imgX = 0 - 0.25*200
    expect(svg).toContain('preserveAspectRatio="none"')
    // The clip rect stays the element box.
    expect(svg).toContain('<rect x="0" y="0" width="100" height="100"/>')
  })

  it('ignores a degenerate (zero-size) crop', () => {
    const svg = renderElement(img({ crop: { x: 0, y: 0, width: 0, height: 0 } }))
    expect(svg).not.toContain('clip-path')
  })
})
