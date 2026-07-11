// SPDX-License-Identifier: GPL-3.0-only
// Copyright (C) 2026 zouwei

import { describe, expect, it } from 'vitest'
import { createEmptyScene } from '../scene'
import {
  decodeScenePayload,
  encodeScenePayload,
  extractSceneFromSvg,
  sceneMetadataBlock,
} from '../payload'
import type { BoardScene, FormulaElement, StrokeElement } from '../types'

function sampleScene(): BoardScene {
  const scene = createEmptyScene()
  const formula: FormulaElement = {
    id: 'f1',
    type: 'formula',
    x: 100,
    y: 80,
    latex: '\\ce{2H2 + O2 -> 2H2O}',
    display: true,
    fontSize: 24,
  }
  const stroke: StrokeElement = {
    id: 's1',
    type: 'stroke',
    x: 0,
    y: 0,
    points: [
      [0, 0, 0.5],
      [10, 4, 0.6],
      [20, 12, 0.4],
    ],
    size: 3,
  }
  scene.elements.push(formula, stroke)
  return scene
}

describe('scene payload codec', () => {
  it('should roundtrip a scene through encode/decode losslessly', () => {
    const scene = sampleScene()
    expect(decodeScenePayload(encodeScenePayload(scene))).toEqual(scene)
  })

  it('should reject a payload whose JSON is not a board scene', () => {
    const bogus = encodeScenePayload(sampleScene()).slice(0, 8)
    expect(() => decodeScenePayload(bogus)).toThrow()
  })

  it('should extract the scene back out of an svg containing the metadata block', () => {
    const scene = sampleScene()
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1600 900">\n${sceneMetadataBlock(scene)}\n<g/>\n</svg>`
    expect(extractSceneFromSvg(svg)).toEqual(scene)
  })

  it('should return null when the metadata block was stripped', () => {
    expect(extractSceneFromSvg('<svg xmlns="http://www.w3.org/2000/svg"/>')).toBeNull()
  })

  it('should return null when the payload is corrupted', () => {
    const svg = `<svg>${sceneMetadataBlock(sampleScene())}</svg>`.replace(
      /payload-start:.{10}/,
      'payload-start:!!!!!!!!!!',
    )
    expect(extractSceneFromSvg(svg)).toBeNull()
  })
})
