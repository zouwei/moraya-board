// SPDX-License-Identifier: GPL-3.0-only
// Copyright (C) 2026 zouwei

/**
 * BoardStore — a framework-free state container over a BoardScene.
 *
 * Holds an immutable scene snapshot, an undo/redo history of
 * (forward, inverse) op pairs, and a plain set of subscribers. Hosts wrap
 * this in their own reactivity (e.g. Svelte `$state`); the store never
 * imports a UI framework.
 *
 * Subscribers receive the changed element ids so a host can re-render only
 * what moved instead of diffing the whole scene.
 */

import {
  applyOp,
  inverseOp,
  opChangedIds,
  type BoardOp,
} from './history'
import { createEmptyScene } from './scene'
import type { BoardScene } from './types'

type Subscriber = (scene: BoardScene, changedIds: string[]) => void

interface HistoryEntry {
  forward: BoardOp[]
  inverse: BoardOp[]
  /** Coalescing key for continuous gestures (drag/resize). */
  mergeKey?: string
}

const HISTORY_LIMIT = 100

export interface ApplyOptions {
  /**
   * Coalesce with the previous entry if it shares this key and sits at the
   * top of the undo stack — so a 60fps drag collapses to one undo step.
   */
  mergeKey?: string
}

export class BoardStore {
  private scene: BoardScene
  private undoStack: HistoryEntry[] = []
  private redoStack: HistoryEntry[] = []
  private subscribers = new Set<Subscriber>()
  private txn: BoardOp[] | null = null

  constructor(initial?: BoardScene) {
    this.scene = initial ?? createEmptyScene()
  }

  /** Current immutable scene snapshot. */
  getScene(): BoardScene {
    return this.scene
  }

  subscribe(fn: Subscriber): () => void {
    this.subscribers.add(fn)
    return () => this.subscribers.delete(fn)
  }

  private emit(changedIds: string[]): void {
    for (const fn of this.subscribers) fn(this.scene, changedIds)
  }

  /**
   * Apply an op. Inside `transact`, ops accumulate into one history entry;
   * otherwise each apply is its own entry (subject to mergeKey coalescing).
   */
  apply(op: BoardOp, options: ApplyOptions = {}): void {
    this.scene = applyOp(this.scene, op)

    if (this.txn) {
      this.txn.push(op)
      this.emit(opChangedIds(op))
      return
    }

    const top = this.undoStack[this.undoStack.length - 1]
    if (options.mergeKey && top && top.mergeKey === options.mergeKey) {
      // Coalesce: extend the forward list, prepend the inverse (undo runs
      // inverses in reverse application order).
      top.forward.push(op)
      top.inverse.unshift(inverseOp(op))
    } else {
      const entry: HistoryEntry = { forward: [op], inverse: [inverseOp(op)] }
      if (options.mergeKey !== undefined) entry.mergeKey = options.mergeKey
      this.push(entry)
    }
    this.redoStack = []
    this.emit(opChangedIds(op))
  }

  /** Group every apply inside `fn` into a single, atomic history entry. */
  transact(fn: () => void): void {
    if (this.txn) {
      // Already inside a transaction — just run inline.
      fn()
      return
    }
    this.txn = []
    try {
      fn()
    } finally {
      const ops = this.txn
      this.txn = null
      if (ops.length > 0) {
        this.push({
          forward: ops,
          inverse: ops.map(inverseOp).reverse(),
        })
        this.redoStack = []
      }
    }
  }

  private push(entry: HistoryEntry): void {
    this.undoStack.push(entry)
    if (this.undoStack.length > HISTORY_LIMIT) this.undoStack.shift()
  }

  canUndo(): boolean {
    return this.undoStack.length > 0
  }

  canRedo(): boolean {
    return this.redoStack.length > 0
  }

  undo(): void {
    const entry = this.undoStack.pop()
    if (!entry) return
    const changed: string[] = []
    for (const op of entry.inverse) {
      this.scene = applyOp(this.scene, op)
      changed.push(...opChangedIds(op))
    }
    this.redoStack.push(entry)
    this.emit(changed)
  }

  redo(): void {
    const entry = this.redoStack.pop()
    if (!entry) return
    const changed: string[] = []
    for (const op of entry.forward) {
      this.scene = applyOp(this.scene, op)
      changed.push(...opChangedIds(op))
    }
    this.undoStack.push(entry)
    this.emit(changed)
  }

  /** Replace the whole scene (e.g. opening a file); clears history. */
  reset(scene: BoardScene): void {
    this.scene = scene
    this.undoStack = []
    this.redoStack = []
    this.emit(scene.elements.map((e) => e.id))
  }
}
