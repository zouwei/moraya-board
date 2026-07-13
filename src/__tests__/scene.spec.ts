// SPDX-License-Identifier: GPL-3.0-only
// Copyright (C) 2026 zouwei

import { describe, expect, it } from 'vitest'
import { createEmptyScene, extractMarkdown, isBoardScene } from '../scene'
import { SCENE_VERSION } from '../types'
import type { BoardScene } from '../types'

describe('isBoardScene', () => {
  it('should accept an empty scene', () => {
    expect(isBoardScene(createEmptyScene())).toBe(true)
  })

  it('should reject a scene with a higher version', () => {
    const scene = { ...createEmptyScene(), version: SCENE_VERSION + 1 }
    expect(isBoardScene(scene)).toBe(false)
  })

  it('should reject a scene with an unknown element type', () => {
    const scene = createEmptyScene() as BoardScene
    scene.elements.push({ id: 'x', type: 'wormhole', x: 0, y: 0 } as never)
    expect(isBoardScene(scene)).toBe(false)
  })

  it('should reject non-object input', () => {
    expect(isBoardScene('nope')).toBe(false)
  })

  it('should accept a scene with video and audio elements (v0.8.0)', () => {
    const scene = createEmptyScene() as BoardScene
    scene.elements.push(
      {
        id: 'v1',
        type: 'video',
        x: 0,
        y: 0,
        width: 320,
        height: 180,
        src: 'https://media.picora.me/videos/abc.mp4',
        poster: 'https://media.picora.me/videos/abc.jpg',
      },
      {
        id: 'a1',
        type: 'audio',
        x: 0,
        y: 200,
        width: 280,
        height: 64,
        src: 'https://media.picora.me/audio/xyz.mp3',
      },
    )
    expect(isBoardScene(scene)).toBe(true)
    // version stays 1: media is additive, non-media boards remain cross-compatible.
    expect(scene.version).toBe(SCENE_VERSION)
  })
})

describe('extractMarkdown', () => {
  it('should emit formulas and text in reading order and skip strokes', () => {
    const scene = createEmptyScene()
    scene.elements.push(
      {
        id: 't1',
        type: 'text',
        x: 0,
        y: 200,
        text: 'Balancing the equation:',
        fontSize: 18,
      },
      {
        id: 'f1',
        type: 'formula',
        x: 0,
        y: 300,
        latex: '\\ce{2H2 + O2 -> 2H2O}',
        display: true,
        fontSize: 24,
      },
      {
        id: 's1',
        type: 'stroke',
        x: 0,
        y: 100,
        points: [[0, 0, 0.5]],
        size: 2,
      },
    )
    expect(extractMarkdown(scene)).toBe(
      'Balancing the equation:\n\n$$\n\\ce{2H2 + O2 -> 2H2O}\n$$',
    )
  })

  it('should emit inline math for non-display formulas', () => {
    const scene = createEmptyScene()
    scene.elements.push({
      id: 'f1',
      type: 'formula',
      x: 0,
      y: 0,
      latex: 'E = mc^2',
      display: false,
      fontSize: 18,
    })
    expect(extractMarkdown(scene)).toBe('$E = mc^2$')
  })
})
