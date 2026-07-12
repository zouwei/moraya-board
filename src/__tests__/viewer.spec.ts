// SPDX-License-Identifier: GPL-3.0-only
// Copyright (C) 2026 zouwei

import { describe, expect, it } from 'vitest'
import * as viewer from '../viewer'
import { createEmptyScene, renderSceneToSvg, extractSceneFromSvg } from '../viewer'
import type { FormulaElement } from '../viewer'

describe('viewer read-only barrel', () => {
  it('should expose the read-only surface', () => {
    for (const name of [
      'extractSceneFromSvg',
      'decodeScenePayload',
      'renderElement',
      'renderSceneToSvg',
      'renderFormulaHtml',
      'isBoardScene',
      'extractMarkdown',
      'elementBBox',
      'createEmptyScene',
    ]) {
      expect(typeof (viewer as Record<string, unknown>)[name]).toBe('function')
    }
  })

  it('should NOT re-export any editing API', () => {
    const v = viewer as Record<string, unknown>
    // Editing state / ops / mutations must not leak into the viewer surface.
    for (const name of [
      'BoardStore',
      'applyOp',
      'inverseOp',
      'applyStyle',
      'reorder',
      'bringToFront',
      'sendToBack',
      'elementsFromMarkdown',
      'encodeScenePayload',
      'sceneMetadataBlock',
    ]) {
      expect(v[name]).toBeUndefined()
    }
  })

  it('should render a scene read-only (parse → render round-trips)', () => {
    const scene = createEmptyScene()
    const f: FormulaElement = {
      id: 'f1',
      type: 'formula',
      x: 10,
      y: 10,
      latex: '\\ce{2H2 + O2 -> 2H2O}',
      display: true,
      fontSize: 24,
    }
    scene.elements.push(f)
    const svg = renderSceneToSvg(scene) // default embeds the scene
    expect(svg).toContain('katex')
    // A viewer can recover the scene from the produced .mboard.svg.
    expect(extractSceneFromSvg(svg)).toEqual(scene)
  })
})
