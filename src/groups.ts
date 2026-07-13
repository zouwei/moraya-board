// SPDX-License-Identifier: GPL-3.0-only
// Copyright (C) 2026 zouwei
// Portions derived from Excalidraw (https://github.com/excalidraw/excalidraw),
// MIT License, Copyright (c) 2020 Excalidraw — grouping model adapted from
// packages/element/src/groups.ts to @moraya/board's update-op history.

/**
 * Element grouping. `groupIds` lists memberships innermost-first; selecting
 * any member selects the whole (outermost) group. All mutators are pure and
 * return `{ before, after }` for a single `update` op, so group/ungroup is
 * one undo step.
 */

import type { BoardElement, BoardScene } from './types'

/** True when `el` belongs to `groupId`. */
export function isElementInGroup(el: BoardElement, groupId: string): boolean {
  return (el.groupIds ?? []).includes(groupId)
}

/** All elements of the scene belonging to `groupId`. */
export function getElementsInGroup(scene: BoardScene, groupId: string): BoardElement[] {
  return scene.elements.filter((el) => isElementInGroup(el, groupId))
}

/** The outermost group id of an element, if any. */
export function outermostGroupId(el: BoardElement): string | null {
  const ids = el.groupIds
  return ids && ids.length > 0 ? (ids[ids.length - 1] ?? null) : null
}

/**
 * Expand a selection so that picking any group member selects every element
 * of that (outermost) group. Non-grouped ids pass through.
 */
export function expandSelectionToGroups(scene: BoardScene, ids: Iterable<string>): Set<string> {
  const idset = new Set(ids)
  const groups = new Set<string>()
  for (const el of scene.elements) {
    if (!idset.has(el.id)) continue
    const g = outermostGroupId(el)
    if (g) groups.add(g)
  }
  if (groups.size === 0) return idset
  const out = new Set(idset)
  for (const el of scene.elements) {
    const g = outermostGroupId(el)
    if (g && groups.has(g)) out.add(el.id)
  }
  return out
}

/**
 * Group the given elements under a fresh shared group id (appended outermost,
 * preserving any existing nested groups). No-op (empty diff) for <2 elements.
 */
export function groupElements(
  els: BoardElement[],
  newGroupId: string,
): { before: BoardElement[]; after: BoardElement[] } {
  if (els.length < 2) return { before: [], after: [] }
  const before = els
  const after = els.map((el) => ({ ...el, groupIds: [...(el.groupIds ?? []), newGroupId] }))
  return { before, after }
}

/**
 * Dissolve each selected element's outermost group. Elements without groups
 * are left untouched (omitted from the diff).
 */
export function ungroupElements(els: BoardElement[]): { before: BoardElement[]; after: BoardElement[] } {
  const before: BoardElement[] = []
  const after: BoardElement[] = []
  // Dissolve the outermost group(s) present in the selection.
  const outer = new Set<string>()
  for (const el of els) {
    const g = outermostGroupId(el)
    if (g) outer.add(g)
  }
  for (const el of els) {
    const ids = (el.groupIds ?? []).filter((g) => !outer.has(g))
    if (ids.length === (el.groupIds ?? []).length) continue
    before.push(el)
    const next = { ...el }
    if (ids.length > 0) next.groupIds = ids
    else delete next.groupIds
    after.push(next)
  }
  return { before, after }
}
