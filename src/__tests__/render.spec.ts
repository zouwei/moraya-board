// SPDX-License-Identifier: GPL-3.0-only
// Copyright (C) 2026 zouwei

import { describe, expect, it } from 'vitest'
import { escapeXml, renderElement, renderSceneToSvg } from '../render'
import { extractSceneFromSvg } from '../payload'
import { createEmptyScene } from '../scene'
import type {
  AudioElement,
  FormulaElement,
  ShapeElement,
  StrokeElement,
  TextElement,
  VideoElement,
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

  it('renders a plain image without a clip, and a rounded image clipped to a rounded rect', () => {
    const base = { id: 'im1', type: 'image', src: 'x.png', x: 0, y: 0, width: 100, height: 60 } as const
    // No radius → bare <image>, no clipPath.
    expect(renderElement(base)).not.toContain('clip-path')
    // With radius → clipped to a rounded rect carrying rx/ry.
    const rounded = renderElement({ ...base, radius: 12 })
    expect(rounded).toContain('clip-path="url(#mboard-round-im1)"')
    expect(rounded).toContain('rx="12" ry="12"')
  })

  it('clamps image corner radius to a half-edge (square → circle)', () => {
    // radius 999 on a 60×60 square clamps to 30 → a full circle.
    const svg = renderElement({ id: 'im2', type: 'image', src: 'x.png', x: 0, y: 0, width: 60, height: 60, radius: 999 })
    expect(svg).toContain('rx="30" ry="30"')
  })

  it('carries the corner radius onto a cropped image clip rect', () => {
    const svg = renderElement({
      id: 'im3', type: 'image', src: 'x.png', x: 0, y: 0, width: 80, height: 80,
      crop: { x: 0.1, y: 0.1, width: 0.8, height: 0.8 }, radius: 10,
    })
    expect(svg).toContain('clip-path="url(#mboard-crop-im3)"')
    expect(svg).toContain('rx="10" ry="10"')
  })

  it('wraps an element with a safe link in an <a>, and drops unsafe schemes', () => {
    const base = { id: 'r9', type: 'shape', kind: 'rect', x: 0, y: 0, width: 10, height: 10, strokeWidth: 2 } as const
    expect(renderElement({ ...base, link: 'https://example.com' })).toContain(
      '<a href="https://example.com" target="_blank" rel="noopener noreferrer">',
    )
    // eslint-disable-next-line no-script-url
    expect(renderElement({ ...base, link: 'javascript:alert(1)' })).not.toContain('<a ')
  })

  it('should render a video as a foreignObject <video> with a poster fallback', () => {
    const video: VideoElement = {
      id: 'v1',
      type: 'video',
      x: 0,
      y: 0,
      width: 320,
      height: 180,
      src: 'https://media.picora.me/videos/abc.mp4',
      poster: 'https://media.picora.me/videos/abc.jpg',
    }
    const svg = renderElement(video)
    expect(svg).toContain('<switch>')
    expect(svg).toContain('<foreignObject')
    expect(svg).toContain('<video')
    expect(svg).toContain('src="https://media.picora.me/videos/abc.mp4"')
    expect(svg).toContain('controls')
    // static fallback = poster <image> (the only thing that survives export)
    expect(svg).toContain('<image href="https://media.picora.me/videos/abc.jpg"')
  })

  it('should drop an unsafe video src but still render the fallback', () => {
    const svg = renderElement({
      id: 'v2',
      type: 'video',
      x: 0,
      y: 0,
      width: 100,
      height: 100,
      // eslint-disable-next-line no-script-url
      src: 'javascript:alert(1)',
    } as VideoElement)
    expect(svg).not.toContain('javascript:')
    expect(svg).toContain('<switch>') // fallback placeholder still present
  })

  it('should render audio as a foreignObject <audio> with a cover-card fallback', () => {
    const audio: AudioElement = {
      id: 'a1',
      type: 'audio',
      x: 0,
      y: 0,
      width: 280,
      height: 64,
      src: 'https://media.picora.me/audio/xyz.mp3',
      title: 'Lesson 3 <intro>',
    }
    const svg = renderElement(audio)
    expect(svg).toContain('<audio')
    expect(svg).toContain('src="https://media.picora.me/audio/xyz.mp3"')
    // title is escaped in the fallback card
    expect(svg).toContain('Lesson 3 &lt;intro&gt;')
  })

  it('should round-trip a scene containing video/audio through the payload', () => {
    const scene = createEmptyScene()
    scene.elements.push(
      { id: 'v1', type: 'video', x: 10, y: 10, width: 320, height: 180, src: 'https://media.picora.me/videos/a.m3u8', poster: 'https://media.picora.me/videos/a.jpg' },
      { id: 'a1', type: 'audio', x: 10, y: 220, width: 280, height: 64, src: 'https://media.picora.me/audio/b.mp3' },
    )
    const svg = renderSceneToSvg(scene)
    expect(extractSceneFromSvg(svg)).toEqual(scene)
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
