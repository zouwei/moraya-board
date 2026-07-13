// SPDX-License-Identifier: GPL-3.0-only
// Copyright (C) 2026 zouwei
// Portions derived from Excalidraw (https://github.com/excalidraw/excalidraw),
// MIT License, Copyright (c) 2020 Excalidraw — adapted from
// packages/element/src/align.ts and distribute.ts.

/**
 * Align / distribute a multi-selection. Pure: both return `{ before, after }`
 * for one `update` op (single undo step). Grouped members are expected to be
 * pre-expanded by the host (a group moves as a unit — pass group members
 * together and they translate by the same delta via their shared bbox).
 */

import { elementBBox, type Rect } from './geometry'
import type { BoardElement } from './types'

export type AlignMode = 'left' | 'centerX' | 'right' | 'top' | 'centerY' | 'bottom'
export type DistributeAxis = 'horizontal' | 'vertical'

interface Unit {
  els: BoardElement[]
  box: Rect
}

/**
 * Partition elements into alignment units: each outermost group is one unit
 * (moves rigidly), each ungrouped element is its own unit.
 */
function unitsOf(els: BoardElement[]): Unit[] {
  const byGroup = new Map<string, BoardElement[]>()
  const single: BoardElement[] = []
  for (const el of els) {
    const g = el.groupIds && el.groupIds.length > 0 ? el.groupIds[el.groupIds.length - 1]! : null
    if (g) {
      const list = byGroup.get(g) ?? []
      list.push(el)
      byGroup.set(g, list)
    } else {
      single.push(el)
    }
  }
  const units: Unit[] = []
  for (const list of byGroup.values()) units.push({ els: list, box: unionBox(list) })
  for (const el of single) units.push({ els: [el], box: elementBBox(el) })
  return units
}

function unionBox(els: BoardElement[]): Rect {
  const boxes = els.map(elementBBox)
  const x = Math.min(...boxes.map((b) => b.x))
  const y = Math.min(...boxes.map((b) => b.y))
  const r = Math.max(...boxes.map((b) => b.x + b.width))
  const b = Math.max(...boxes.map((b) => b.y + b.height))
  return { x, y, width: r - x, height: b - y }
}

function translated(unit: Unit, dx: number, dy: number, before: BoardElement[], after: BoardElement[]): void {
  if (dx === 0 && dy === 0) return
  for (const el of unit.els) {
    before.push(el)
    after.push({ ...el, x: el.x + dx, y: el.y + dy })
  }
}

/** Align ≥2 elements along an edge or center of the selection's union box. */
export function alignElements(
  els: BoardElement[],
  mode: AlignMode,
): { before: BoardElement[]; after: BoardElement[] } {
  const units = unitsOf(els)
  if (units.length < 2) return { before: [], after: [] }
  const bounds = unionBox(els)
  const before: BoardElement[] = []
  const after: BoardElement[] = []
  for (const u of units) {
    let dx = 0
    let dy = 0
    switch (mode) {
      case 'left': dx = bounds.x - u.box.x; break
      case 'centerX': dx = bounds.x + bounds.width / 2 - (u.box.x + u.box.width / 2); break
      case 'right': dx = bounds.x + bounds.width - (u.box.x + u.box.width); break
      case 'top': dy = bounds.y - u.box.y; break
      case 'centerY': dy = bounds.y + bounds.height / 2 - (u.box.y + u.box.height / 2); break
      case 'bottom': dy = bounds.y + bounds.height - (u.box.y + u.box.height); break
    }
    translated(u, dx, dy, before, after)
  }
  return { before, after }
}

/**
 * Distribute ≥3 elements with equal spacing between neighbors along an axis
 * (Excalidraw's space-between strategy: first/last stay put).
 */
export function distributeElements(
  els: BoardElement[],
  axis: DistributeAxis,
): { before: BoardElement[]; after: BoardElement[] } {
  const units = unitsOf(els)
  if (units.length < 3) return { before: [], after: [] }
  const horizontal = axis === 'horizontal'
  const sorted = [...units].sort((a, b) => (horizontal ? a.box.x - b.box.x : a.box.y - b.box.y))
  const first = sorted[0]!
  const last = sorted[sorted.length - 1]!
  const span = horizontal
    ? last.box.x + last.box.width - first.box.x
    : last.box.y + last.box.height - first.box.y
  const sizes = sorted.reduce((acc, u) => acc + (horizontal ? u.box.width : u.box.height), 0)
  const gap = (span - sizes) / (sorted.length - 1)

  const before: BoardElement[] = []
  const after: BoardElement[] = []
  let cursor = horizontal ? first.box.x : first.box.y
  for (const u of sorted) {
    const target = cursor
    const dx = horizontal ? target - u.box.x : 0
    const dy = horizontal ? 0 : target - u.box.y
    translated(u, dx, dy, before, after)
    cursor = target + (horizontal ? u.box.width : u.box.height) + gap
  }
  return { before, after }
}
