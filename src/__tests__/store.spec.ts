// SPDX-License-Identifier: GPL-3.0-only
// Copyright (C) 2026 zouwei

import { describe, expect, it, vi } from 'vitest'
import { BoardStore } from '../store'
import type { ShapeElement } from '../types'

function shape(id: string, x = 0): ShapeElement {
  return { id, type: 'shape', kind: 'rect', x, y: 0, width: 10, height: 10, strokeWidth: 1 }
}

describe('BoardStore add/undo/redo', () => {
  it('should add elements and expose an immutable snapshot', () => {
    const store = new BoardStore()
    const before = store.getScene()
    store.apply({ kind: 'add', elements: [shape('a')] })
    expect(store.getScene().elements).toHaveLength(1)
    expect(before.elements).toHaveLength(0) // original snapshot untouched
  })

  it('should undo and redo an add', () => {
    const store = new BoardStore()
    store.apply({ kind: 'add', elements: [shape('a')] })
    expect(store.canUndo()).toBe(true)
    store.undo()
    expect(store.getScene().elements).toHaveLength(0)
    expect(store.canRedo()).toBe(true)
    store.redo()
    expect(store.getScene().elements).toHaveLength(1)
  })

  it('should invert a remove into a restore', () => {
    const store = new BoardStore()
    const el = shape('a')
    store.apply({ kind: 'add', elements: [el] })
    store.apply({ kind: 'remove', elements: [el] })
    expect(store.getScene().elements).toHaveLength(0)
    store.undo()
    expect(store.getScene().elements).toEqual([el])
  })

  it('should clear the redo stack on a fresh apply', () => {
    const store = new BoardStore()
    store.apply({ kind: 'add', elements: [shape('a')] })
    store.undo()
    expect(store.canRedo()).toBe(true)
    store.apply({ kind: 'add', elements: [shape('b')] })
    expect(store.canRedo()).toBe(false)
  })
})

describe('BoardStore mergeKey coalescing', () => {
  it('should collapse a drag into one undo step', () => {
    const store = new BoardStore()
    const a = shape('a', 0)
    store.apply({ kind: 'add', elements: [a] })
    // Simulate a drag: three position updates sharing a mergeKey.
    for (const x of [5, 10, 20]) {
      const before = store.getScene().elements[0] as ShapeElement
      store.apply(
        { kind: 'update', before: [before], after: [{ ...before, x }] },
        { mergeKey: 'drag:a' },
      )
    }
    expect((store.getScene().elements[0] as ShapeElement).x).toBe(20)
    store.undo() // one step back to pre-drag
    expect((store.getScene().elements[0] as ShapeElement).x).toBe(0)
  })
})

describe('BoardStore transact', () => {
  it('should group multiple ops into one atomic history entry', () => {
    const store = new BoardStore()
    store.transact(() => {
      store.apply({ kind: 'add', elements: [shape('a')] })
      store.apply({ kind: 'add', elements: [shape('b')] })
    })
    expect(store.getScene().elements).toHaveLength(2)
    store.undo() // single undo removes both
    expect(store.getScene().elements).toHaveLength(0)
  })
})

describe('BoardStore subscribe', () => {
  it('should notify subscribers with changed ids and stop after unsubscribe', () => {
    const store = new BoardStore()
    const fn = vi.fn()
    const unsub = store.subscribe(fn)
    store.apply({ kind: 'add', elements: [shape('a')] })
    expect(fn).toHaveBeenCalledWith(expect.anything(), ['a'])
    unsub()
    store.apply({ kind: 'add', elements: [shape('b')] })
    expect(fn).toHaveBeenCalledTimes(1)
  })

  it('should clear history on reset', () => {
    const store = new BoardStore()
    store.apply({ kind: 'add', elements: [shape('a')] })
    store.reset({ type: 'moraya-board', version: 1, elements: [], appState: { width: 800, height: 600 } })
    expect(store.canUndo()).toBe(false)
    expect(store.getScene().appState.width).toBe(800)
  })
})
