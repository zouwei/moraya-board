// SPDX-License-Identifier: GPL-3.0-only
// Copyright (C) 2026 zouwei

import { describe, expect, it } from 'vitest'
import {
  centeredIn,
  isContainerTarget,
  labelOf,
  pruneContainerLabels,
  updateContainerLabels,
} from '../container'
import type { BoardScene, ShapeElement, TextElement } from '../types'

const rect = (id: string, x: number, y: number, w = 100, h = 60): ShapeElement => ({
  id, type: 'shape', kind: 'rect', x, y, width: w, height: h, strokeWidth: 2,
})
const label = (id: string, containerId: string | undefined, x = 0, y = 0): TextElement => ({
  id, type: 'text', x, y, width: 40, height: 20, text: 'hi', fontSize: 16,
  measured: { width: 40, height: 20 },
  ...(containerId ? { containerId } : {}),
})
const sceneOf = (els: BoardScene['elements']): BoardScene => ({
  type: 'moraya-board', version: 1, elements: els, appState: { width: 1600, height: 900 },
})

describe('container text', () => {
  it('centers a label inside its container using measured size', () => {
    const box = rect('box', 0, 0, 100, 60) // center (50,30)
    const pos = centeredIn(label('t', 'box'), box)
    expect(pos).toEqual({ x: 30, y: 20 }) // 50-20, 30-10
  })

  it('follows the container when it moves', () => {
    const scene = sceneOf([rect('box', 200, 100), label('t', 'box', 30, 20)])
    const { before, after } = updateContainerLabels(scene, ['box'])
    expect(before).toHaveLength(1)
    expect(after[0]).toMatchObject({ id: 't', x: 200 + 50 - 20, y: 100 + 30 - 10 })
  })

  it('skips labels whose container did not move', () => {
    const scene = sceneOf([rect('box', 0, 0), label('t', 'box', 30, 20)])
    expect(updateContainerLabels(scene, ['other']).after).toHaveLength(0)
  })

  it('skips a label dragged directly (in movedIds)', () => {
    const scene = sceneOf([rect('box', 0, 0), label('t', 'box', 30, 20)])
    expect(updateContainerLabels(scene, ['box', 't']).after).toHaveLength(0)
  })

  it('prunes labels when the container is deleted', () => {
    const scene = sceneOf([rect('box', 0, 0), label('t', 'box'), label('free', undefined)])
    const orphans = pruneContainerLabels(scene, ['box'])
    expect(orphans.map((o) => o.id)).toEqual(['t'])
  })

  it('finds the label bound to a container', () => {
    const scene = sceneOf([rect('box', 0, 0), label('t', 'box')])
    expect(labelOf(scene, 'box')?.id).toBe('t')
    expect(labelOf(scene, 'nope')).toBeUndefined()
  })

  it('treats a free text (no containerId) as independent — backward compatible', () => {
    const scene = sceneOf([rect('box', 0, 0), label('free', undefined, 5, 5)])
    expect(updateContainerLabels(scene, ['box']).after).toHaveLength(0)
    expect(pruneContainerLabels(scene, ['box'])).toHaveLength(0)
  })

  it('classifies container targets (shapes/image/formula, not lines)', () => {
    expect(isContainerTarget(rect('r', 0, 0))).toBe(true)
    expect(isContainerTarget({ id: 'l', type: 'shape', kind: 'line', x: 0, y: 0, width: 10, height: 0, strokeWidth: 2 })).toBe(false)
  })
})
