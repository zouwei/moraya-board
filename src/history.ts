// SPDX-License-Identifier: GPL-3.0-only
// Copyright (C) 2026 zouwei

/**
 * Operations over a board scene and their pure application. Every op is
 * fully materialized (it carries the elements it needs), so its inverse can
 * be derived without consulting the scene — which is what makes undo/redo a
 * simple stack of (forward, inverse) pairs (store.ts).
 */

import type { BoardAppState, BoardElement, BoardScene } from './types'

export type BoardOp =
  | { kind: 'add'; elements: BoardElement[] }
  | { kind: 'remove'; elements: BoardElement[] }
  | { kind: 'update'; before: BoardElement[]; after: BoardElement[] }
  | {
      kind: 'appState'
      before: Partial<BoardAppState>
      after: Partial<BoardAppState>
    }

/** Apply an op to a scene, returning a new scene (inputs untouched). */
export function applyOp(scene: BoardScene, op: BoardOp): BoardScene {
  switch (op.kind) {
    case 'add':
      return { ...scene, elements: [...scene.elements, ...op.elements] }
    case 'remove': {
      const ids = new Set(op.elements.map((e) => e.id))
      return { ...scene, elements: scene.elements.filter((e) => !ids.has(e.id)) }
    }
    case 'update': {
      const next = new Map(op.after.map((e) => [e.id, e]))
      return {
        ...scene,
        elements: scene.elements.map((e) => next.get(e.id) ?? e),
      }
    }
    case 'appState':
      return { ...scene, appState: { ...scene.appState, ...op.after } }
  }
}

/** The op that undoes `op`. */
export function inverseOp(op: BoardOp): BoardOp {
  switch (op.kind) {
    case 'add':
      return { kind: 'remove', elements: op.elements }
    case 'remove':
      return { kind: 'add', elements: op.elements }
    case 'update':
      return { kind: 'update', before: op.after, after: op.before }
    case 'appState':
      return { kind: 'appState', before: op.after, after: op.before }
  }
}

/** Element ids an op touches (drives fine-grained host re-render). */
export function opChangedIds(op: BoardOp): string[] {
  switch (op.kind) {
    case 'add':
    case 'remove':
      return op.elements.map((e) => e.id)
    case 'update':
      return op.after.map((e) => e.id)
    case 'appState':
      return []
  }
}
