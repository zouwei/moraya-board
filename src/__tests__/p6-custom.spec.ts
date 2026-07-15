// SPDX-License-Identifier: GPL-3.0-only
// Copyright (C) 2026 zouwei

import { describe, expect, it } from 'vitest'
import { isBoardScene } from '../scene'
import { elementBBox } from '../geometry'
import { elementStyleProps } from '../style'
import { renderElement, renderSceneToSvg, type CustomRenderers } from '../render'
import { decodeScenePayload, encodeScenePayload } from '../payload'
import type { BoardScene, CustomElement } from '../types'

const custom = (over: Partial<CustomElement> = {}): CustomElement => ({
  id: 'c',
  type: 'custom',
  x: 10,
  y: 20,
  width: 60,
  height: 60,
  kind: 'poem.tianzige.cell',
  data: { char: '春', pinyin: 'chūn', strokeOrder: [1, 2, 3] },
  ...over,
})

const sceneOf = (els: BoardScene['elements']): BoardScene => ({
  type: 'moraya-board',
  version: 1,
  elements: els,
  appState: { width: 1600, height: 900 },
})

describe('custom element', () => {
  it('derives its bbox from width/height', () => {
    expect(elementBBox(custom({ x: 5, y: 8, width: 40, height: 44 }))).toEqual({
      x: 5,
      y: 8,
      width: 40,
      height: 44,
    })
  })

  it('exposes only generic opacity styling', () => {
    expect(elementStyleProps(custom())).toEqual(['opacity'])
  })

  it('renders a neutral placeholder labeled with its kind when no host renderer', () => {
    const svg = renderElement(custom())
    expect(svg).toContain('mboard-custom')
    expect(svg).toContain('data-kind="poem.tianzige.cell"')
    expect(svg).toContain('stroke-dasharray') // dashed placeholder box
  })

  it('escapes the kind in the placeholder to keep the SVG safe', () => {
    const svg = renderElement(custom({ kind: 'x"><script>' }))
    expect(svg).not.toContain('<script>')
    expect(svg).toContain('&lt;script&gt;')
  })

  it('defers to a host renderer registered for its kind', () => {
    const renderers: CustomRenderers = {
      'poem.tianzige.cell': (el) => `<g class="host">${(el.data as { char: string }).char}</g>`,
    }
    const svg = renderSceneToSvg(sceneOf([custom()]), { customRenderers: renderers, embedScene: false })
    expect(svg).toContain('<g class="host">春</g>')
    expect(svg).not.toContain('stroke-dasharray') // placeholder not used
  })

  it('falls back to the placeholder for a kind without a registered renderer', () => {
    const renderers: CustomRenderers = { 'poem.other': () => '<g/>' }
    const svg = renderSceneToSvg(sceneOf([custom()]), { customRenderers: renderers, embedScene: false })
    expect(svg).toContain('data-kind="poem.tianzige.cell"')
  })

  it('round-trips opaque data losslessly through the .mboard.svg payload', () => {
    const scene = sceneOf([custom({ data: { nested: [1, 'a', { b: true }], n: 3.5 } })])
    const decoded = decodeScenePayload(encodeScenePayload(scene))
    expect(decoded.elements[0]).toEqual(scene.elements[0])
  })

  it('validates a scene containing a custom node', () => {
    expect(isBoardScene(sceneOf([custom()]))).toBe(true)
  })

  it('rejects a custom node missing its string kind', () => {
    const bad = { id: 'c', type: 'custom', x: 0, y: 0, width: 10, height: 10, data: null }
    expect(isBoardScene(sceneOf([bad as unknown as CustomElement]))).toBe(false)
  })

  it('paints custom overlays on top of ink', () => {
    const scene = sceneOf([
      custom(),
      { id: 's', type: 'stroke', x: 0, y: 0, size: 4, points: [[0, 0, 0.5]] },
    ])
    const svg = renderSceneToSvg(scene, { embedScene: false })
    expect(svg.indexOf('mboard-strokes')).toBeLessThan(svg.indexOf('mboard-custom'))
  })
})
