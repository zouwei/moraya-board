// SPDX-License-Identifier: GPL-3.0-only
// Copyright (C) 2026 zouwei

import { describe, expect, it } from 'vitest'
import { boardrawToSvg, parseBoardraw, serializeBoardraw } from '../boardraw'
import { createEmptyScene } from '../scene'
import { renderSceneToSvg } from '../render'
import type { BoardScene } from '../types'

const sceneWith = (): BoardScene => {
  const s = createEmptyScene()
  s.elements.push({ id: 'a', type: 'stroke', x: 0, y: 0, points: [[0, 0, 0.5], [10, 10, 0.5]], size: 4 })
  return s
}

describe('serializeBoardraw / parseBoardraw', () => {
  it('roundtrips a scene through pretty JSON', () => {
    const scene = sceneWith()
    const text = serializeBoardraw(scene)
    expect(text).toContain('\n') // pretty-printed
    expect(parseBoardraw(text)).toEqual(scene)
  })

  it('rejects non-board JSON', () => {
    expect(parseBoardraw('{"hello":1}')).toBeNull()
    expect(parseBoardraw('not json at all')).toBeNull()
  })

  it('still parses a legacy self-contained SVG (.mboard.svg)', () => {
    const svg = renderSceneToSvg(sceneWith()) // embeds the scene payload
    const scene = parseBoardraw(svg)
    expect(scene).not.toBeNull()
    expect(scene?.elements[0]?.id).toBe('a')
  })
})

describe('boardrawToSvg', () => {
  it('renders a .boardraw JSON file to an SVG string', () => {
    const svg = boardrawToSvg(serializeBoardraw(sceneWith()))
    expect(svg).toContain('<svg')
    expect(svg).toContain('<path') // the stroke
  })
  it('returns null for invalid input', () => {
    expect(boardrawToSvg('garbage')).toBeNull()
  })
})
